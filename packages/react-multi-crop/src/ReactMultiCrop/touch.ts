import { MAX_ZOOM, MIN_ZOOM } from './canvasInteractions';

export { MAX_ZOOM, MIN_ZOOM };
export const TOUCH_TARGET_SIZE = 24;
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_DISTANCE = 20;

export interface Point {
  x: number;
  y: number;
}

export interface Tap extends Point {
  time: number;
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** startZoom * curDistance / startDistance, clamped to [MIN_ZOOM, MAX_ZOOM]. */
export function pinchZoom(startZoom: number, startDistance: number, curDistance: number): number {
  if (
    !Number.isFinite(startZoom) ||
    !Number.isFinite(startDistance) ||
    !Number.isFinite(curDistance) ||
    startDistance <= 0
  ) {
    return clampZoom(Number.isFinite(startZoom) ? startZoom : 1);
  }
  return clampZoom((startZoom * curDistance) / startDistance);
}

/**
 * Viewport transform after zooming to `newZoom` while keeping the canvas
 * point under `screenPoint` fixed.
 */
export function zoomAtPoint(vpt: number[], screenPoint: Point, newZoom: number): number[] {
  const oldZoom = vpt[0];
  if (!oldZoom) {
    return vpt.slice();
  }
  const canvasX = (screenPoint.x - vpt[4]) / oldZoom;
  const canvasY = (screenPoint.y - vpt[5]) / (vpt[3] || oldZoom);
  const next = vpt.slice();
  next[0] = newZoom;
  next[3] = newZoom;
  next[4] = screenPoint.x - canvasX * newZoom;
  next[5] = screenPoint.y - canvasY * newZoom;
  return next;
}

/** Viewport transform translated by the movement of the gesture midpoint. */
export function panViewport(vpt: number[], prevMid: Point, curMid: Point): number[] {
  const next = vpt.slice();
  next[4] = vpt[4] + (curMid.x - prevMid.x);
  next[5] = vpt[5] + (curMid.y - prevMid.y);
  return next;
}

export function isDoubleTap(prev: Tap | null, next: Tap): boolean {
  if (!prev) {
    return false;
  }
  const elapsed = next.time - prev.time;
  return elapsed > 0 && elapsed <= DOUBLE_TAP_MS && distance(prev, next) <= DOUBLE_TAP_DISTANCE;
}

/** max(cornerSize, TOUCH_TARGET_SIZE); TOUCH_TARGET_SIZE when undefined. */
export function touchCornerSize(cornerSize: number | undefined): number {
  if (cornerSize === undefined || !Number.isFinite(cornerSize)) {
    return TOUCH_TARGET_SIZE;
  }
  return Math.max(cornerSize, TOUCH_TARGET_SIZE);
}

/** width = min(containerWidth, maxWidth); height keeps the image aspect ratio. */
export function responsiveSize(
  containerWidth: number,
  maxWidth: number,
  imageWidth: number,
  imageHeight: number,
): { width: number; height: number } {
  const width = Math.min(containerWidth, maxWidth);
  return { width, height: (width * imageHeight) / imageWidth };
}
