import fc from 'fast-check';
import { TOUCH_TARGET_SIZE, touchCornerSize } from '../src/ReactMultiCrop/touch';

// Feature: touch-small-device-compatibility, Property 5
// Touch corner size is at least the touch target and never smaller than the
// configured size.
// **Validates: Requirements 5.1, 5.3**
describe('touchCornerSize property', () => {
  const cornerSizeArb = fc.oneof(
    fc.constant(undefined),
    fc.double({ min: 0, max: 1000, noNaN: true }),
    fc.integer({ min: 0, max: 1000 }),
  );

  it('is at least 24 and at least cornerSize when defined', () => {
    fc.assert(
      fc.property(cornerSizeArb, (cornerSize) => {
        const result = touchCornerSize(cornerSize);
        expect(result).toBeGreaterThanOrEqual(TOUCH_TARGET_SIZE);
        if (cornerSize !== undefined) {
          expect(result).toBeGreaterThanOrEqual(cornerSize);
        }
      }),
      { numRuns: 100 },
    );
  });
});
