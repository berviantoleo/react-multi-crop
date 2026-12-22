import { act } from '@testing-library/react';
import { Canvas } from 'fabric';
import { IOutputData } from '../src/ReactMultiCrop/interfaces';
import { renderCrop } from './helpers';

const clipping = (id: string) => ({
  id,
  rect: { x1: 0.1, y1: 0.1, x2: 0.4, y2: 0.4 },
  rectPx: {},
});

interface TouchInit {
  id: number;
  x: number;
  y: number;
  time?: number;
}

/** Dispatches a synthetic touch pointer event (jsdom has no PointerEvent). */
function touch(canvas: Canvas, type: string, { id, x, y, time }: TouchInit): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  });
  Object.defineProperty(event, 'pointerId', { value: id });
  Object.defineProperty(event, 'pointerType', { value: 'touch' });
  if (time !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: time });
  }
  act(() => {
    canvas.upperCanvasEl.dispatchEvent(event);
  });
}

/** Two fingers down at (100,100) and (200,100), then the second moves to x = 200 + spread. */
function pinch(canvas: Canvas, spread: number): void {
  touch(canvas, 'pointerdown', { id: 1, x: 100, y: 100 });
  touch(canvas, 'pointerdown', { id: 2, x: 200, y: 100 });
  touch(canvas, 'pointermove', { id: 2, x: 200 + spread, y: 100 });
}

function tap(canvas: Canvas, x: number, y: number, time: number): void {
  touch(canvas, 'pointerdown', { id: 1, x, y, time });
  touch(canvas, 'pointerup', { id: 1, x, y, time: time + 20 });
}

describe('touch gestures', () => {
  test('pinch calls zoomChanged with the new zoom (Req 1.3)', () => {
    const zoomChanged = jest.fn();
    const { getCanvas } = renderCrop({ width: 800, height: 800, zoomChanged });
    const canvas = getCanvas();
    pinch(canvas, 100); // distance 100 -> 200
    expect(zoomChanged).toHaveBeenCalled();
    const last = zoomChanged.mock.calls[zoomChanged.mock.calls.length - 1][0] as number;
    expect(last).toBeCloseTo(2, 5);
    expect(canvas.getZoom()).toBeCloseTo(2, 5);
  });

  test('disableZoom ignores the pinch (Req 1.5)', () => {
    const zoomChanged = jest.fn();
    const { getCanvas } = renderCrop({ width: 800, height: 800, zoomChanged, disableZoom: true });
    const canvas = getCanvas();
    pinch(canvas, 100);
    expect(zoomChanged).not.toHaveBeenCalled();
    expect(canvas.getZoom()).toBe(1);
  });

  test('gesture end refreshes the viewport transform (Req 2.2)', () => {
    const { getCanvas } = renderCrop({ width: 800, height: 800 });
    const canvas = getCanvas();
    pinch(canvas, 100);
    const spy = jest.spyOn(canvas, 'setViewportTransform');
    touch(canvas, 'pointerup', { id: 2, x: 300, y: 100 });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(canvas.selection).toBe(true);
    expect(canvas.skipTargetFind).toBe(false);
  });

  test('double-tap on empty canvas creates a crop (Req 3.1)', () => {
    const onChange = jest.fn();
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      input: { onChange },
    });
    const canvas = getCanvas();
    expect(getRects()).toHaveLength(0);
    tap(canvas, 500, 500, 1000);
    expect(getRects()).toHaveLength(0);
    tap(canvas, 502, 501, 1150);
    const rects = getRects();
    expect(rects).toHaveLength(1);
    expect(rects[0].left).toBeCloseTo(502, 0);
    expect(rects[0].top).toBeCloseTo(501, 0);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0][0] as IOutputData[]).length).toBe(1);
  });

  test('double-tap on a crop duplicates it (Req 3.2)', () => {
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      record: { clippings: [clipping('1')] },
    });
    const canvas = getCanvas();
    const [original] = getRects();
    const { x, y } = original.getCenterPoint();
    tap(canvas, x, y, 1000);
    tap(canvas, x, y, 1100);
    const rects = getRects();
    expect(rects).toHaveLength(2);
    const copy = rects.find((r) => r !== original) as typeof original;
    expect(copy.left).toBeCloseTo(original.left + 50, 3);
    expect(copy.top).toBeCloseTo(original.top + 50, 3);
  });

  test('taps too far apart in time do not create a crop', () => {
    const { getCanvas, getRects } = renderCrop({ width: 800, height: 800 });
    const canvas = getCanvas();
    tap(canvas, 500, 500, 1000);
    tap(canvas, 500, 500, 2000);
    expect(getRects()).toHaveLength(0);
  });

  test('readonly blocks double-tap edits (Req 3.5)', () => {
    const onChange = jest.fn();
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      readonly: true,
      input: { onChange },
    });
    const canvas = getCanvas();
    onChange.mockClear();
    tap(canvas, 500, 500, 1000);
    tap(canvas, 500, 500, 1100);
    expect(getRects()).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('onSelect fires on select and with null on clear (Req 3.6, 3.7)', () => {
    const onSelect = jest.fn();
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      onSelect,
      record: { clippings: [clipping('1')] },
    });
    const canvas = getCanvas();
    act(() => {
      canvas.setActiveObject(getRects()[0]);
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toEqual(expect.objectContaining({ id: '1' }));
    act(() => {
      canvas.discardActiveObject();
    });
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
});
