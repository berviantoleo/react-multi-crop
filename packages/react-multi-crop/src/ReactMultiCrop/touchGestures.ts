import type { Canvas, FabricObject, TPointerEvent } from 'fabric';
import {
  DOUBLE_TAP_DISTANCE,
  distance,
  isDoubleTap,
  midpoint,
  panViewport,
  pinchZoom,
  zoomAtPoint,
} from './touch';
import type { Point, Tap } from './touch';

export interface TouchGestureOptions {
  /** Read at event time so prop changes apply without re-subscribing. */
  isZoomDisabled: () => boolean;
  isReadonly: () => boolean;
  onZoomChanged: (zoom: number) => void;
  /** Called for a detected double-tap; the component passes `doubleClickEvent`. */
  onDoubleTap: (event: { e: TPointerEvent; target?: FabricObject; scenePoint: Point }) => void;
}

/** Attaches touch listeners to canvas.upperCanvasEl. Returns a function that removes them. */
export function enableTouchGestures(canvas: Canvas, options: TouchGestureOptions): () => void {
  const element = canvas.upperCanvasEl;
  // Active touch pointers keyed by pointerId, in client coordinates.
  const pointers = new Map<number, Point>();

  interface GestureState {
    startDistance: number;
    startZoom: number;
    prevMid: Point;
    savedSelection: boolean;
    savedSkipTargetFind: boolean;
  }
  let gesture: GestureState | null = null;
  // Double-tap state: start of the current single touch, and the previous completed tap.
  let tapStart: Tap | null = null;
  let tapInvalid = false;
  let lastTap: Tap | null = null;

  const firstTwo = (): [Point, Point] => {
    const [a, b] = Array.from(pointers.values());
    return [a, b];
  };

  /** Converts client coordinates to canvas-element-relative coordinates. */
  const toCanvasPoint = (p: Point): Point => {
    const rect = element.getBoundingClientRect();
    return { x: p.x - rect.left, y: p.y - rect.top };
  };

  const baseline = (): Pick<GestureState, 'startDistance' | 'startZoom' | 'prevMid'> => {
    const [a, b] = firstTwo();
    return {
      startDistance: distance(a, b),
      startZoom: canvas.getZoom(),
      prevMid: toCanvasPoint(midpoint(a, b)),
    };
  };

  const startGesture = (): void => {
    gesture = {
      ...baseline(),
      savedSelection: canvas.selection,
      savedSkipTargetFind: canvas.skipTargetFind,
    };
    canvas.selection = false;
    canvas.skipTargetFind = true;
  };

  const endGesture = (): void => {
    if (!gesture) {
      return;
    }
    canvas.selection = gesture.savedSelection;
    canvas.skipTargetFind = gesture.savedSkipTargetFind;
    gesture = null;
    // Refresh object coordinates for the final viewport.
    canvas.setViewportTransform(canvas.viewportTransform);
    canvas.requestRenderAll();
  };

  const updateGesture = (): void => {
    if (!gesture) {
      return;
    }
    const [a, b] = firstTwo();
    const curMid = toCanvasPoint(midpoint(a, b));
    let vpt = canvas.viewportTransform.slice();
    let zoomed = false;
    if (!options.isZoomDisabled()) {
      const newZoom = pinchZoom(gesture.startZoom, gesture.startDistance, distance(a, b));
      if (newZoom !== vpt[0]) {
        vpt = zoomAtPoint(vpt, gesture.prevMid, newZoom);
        zoomed = true;
      }
    }
    vpt = panViewport(vpt, gesture.prevMid, curMid);
    gesture.prevMid = curMid;
    canvas.setViewportTransform(vpt as typeof canvas.viewportTransform);
    canvas.requestRenderAll();
    if (zoomed) {
      options.onZoomChanged(canvas.getZoom());
    }
  };

  const detectDoubleTap = (event: PointerEvent): void => {
    if (options.isReadonly()) {
      lastTap = null;
      return;
    }
    const tap: Tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (isDoubleTap(lastTap, tap)) {
      lastTap = null;
      options.onDoubleTap({
        e: event,
        target: canvas.findTarget(event).target,
        scenePoint: canvas.getScenePoint(event),
      });
    } else {
      lastTap = tap;
    }
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') {
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      tapStart = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      tapInvalid = false;
    } else {
      // a multi-touch gesture is not a tap
      tapInvalid = true;
      lastTap = null;
    }
    if (pointers.size >= 2) {
      if (gesture) {
        Object.assign(gesture, baseline());
      } else {
        startGesture();
      }
      event.preventDefault();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !pointers.has(event.pointerId)) {
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (
      tapStart &&
      distance(tapStart, { x: event.clientX, y: event.clientY }) > DOUBLE_TAP_DISTANCE
    ) {
      tapInvalid = true;
    }
    if (gesture) {
      event.preventDefault();
      updateGesture();
    }
  };

  const onPointerEnd = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !pointers.has(event.pointerId)) {
      return;
    }
    const wasSingle = pointers.size === 1;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) {
      endGesture();
    } else if (gesture) {
      Object.assign(gesture, baseline());
    }
    if (event.type === 'pointercancel') {
      lastTap = null;
      tapStart = null;
    } else if (wasSingle && tapStart && !tapInvalid) {
      detectDoubleTap(event);
    }
    if (pointers.size === 0) {
      tapStart = null;
    }
  };

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', onPointerEnd);
  element.addEventListener('pointercancel', onPointerEnd);

  return () => {
    element.removeEventListener('pointerdown', onPointerDown);
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerup', onPointerEnd);
    element.removeEventListener('pointercancel', onPointerEnd);
    pointers.clear();
    endGesture();
  };
}
