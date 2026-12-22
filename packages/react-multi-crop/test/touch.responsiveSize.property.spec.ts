import fc from 'fast-check';
import { responsiveSize } from '../src/ReactMultiCrop/touch';

// Feature: touch-small-device-compatibility, Property 6
// Responsive size fits the container and keeps the aspect ratio.
// **Validates: Requirements 6.1, 6.2**
describe('responsiveSize property', () => {
  const dim = fc.double({ min: 1, max: 10000, noNaN: true });

  it('width is min(container, max) and height keeps the image ratio', () => {
    fc.assert(
      fc.property(dim, dim, dim, dim, (container, maxWidth, imgW, imgH) => {
        const { width, height } = responsiveSize(container, maxWidth, imgW, imgH);
        expect(width).toBe(Math.min(container, maxWidth));
        expect(width).toBeLessThanOrEqual(maxWidth);
        expect(height / width).toBeCloseTo(imgH / imgW, 6);
      }),
      { numRuns: 100 },
    );
  });
});
