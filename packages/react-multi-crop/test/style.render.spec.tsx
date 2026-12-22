import { renderCrop } from './helpers';
import { DEFAULT_CROP_STYLE } from '../src/ReactMultiCrop/style';

const clipping = (id: string, style?: Record<string, unknown>) => ({
  id,
  rect: { x1: 0.1, y1: 0.1, x2: 0.4, y2: 0.4 },
  rectPx: {},
  ...(style ? { style } : {}),
});

describe('style rendering (initial render)', () => {
  test('no style at all: shapes use the library default style (Req 5.1)', () => {
    const { getRects } = renderCrop({
      width: 800,
      height: 800,
      record: { clippings: [clipping('1'), clipping('2')] },
    });
    const rects = getRects();
    expect(rects).toHaveLength(2);
    for (const rect of rects) {
      expect(rect.borderColor).toBe(DEFAULT_CROP_STYLE.borderColor);
      expect(rect.cornerColor).toBe(DEFAULT_CROP_STYLE.cornerColor);
      expect(rect.cornerSize).toBe(DEFAULT_CROP_STYLE.cornerSize);
      expect(rect.fill).toBe(DEFAULT_CROP_STYLE.cropBackgroundColor);
      expect(rect.opacity).toBe(DEFAULT_CROP_STYLE.cropBackgroundOpacity);
      expect(rect.transparentCorners).toBe(DEFAULT_CROP_STYLE.transparentCorners);
    }
  });

  test('top-level props only: shapes use the prop values (Req 4.1, 6.4)', () => {
    const { getRects } = renderCrop({
      width: 800,
      height: 800,
      borderColor: 'red',
      cornerColor: 'blue',
      cornerSize: 20,
      cropBackgroundColor: 'green',
      cropBackgroundOpacity: 0.3,
      transparentCorners: false,
      record: { clippings: [clipping('1'), clipping('2')] },
    });
    const rects = getRects();
    expect(rects).toHaveLength(2);
    for (const rect of rects) {
      expect(rect.borderColor).toBe('red');
      expect(rect.cornerColor).toBe('blue');
      expect(rect.cornerSize).toBe(20);
      expect(rect.fill).toBe('green');
      expect(rect.opacity).toBe(0.3);
      expect(rect.transparentCorners).toBe(false);
    }
  });

  test('clip style sets every property: shape uses the clip values (Req 6.3, 4.1)', () => {
    const { getRects } = renderCrop({
      width: 800,
      height: 800,
      borderColor: 'red',
      record: {
        clippings: [
          clipping('1', {
            borderColor: 'purple',
            cornerColor: 'orange',
            cornerSize: 7,
            cropBackgroundColor: 'pink',
            cropBackgroundOpacity: 0.8,
            transparentCorners: false,
          }),
          clipping('2'),
        ],
      },
    });
    const [first, second] = getRects();
    expect(first.borderColor).toBe('purple');
    expect(first.cornerColor).toBe('orange');
    expect(first.cornerSize).toBe(7);
    expect(first.fill).toBe('pink');
    expect(first.opacity).toBe(0.8);
    expect(first.transparentCorners).toBe(false);
    // The second clip is not affected by the first clip's style.
    expect(second.borderColor).toBe('red');
    expect(second.fill).toBe(DEFAULT_CROP_STYLE.cropBackgroundColor);
  });
});
