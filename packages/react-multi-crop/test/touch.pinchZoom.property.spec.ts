/**
 * @jest-environment node
 */
import fc from 'fast-check';
import { MAX_ZOOM, MIN_ZOOM, clampZoom, pinchZoom } from '../src/ReactMultiCrop/touch';

// Feature: touch-small-device-compatibility, Property 1
// Pinch zoom is proportional and bounded.
// **Validates: Requirements 1.1, 1.4**
describe('pinchZoom property', () => {
  const zoomArb = fc.double({ min: 0.001, max: 100, noNaN: true });
  const distArb = fc.double({ min: 0.1, max: 5000, noNaN: true });

  it('returns clampZoom(startZoom * cur / start) within [MIN_ZOOM, MAX_ZOOM]', () => {
    fc.assert(
      fc.property(zoomArb, distArb, distArb, (startZoom, startDist, curDist) => {
        const result = pinchZoom(startZoom, startDist, curDist);
        expect(result).toBe(clampZoom((startZoom * curDist) / startDist));
        expect(result).toBeGreaterThanOrEqual(MIN_ZOOM);
        expect(result).toBeLessThanOrEqual(MAX_ZOOM);
      }),
      { numRuns: 200 },
    );
  });

  it('is proportional to the distance ratio when the result is unclamped', () => {
    fc.assert(
      fc.property(zoomArb, distArb, distArb, (startZoom, startDist, curDist) => {
        const expected = (startZoom * curDist) / startDist;
        fc.pre(expected > MIN_ZOOM && expected < MAX_ZOOM);
        expect(pinchZoom(startZoom, startDist, curDist)).toBeCloseTo(expected, 9);
      }),
      { numRuns: 200 },
    );
  });
});
