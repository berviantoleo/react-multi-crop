import { Canvas } from 'fabric';

const REGEXP_ORIGINS = /^(\w+:)\/\/([^:/?#]*):?(\d*)/i;
export const MIN_ZOOM = 0.01;
export const MAX_ZOOM = 20;

/** True when the URL has a different protocol, hostname or port than the current page. */
export function isCrossOriginURL(url: string): boolean {
  const parts = url.match(REGEXP_ORIGINS);
  return (
    parts !== null &&
    (parts[1] !== window.location.protocol ||
      parts[2] !== window.location.hostname ||
      parts[3] !== window.location.port)
  );
}

/** Next zoom level for a mouse wheel delta, clamped to the supported range. */
export function zoomFromWheel(currentZoom: number, deltaY: number): number {
  const zoom = currentZoom * 0.999 ** deltaY;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Enables panning the canvas by holding Alt and dragging. */
export function enablePanning(canvas: Canvas): void {
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  canvas.on('mouse:down', (opt: any) => {
    const evt = opt.e;
    if (evt.altKey === true) {
      isDragging = true;
      canvas.selection = false;
      lastX = evt.clientX;
      lastY = evt.clientY;
    }
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  canvas.on('mouse:move', (opt: any) => {
    if (!isDragging) {
      return;
    }
    const evt = opt.e;
    const vpt = canvas.viewportTransform;
    vpt[4] += evt.clientX - lastX;
    vpt[5] += evt.clientY - lastY;
    canvas.requestRenderAll();
    lastX = evt.clientX;
    lastY = evt.clientY;
  });
  canvas.on('mouse:up', () => {
    // recalculate interaction for all objects after the viewport moved
    canvas.setViewportTransform(canvas.viewportTransform);
    isDragging = false;
    canvas.selection = true;
  });
}
