/**
 * @jest-environment node
 */
import fc from 'fast-check';
import { panViewport } from '../src/ReactMultiCrop/touch';

const num = fc.double({ min: -1e6, max: 1e6, noNaN: true });
const point = fc.record({ x: num, y: num });
const vpt = fc.tuple(num, num, num, num, num, num);

describe('panViewport property', () => {
  // Feature: touch-small-device-compatibility, Property 3
  // **Validates: Requirements 2.1**
  it('translates only e/f entries by the midpoint movement', () => {
    fc.assert(
      fc.property(vpt, point, point, (v, prev, cur) => {
        const input = [...v];
        const out = panViewport(input, prev, cur);
        expect(input).toEqual(v);
        expect(out).toHaveLength(6);
        for (const i of [0, 1, 2, 3]) {
          expect(out[i]).toBe(v[i]);
        }
        expect(out[4]).toBeCloseTo(v[4] + (cur.x - prev.x), 6);
        expect(out[5]).toBeCloseTo(v[5] + (cur.y - prev.y), 6);
      }),
      { numRuns: 100 },
    );
  });
});
