import fc from 'fast-check';
import { Canvas, FabricImage, Rect } from 'fabric';
import { createRectFromCoord, shapeToOutputData } from '../src/ReactMultiCrop/shapes';
import { IRectCoord } from '../src/ReactMultiCrop/interfaces';
import { responsiveSize } from '../src/ReactMultiCrop/touch';

// Feature: touch-small-device-compatibility, Property 7
// Resizing preserves crop output.
// **Validates: Requirements 6.3, 6.4**
describe('responsive resize property', () => {
  const IMG_W = 400;
  const IMG_H = 300;
  const MAX_WIDTH = 1000;

  const rectArb = fc
    .record({
      x1: fc.double({ min: 0, max: 0.9, noNaN: true }),
      y1: fc.double({ min: 0, max: 0.9, noNaN: true }),
      w: fc.double({ min: 0.05, max: 0.1, noNaN: true }),
      h: fc.double({ min: 0.05, max: 0.1, noNaN: true }),
    })
    .map(({ x1, y1, w, h }): IRectCoord => ({ x1, y1, x2: x1 + w, y2: y1 + h }));
  const widthArb = fc.integer({ min: 100, max: MAX_WIDTH });

  function outputs(canvas: Canvas): IRectCoord[] {
    return canvas.getObjects('rect').map((obj, index) => {
      const output = shapeToOutputData(obj as Rect, canvas, {});
      expect(output).not.toBeNull();
      expect(output!.id).toBe(`id-${index}`);
      return JSON.parse(output!.rect as string) as IRectCoord;
    });
  }

  function resize(canvas: Canvas, containerWidth: number): void {
    const size = responsiveSize(containerWidth, MAX_WIDTH, IMG_W, IMG_H);
    const ratio = size.width / canvas.getWidth();
    const zoom = canvas.getZoom() * ratio;
    canvas.setDimensions({ width: size.width, height: size.height });
    canvas.setZoom(zoom);
  }

  it('keeps normalized rect output the same at two canvas widths', () => {
    const source = document.createElement('canvas');
    source.width = IMG_W;
    source.height = IMG_H;
    fc.assert(
      fc.property(
        fc.array(rectArb, { minLength: 1, maxLength: 5 }),
        widthArb,
        widthArb,
        (rects, w1, w2) => {
          const canvas = new Canvas(document.createElement('canvas'), {
            width: MAX_WIDTH,
            height: 750,
          });
          const background = new FabricImage(source);
          canvas.backgroundImage = background;
          rects.forEach((rect, index) => {
            canvas.add(createRectFromCoord(background, { id: `id-${index}`, rect }, {}, false));
          });
          try {
            resize(canvas, w1);
            const first = outputs(canvas);
            resize(canvas, w2);
            const second = outputs(canvas);
            rects.forEach((expected, i) => {
              for (const key of ['x1', 'y1', 'x2', 'y2'] as const) {
                expect(first[i][key]).toBeCloseTo(expected[key], 6);
                expect(second[i][key]).toBeCloseTo(expected[key], 6);
              }
            });
          } finally {
            canvas.dispose();
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
