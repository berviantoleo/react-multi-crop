/**
 * @jest-environment node
 */
import fc from 'fast-check';
import { MAX_ZOOM, MIN_ZOOM, Point, zoomAtPoint } from '../src/ReactMultiCrop/touch';

const zoomArb = fc.double({
  min: MIN_ZOOM,
  max: MAX_ZOOM,
  noNaN: true,
  noDefaultInfinity: true,
});
const coordArb = fc.double({
  min: -5000,
  max: 5000,
  noNaN: true,
  noDefaultInfinity: true,
});

const toCanvas = (vpt: number[], p: Point): Point => ({
  x: (p.x - vpt[4]) / vpt[0],
  y: (p.y - vpt[5]) / vpt[3],
});

describe('zoomAtPoint', () => {
  // Feature: touch-small-device-compatibility, Property 2
  // **Validates: Requirements 1.2**
  it('keeps the canvas point under the screen point fixed', () => {
    fc.assert(
      fc.property(
        zoomArb,
        coordArb,
        coordArb,
        coordArb,
        coordArb,
        zoomArb,
        (oldZoom, tx, ty, sx, sy, newZoom) => {
          const vpt = [oldZoom, 0, 0, oldZoom, tx, ty];
          const screen = { x: sx, y: sy };
          const before = toCanvas(vpt, screen);
          const next = zoomAtPoint(vpt, screen, newZoom);
          const after = toCanvas(next, screen);
          const tol = 1e-6;
          expect(next[0]).toBe(newZoom);
          expect(next[3]).toBe(newZoom);
          expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(
            tol * Math.max(1, Math.abs(before.x)),
          );
          expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(
            tol * Math.max(1, Math.abs(before.y)),
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});
