import fc from 'fast-check';
import {
  DOUBLE_TAP_DISTANCE,
  DOUBLE_TAP_MS,
  distance,
  isDoubleTap,
  Tap,
} from '../src/ReactMultiCrop/touch';

// Feature: touch-small-device-compatibility, Property 4
// Double-tap detection matches the time and distance thresholds.
// **Validates: Requirements 3.1**
describe('isDoubleTap property', () => {
  const coord = fc.double({ min: -1000, max: 1000, noNaN: true });
  const tapArb: fc.Arbitrary<Tap> = fc.record({
    x: coord,
    y: coord,
    time: fc.integer({ min: 0, max: 100000 }),
  });

  it('is true iff 0 < dt <= 300 and distance <= 20', () => {
    fc.assert(
      fc.property(tapArb, tapArb, (prev, next) => {
        const dt = next.time - prev.time;
        const expected =
          dt > 0 && dt <= DOUBLE_TAP_MS && distance(prev, next) <= DOUBLE_TAP_DISTANCE;
        expect(isDoubleTap(prev, next)).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  it('is true for taps generated inside both thresholds', () => {
    fc.assert(
      fc.property(
        tapArb,
        fc.integer({ min: 1, max: DOUBLE_TAP_MS }),
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.double({ min: 0, max: DOUBLE_TAP_DISTANCE - 0.01, noNaN: true }),
        (prev, dt, angle, radius) => {
          const next: Tap = {
            x: prev.x + Math.cos(angle) * radius,
            y: prev.y + Math.sin(angle) * radius,
            time: prev.time + dt,
          };
          expect(isDoubleTap(prev, next)).toBe(true);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('is false when prev is null', () => {
    fc.assert(
      fc.property(tapArb, (next) => {
        expect(isDoubleTap(null, next)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});
