import React, { createRef } from 'react';
import { act, render, RenderResult } from '@testing-library/react';
import { Canvas, FabricImage, Rect } from 'fabric';
import ReactMultiCrop from '../src/ReactMultiCrop/ReactMultiCrop';
import { IReactMultiCropProps } from '../src/ReactMultiCrop/interfaces';

export interface IRenderedCrop extends RenderResult {
  instance: ReactMultiCrop;
  /** The Fabric canvas created by the component. */
  getCanvas: () => Canvas;
  /** The Fabric `Rect` objects currently on the canvas. */
  getRects: () => Rect[];
  /** Re-renders the component with new props, keeping the same instance. */
  update: (props: IReactMultiCropProps) => void;
}

/**
 * Returns the `Rect` objects on a Fabric canvas.
 */
export function getRects(canvas: Canvas): Rect[] {
  return canvas.getObjects('rect') as Rect[];
}

/**
 * Renders the component with a real Fabric canvas (jsdom + node-canvas) and
 * draws the clippings from `record` without loading the image, since image
 * loading needs the network. Do not pass `image` through props.
 */
export function renderCrop(props: IReactMultiCropProps = {}, imageSize = 100): IRenderedCrop {
  const ref = createRef<ReactMultiCrop>();
  const result = render(<ReactMultiCrop ref={ref} {...props} />);
  const instance = ref.current as ReactMultiCrop;
  const getCanvas = (): Canvas => {
    const canvas = instance.state.canvas;
    if (!canvas) {
      throw new Error('Fabric canvas was not created');
    }
    return canvas;
  };
  // Use an in-memory background so no network image load is needed.
  const source = document.createElement('canvas');
  source.width = imageSize;
  source.height = imageSize;
  getCanvas().backgroundImage = new FabricImage(source);
  act(() => {
    instance.initialObjects();
  });
  return {
    ...result,
    instance,
    getCanvas,
    getRects: () => getRects(getCanvas()),
    update: (next) => {
      result.rerender(<ReactMultiCrop ref={ref} {...next} />);
    },
  };
}
