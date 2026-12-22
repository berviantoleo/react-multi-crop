import React, { Component } from 'react';
import { Canvas, FabricImage, FabricObject, Rect } from 'fabric';
import type { CanvasEvents, Point } from 'fabric';
import {
  IAttribute,
  ICoord,
  ICropProps,
  IOutputData,
  IReactMultiCropProps,
  IReactMultiCropStates,
} from './interfaces';
import Container from './components/Container';
import { DEFAULT_CROP_STYLE, STYLE_KEYS, componentStyleFromProps, resolveCropStyle } from './style';
import { enablePanning, isCrossOriginURL, zoomFromWheel } from './canvasInteractions';
import {
  applyStyle,
  createRectFromAttribute,
  createRectFromCoord,
  getBackgroundImage,
  shapeToOutputData,
} from './shapes';
import { enableTouchGestures } from './touchGestures';
import { responsiveSize } from './touch';

let warnedNoResizeObserver = false;

/** Finds the clipping matching a shape (or clipping) by non-null id or objectId. */
function findClip(
  clippings: Array<ICropProps>,
  target: { id?: string | null; objectId?: string | null },
): ICropProps | undefined {
  return clippings.find(
    (clip) =>
      (target.id != null && clip.id === target.id) ||
      (target.objectId != null && clip.objectId === target.objectId),
  );
}

/** Double click event. Fabric 7 provides scenePoint; absolutePointer is the legacy name. */
type DoubleClickEvent = CanvasEvents['mouse:dblclick'] & {
  absolutePointer?: Pick<Point, 'x' | 'y'>;
};

/** Narrows a Fabric object to a crop rectangle. */
function isRect(object: FabricObject | null | undefined): object is Rect {
  return !!object && object.type === 'rect';
}

function clippingsOf(props: IReactMultiCropProps | undefined): Array<ICropProps> {
  const clippings = props?.record?.clippings;
  return Array.isArray(clippings) ? clippings : [];
}

class ReactMultiCrop extends Component<IReactMultiCropProps, IReactMultiCropStates> {
  public static defaultProps: IReactMultiCropProps = {
    ...DEFAULT_CROP_STYLE,
    disableZoom: false,
    height: 800,
    id: 'canvas',
    image: undefined,
    includeDataUrl: false,
    includeHtmlCanvas: false,
    input: undefined,
    readonly: false,
    record: {
      clippings: [],
    },
    responsive: false,
    showDeleteButton: false,
    width: 800,
    zoomChanged: undefined,
  };

  private canvasInstance: Canvas | null = null;

  private disposeTouchGestures: (() => void) | null = null;

  private wrapperRef = React.createRef<HTMLDivElement>();

  private resizeObserver: ResizeObserver | null = null;

  /** Last measured width of the wrapper, kept so a late image load can use it. */
  private containerWidth: number | null = null;

  /** Natural size of the background image once loaded. */
  private imageSize: { width: number; height: number } | null = null;

  constructor(props: IReactMultiCropProps) {
    super(props);

    this.state = {
      canvas: null,
      initial: true,
    };

    this.keyboardHandler = this.keyboardHandler.bind(this);
    this.addNew = this.addNew.bind(this);
    this.deleteShapes = this.deleteShapes.bind(this);
    this.discardActiveObject = this.discardActiveObject.bind(this);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  componentDidMount(): void {
    if (this.canvasInstance === null) {
      this.initialCanvas();
    }
  }

  componentWillUnmount(): void {
    const canvas = this.canvasInstance;
    if (canvas === null) {
      return;
    }
    this.canvasInstance = null;
    this.disposeTouchGestures?.();
    this.disposeTouchGestures = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.imageSize = null;
    canvas.off();
    try {
      // Fabric 7 returns a promise from dispose()
      Promise.resolve(canvas.dispose()).catch((error: unknown) => {
        console.error(error);
      });
    } catch (error) {
      console.error(error);
    }
  }

  componentDidUpdate(prevProps: IReactMultiCropProps): void {
    const { canvas } = this.state;
    if (!canvas) {
      return;
    }
    const changes = [
      this.syncZoomLevel(canvas, prevProps),
      this.syncActiveObject(canvas, prevProps),
      this.syncWheelZoom(canvas),
      this.syncSize(canvas, prevProps),
      this.syncCropStyles(canvas, prevProps),
    ];
    if (changes.some(Boolean)) {
      canvas.requestRenderAll();
    }
  }

  // Each sync method returns true when the canvas needs a re-render.

  private syncZoomLevel(canvas: Canvas, prevProps: IReactMultiCropProps): boolean {
    const { zoomLevel } = this.props;
    if (prevProps.zoomLevel === zoomLevel || !zoomLevel || zoomLevel <= 0) {
      return false;
    }
    canvas.setZoom(zoomLevel);
    return true;
  }

  private syncActiveObject(canvas: Canvas, prevProps: IReactMultiCropProps): boolean {
    const { activeObject } = this.props;
    if (prevProps.activeObject === activeObject || !activeObject) {
      return false;
    }
    canvas.discardActiveObject();
    for (const object of canvas.getObjects()) {
      if (object.objectId === activeObject) {
        canvas.setActiveObject(object);
      }
    }
    return true;
  }

  private syncWheelZoom(canvas: Canvas): boolean {
    // ensuring the previous handler is off
    // TODO: need to be optimized
    canvas.off('mouse:wheel');
    if (!this.props.disableZoom) {
      canvas.on('mouse:wheel', this.zoom.bind(this));
    }
    return false;
  }

  private syncSize(canvas: Canvas, prevProps: IReactMultiCropProps): boolean {
    const { height, width } = this.props;
    if (this.resizeObserver) {
      // responsive mode owns the canvas size
      return false;
    }
    let changed = false;
    if (height && height !== prevProps.height) {
      canvas.height = height;
      changed = true;
    }
    if (width && width !== prevProps.width) {
      canvas.width = width;
      changed = true;
    }
    return changed;
  }

  /** Recomputes the style of each crop shape when the component style or its clip style changes. */
  private syncCropStyles(canvas: Canvas, prevProps: IReactMultiCropProps): boolean {
    const componentStyleChanged = STYLE_KEYS.some((key) => this.props[key] !== prevProps[key]);
    const prevClippings = clippingsOf(prevProps);
    const clippings = clippingsOf(this.props);
    const componentStyle = componentStyleFromProps(this.props);
    let applied = false;
    for (const rect of canvas.getObjects('rect')) {
      const clip = findClip(clippings, rect);
      if (!componentStyleChanged && !this.clipStyleChanged(clip, prevClippings)) {
        continue;
      }
      applyStyle(rect, resolveCropStyle(clip?.style, componentStyle));
      applied = true;
    }
    return applied;
  }

  private clipStyleChanged(
    clip: ICropProps | undefined,
    prevClippings: Array<ICropProps>,
  ): boolean {
    if (!clip) {
      return false;
    }
    const prevClip = findClip(prevClippings, clip);
    return !!prevClip && STYLE_KEYS.some((key) => clip.style?.[key] !== prevClip.style?.[key]);
  }

  // ---------------------------------------------------------------------------
  // Canvas and image setup
  // ---------------------------------------------------------------------------

  initialCanvas(): void {
    const { id, width, height, readonly } = this.props;
    const canvas = new Canvas(id || 'canvas', { width, height });
    if (readonly) {
      canvas.selectionKey = undefined;
      canvas.on('mouse:over', this.mouseHover.bind(this));
      canvas.on('mouse:out', this.mouseOut.bind(this));
    } else {
      canvas.on('mouse:dblclick', this.doubleClickEvent.bind(this));
      canvas.on('object:modified', this.setOutput.bind(this));
    }
    const selectionHandler = this.selectionHandler.bind(this);
    canvas.on('selection:created', selectionHandler);
    canvas.on('selection:updated', selectionHandler);
    canvas.on('selection:cleared', this.selectionClearHandler.bind(this));
    enablePanning(canvas);
    // touch gestures apply to both readonly (pinch/pan) and editable canvases
    this.disposeTouchGestures?.();
    this.disposeTouchGestures = enableTouchGestures(canvas, {
      isZoomDisabled: () => !!this.props.disableZoom,
      isReadonly: () => !!this.props.readonly,
      onZoomChanged: (zoom) => this.props.zoomChanged?.(zoom),
      onDoubleTap: (event) => this.doubleClickEvent(event as unknown as DoubleClickEvent),
    });

    this.canvasInstance = canvas;
    this.observeWrapper();
    // reset `initial` so a StrictMode remount reloads the image and crops
    this.setState({ canvas, initial: true }, this.initialImage.bind(this));
  }

  /** Observes the wrapper width when `responsive` is set. */
  private observeWrapper(): void {
    if (!this.props.responsive) {
      return;
    }
    if (typeof ResizeObserver === 'undefined') {
      if (!warnedNoResizeObserver) {
        warnedNoResizeObserver = true;
        console.warn('ResizeObserver is not available; responsive mode is disabled.');
      }
      return;
    }
    const wrapper = this.wrapperRef.current;
    if (!wrapper) {
      return;
    }
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      this.handleResize(entry?.contentRect.width ?? wrapper.clientWidth);
    });
    this.resizeObserver.observe(wrapper);
  }

  private handleResize(containerWidth: number): void {
    // a hidden element reports 0; keep the current size
    if (!containerWidth || containerWidth <= 0) {
      return;
    }
    this.containerWidth = containerWidth;
    const canvas = this.canvasInstance;
    const image = this.imageSize;
    // before the image loads, loadImage uses the stored width
    if (!canvas || !image || !canvas.width) {
      return;
    }
    const size = responsiveSize(
      containerWidth,
      this.props.width ?? canvas.width,
      image.width,
      image.height,
    );
    if (size.width === canvas.width) {
      return;
    }
    const ratio = size.width / canvas.width;
    const zoom = canvas.getZoom() * ratio;
    canvas.setDimensions(size);
    canvas.setZoom(zoom);
    canvas.requestRenderAll();
  }

  changeImage(): void {
    const { canvas } = this.state;
    if (!canvas || canvas.backgroundImage) {
      return;
    }
    this.initialImage();
  }

  initialImage(): void {
    const { image } = this.props;
    if (typeof image !== 'string') {
      return;
    }
    const options: { crossOrigin?: 'anonymous' } = isCrossOriginURL(image)
      ? { crossOrigin: 'anonymous' }
      : {};
    const startedCanvas = this.canvasInstance;
    FabricImage.fromURL(image, options)
      .then((result) => {
        if (this.canvasInstance !== startedCanvas) {
          // canvas was disposed or replaced while the image was loading
          return;
        }
        this.loadImage(result);
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }

  loadImage(img: FabricImage): void {
    const { initial, canvas } = this.state;
    if (!canvas || !canvas.width || !canvas.height || !img.height || !img.width) {
      return;
    }
    const { zoomLevel } = this.props;
    if (this.resizeObserver) {
      this.imageSize = { width: img.width, height: img.height };
      const size = responsiveSize(
        this.containerWidth ?? canvas.width,
        this.props.width ?? canvas.width,
        img.width,
        img.height,
      );
      canvas.setDimensions(size);
      canvas.setZoom(zoomLevel || size.width / img.width);
    } else {
      // keep the image ratio
      canvas.height = canvas.width * (img.height / img.width);
      canvas.setZoom(zoomLevel || canvas.width / img.width);
    }
    canvas.backgroundImage = img;
    if (initial) {
      this.setState({ initial: false }, this.initialObjects.bind(this));
    }
  }

  initialObjects(): void {
    const { canvas } = this.state;
    if (!canvas) {
      return;
    }
    const { record, readonly } = this.props;
    if (!record) {
      console.log('Not have any record. Skipped.');
      return;
    }
    const clippings = record.clippings;
    if (!Array.isArray(clippings) || clippings.length === 0 || typeof clippings[0] !== 'object') {
      return;
    }
    const componentStyle = componentStyleFromProps(this.props);
    let totalRendered = 0;
    for (const coord of clippings) {
      const style = resolveCropStyle(coord.style, componentStyle);
      const rect = this.createObject(canvas, coord, style, readonly || false);
      if (rect) {
        canvas.add(rect);
        totalRendered += 1;
      }
    }
    if (totalRendered > 0) {
      this.setOutput();
    }
  }

  // ---------------------------------------------------------------------------
  // Canvas event handlers
  // ---------------------------------------------------------------------------

  zoom(options: CanvasEvents['mouse:wheel']): void {
    const { canvas } = this.state;
    if (!canvas) {
      return;
    }
    const zoom = zoomFromWheel(canvas.getZoom(), options.e.deltaY);
    canvas.setZoom(zoom);
    options.e.preventDefault();
    options.e.stopPropagation();
    this.props.zoomChanged?.(zoom);
  }

  mouseHover(options: CanvasEvents['mouse:over']): void {
    const { onHover } = this.props;
    const target = options.target;
    if (isRect(target) && onHover) {
      onHover(this.shapetoStructureData(target));
    }
  }

  mouseOut(options: CanvasEvents['mouse:out']): void {
    const { onHover } = this.props;
    const target = options.target;
    if (isRect(target) && onHover) {
      onHover(null);
    }
  }

  selectionHandler(
    options: CanvasEvents['selection:created'] | CanvasEvents['selection:updated'],
  ): void {
    const { onSelect } = this.props;
    const selectedList = options.selected;
    if (!Array.isArray(selectedList) || selectedList.length === 0) {
      return;
    }
    // get first element only
    const target = selectedList[0];
    if (isRect(target) && onSelect) {
      onSelect(this.shapetoStructureData(target));
    }
  }

  selectionClearHandler(): void {
    this.props.onSelect?.(null);
  }

  doubleClickEvent(options: DoubleClickEvent): void {
    const { canvas } = this.state;
    if (!canvas || !options) {
      return;
    }
    const style = resolveCropStyle(undefined, componentStyleFromProps(this.props));
    let attribute: IAttribute;
    if (options.target) {
      // duplicate the shape under the pointer, offset a bit
      const { left, top, width, height, scaleX, scaleY } = options.target;
      attribute = {
        left: left + 50,
        top: top + 50,
        width: width * scaleX,
        height: height * scaleY,
        ...style,
      };
    } else if (options.scenePoint || options.absolutePointer) {
      const point = (options.scenePoint ?? options.absolutePointer) as Pick<Point, 'x' | 'y'>;
      attribute = {
        left: point.x,
        top: point.y,
        width: 100,
        height: 100,
        ...style,
      };
    } else {
      return;
    }
    const rect = this.createObjectByAttribute(null, attribute, this.props.readonly || false);
    canvas.add(rect);
    canvas.discardActiveObject();
    canvas.setActiveObject(rect);
    canvas.requestRenderAll();
    this.setOutput();
  }

  // ---------------------------------------------------------------------------
  // Shapes
  // ---------------------------------------------------------------------------

  addNew(): void {
    const { canvas } = this.state;
    if (!canvas) {
      return;
    }
    const coor: ICoord = {
      id: null,
      rect: { x1: 0, y1: 0, x2: 0.2, y2: 0.2 },
    };
    const style = resolveCropStyle(undefined, componentStyleFromProps(this.props));
    const rect = this.createObject(canvas, coor, style, false);
    if (!rect) {
      return;
    }
    canvas.add(rect);
    this.setOutput();
  }

  createObjectByAttribute(
    existingId: string | null,
    attribute: IAttribute,
    readonly: boolean,
  ): Rect {
    return createRectFromAttribute(existingId, attribute, readonly);
  }

  createObject(
    canvas: Canvas | null,
    coor: ICoord,
    attribute: IAttribute,
    readonly: boolean,
  ): Rect | null {
    const background = getBackgroundImage(canvas);
    if (!background) {
      return null;
    }
    return createRectFromCoord(background, coor, attribute, readonly);
  }

  shapetoStructureData(element: Rect): IOutputData | null {
    const { includeDataUrl, includeHtmlCanvas } = this.props;
    return shapeToOutputData(element, this.state.canvas, { includeDataUrl, includeHtmlCanvas });
  }

  deleteShapes(): void {
    const { canvas } = this.state;
    if (canvas && !this.props.readonly) {
      canvas.getActiveObjects().forEach((element) => {
        canvas.remove(element);
      });
      this.setOutput();
    }
  }

  discardActiveObject(): void {
    const { canvas } = this.state;
    if (canvas) {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    } else {
      console.log('Canvas not defined');
    }
  }

  setOutput(): void {
    const { canvas } = this.state;
    if (!canvas) {
      return;
    }
    const outputValue: Array<IOutputData> = [];
    for (const element of canvas.getObjects('rect')) {
      const outputData = this.shapetoStructureData(element as Rect);
      if (outputData) {
        outputValue.push(outputData);
      }
    }
    this.props.input?.onChange(outputValue);
  }

  // ---------------------------------------------------------------------------
  // Keyboard and render
  // ---------------------------------------------------------------------------

  keyboardHandler(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.defaultPrevented) {
      return;
    }
    const key = event.key || event.keyCode;
    if (key === 'Delete' || key === 46) {
      this.deleteShapes();
      // Suppress "double action" if event handled
      event.preventDefault();
    }
  }

  render(): React.JSX.Element {
    const { height, id, readonly, responsive, style, width, tabIndex } = this.props;

    return (
      <div id="canvas-wrapper" style={style} ref={this.wrapperRef}>
        <Container
          row
          width={responsive ? undefined : width}
          height={responsive ? undefined : height}
        >
          <div onKeyDown={!readonly ? this.keyboardHandler : undefined} tabIndex={tabIndex ?? 0}>
            <canvas id={id} height={height} style={{ border: '0px solid #aaa' }} width={width} />
          </div>
        </Container>
        {this.props.showDeleteButton && !readonly && (
          <button type="button" onClick={this.deleteShapes}>
            Delete selected
          </button>
        )}
      </div>
    );
  }
}

export default ReactMultiCrop;
