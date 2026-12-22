import { Canvas, FabricImage, FabricObject, Rect } from 'fabric';
import { v4 as uuidv4 } from 'uuid';
import { IAttribute, ICoord, ICropStyle, IOutputData, IRectCoord } from './interfaces';
import { touchCornerSize } from './touch';

export interface IOutputOptions {
  includeDataUrl?: boolean;
  includeHtmlCanvas?: boolean;
}

/** Returns the canvas background when it is a usable image (has a size), otherwise null. */
export function getBackgroundImage(canvas: Canvas | null): FabricImage | null {
  const background = canvas?.backgroundImage;
  if (!(background instanceof FabricImage)) {
    return null;
  }
  if (!background.width || !background.height) {
    return null;
  }
  return background;
}

/** Maps crop style keys to Fabric object options. Only defined keys are included. */
export function styleToFabricOptions(style: ICropStyle): Record<string, unknown> {
  const options: Record<string, unknown> = {};
  if (style.borderColor !== undefined) options.borderColor = style.borderColor;
  if (style.cornerColor !== undefined) options.cornerColor = style.cornerColor;
  if (style.cornerSize !== undefined) options.cornerSize = style.cornerSize;
  options.touchCornerSize = touchCornerSize(style.cornerSize);
  if (style.transparentCorners !== undefined) {
    options.transparentCorners = style.transparentCorners;
  }
  if (style.cropBackgroundColor !== undefined) options.fill = style.cropBackgroundColor;
  if (style.cropBackgroundOpacity !== undefined) options.opacity = style.cropBackgroundOpacity;
  return options;
}

/** Applies only the defined style keys to the shape. */
export function applyStyle(shape: FabricObject, style: ICropStyle): void {
  shape.set(styleToFabricOptions(style));
}

/** Creates a crop rectangle from absolute canvas attributes. */
export function createRectFromAttribute(
  existingId: string | null,
  attribute: IAttribute,
  readonly: boolean,
): Rect {
  const rect = new Rect({
    left: attribute.left,
    top: attribute.top,
    width: attribute.width,
    height: attribute.height,
    ...styleToFabricOptions(attribute),
    id: existingId,
    strokeWidth: 0,
    strokeUniform: true,
    lockRotation: true,
    lockMovementX: readonly,
    lockMovementY: readonly,
    lockScalingX: readonly,
    lockScalingY: readonly,
    objectId: uuidv4(),
  });
  rect.setControlsVisibility({ mtr: false });
  return rect;
}

/** Creates a crop rectangle from a ratio based coordinate (0..1 of the background image). */
export function createRectFromCoord(
  background: FabricImage,
  coord: ICoord,
  style: ICropStyle,
  readonly: boolean,
): Rect {
  const ratios: IRectCoord = typeof coord.rect === 'string' ? JSON.parse(coord.rect) : coord.rect;
  const left = background.width * ratios.x1;
  const top = background.height * ratios.y1;
  return createRectFromAttribute(
    coord.id,
    {
      left,
      top,
      width: background.width * ratios.x2 - left,
      height: background.height * ratios.y2 - top,
      ...style,
    },
    readonly,
  );
}

/** Position of a shape inside an active selection group, in canvas coordinates. */
function getLeftTop(element: Rect): { left: number; top: number } {
  if (!element.group) {
    return { left: element.left, top: element.top };
  }
  const { left, top, group } = element;
  if (
    left === undefined ||
    top === undefined ||
    group.left === undefined ||
    group.top === undefined ||
    group.width === undefined ||
    group.height === undefined
  ) {
    return { left: 0, top: 0 };
  }
  return {
    left: left + group.left + group.width / 2,
    top: top + group.top + group.height / 2,
  };
}

function hasMeasurements(element: Rect, background: FabricImage): boolean {
  return (
    element.left !== undefined &&
    element.top !== undefined &&
    element.width !== undefined &&
    element.height !== undefined &&
    element.scaleX !== undefined &&
    element.scaleY !== undefined &&
    background.width !== undefined &&
    background.height !== undefined
  );
}

/** Runs the callback and returns its result, or null (after logging) when it throws. */
function tryOrNull<T>(callback: () => T): T | null {
  try {
    return callback();
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Converts a crop rectangle to the output structure, relative to the background image. */
export function shapeToOutputData(
  element: Rect,
  canvas: Canvas | null,
  options: IOutputOptions,
): IOutputData | null {
  const background = canvas?.backgroundImage;
  if (!(background instanceof FabricImage) || !hasMeasurements(element, background)) {
    return null;
  }
  const { width: imgWidth, height: imgHeight } = background;
  const { left, top } = getLeftTop(element);
  const x1 = left / imgWidth;
  const y1 = top / imgHeight;
  const x2 = (left + element.width * element.scaleX) / imgWidth;
  const y2 = (top + element.height * element.scaleY) / imgHeight;

  const output: IOutputData = {
    id: element.id,
    objectId: element.objectId,
    rect: JSON.stringify({ x1, y1, x2, y2 }),
  };

  const exportArea = {
    height: element.getScaledHeight(),
    width: element.getScaledWidth(),
    left,
    top,
  };
  if (options.includeDataUrl) {
    output.dataUrl = tryOrNull(() => background.toDataURL({ ...exportArea, format: 'jpeg' }));
  }
  if (options.includeHtmlCanvas) {
    output.canvasElement = tryOrNull(() => background.toCanvasElement(exportArea));
  }

  const x1Px = x1 * imgWidth;
  const x2Px = x2 * imgWidth;
  const y1Px = y1 * imgHeight;
  const y2Px = y2 * imgHeight;
  output.crop = JSON.stringify({
    x: x1Px,
    y: y1Px,
    x2: x2Px,
    y2: y2Px,
    w: x2Px - x1Px,
    h: y2Px - y1Px,
    boundX: imgWidth,
    boundY: imgHeight,
  });
  output.deletedAt = '-1';
  return output;
}
