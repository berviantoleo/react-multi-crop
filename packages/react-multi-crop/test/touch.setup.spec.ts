import ReactMultiCrop from '../src/ReactMultiCrop/ReactMultiCrop';
import { renderCrop } from './helpers';

const clipping = (id: string) => ({
  id,
  rect: { x1: 0.1, y1: 0.1, x2: 0.4, y2: 0.4 },
  rectPx: {},
});

describe('touch setup', () => {
  test('responsive and showDeleteButton default to false (Req 6.6, 8.2)', () => {
    expect(ReactMultiCrop.defaultProps?.responsive).toBe(false);
    expect(ReactMultiCrop.defaultProps?.showDeleteButton).toBe(false);
  });

  test('created crops get touchCornerSize 24 and keep the default cornerSize 13 (Req 5.2)', () => {
    const { getRects } = renderCrop({
      width: 800,
      height: 800,
      record: { clippings: [clipping('1'), clipping('2')] },
    });
    const rects = getRects();
    expect(rects).toHaveLength(2);
    for (const rect of rects) {
      expect(rect.cornerSize).toBe(13);
      expect(rect.touchCornerSize).toBe(24);
    }
  });

  test('upper canvas has touch-action: none (Req 7.1)', () => {
    const { getCanvas } = renderCrop({ width: 800, height: 800 });
    // jsdom's CSSStyleDeclaration drops the `touch-action` property, so it cannot be read back.
    // Fabric sets `touch-action: none` on the upper canvas exactly when `allowTouchScrolling`
    // is false, so assert that the library leaves it disabled.
    const canvas = getCanvas();
    expect(canvas.upperCanvasEl).toBeInstanceOf(HTMLCanvasElement);
    expect(canvas.allowTouchScrolling).toBe(false);
  });
});
