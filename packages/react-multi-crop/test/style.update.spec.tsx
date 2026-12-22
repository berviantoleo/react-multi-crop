import { IReactMultiCropProps, ICropProps, ICropStyle } from '../src/ReactMultiCrop/interfaces';
import { DEFAULT_CROP_STYLE } from '../src/ReactMultiCrop/style';
import { renderCrop } from './helpers';

const clip = (id: string, x: number, style?: ICropStyle): ICropProps => ({
  id,
  rect: { x1: x, y1: 0, x2: x + 0.2, y2: 0.2 },
  rectPx: {},
  style,
});

const withClips = (
  clippings: ICropProps[],
  props: IReactMultiCropProps = {},
): IReactMultiCropProps => ({ width: 800, height: 800, ...props, record: { clippings } });

describe('style updates', () => {
  // Validates: Requirements 4.3
  test('a component style prop change updates every shape without a clip style', () => {
    const { getRects, update } = renderCrop(withClips([clip('a', 0), clip('b', 0.4)]));
    update(
      withClips([clip('a', 0), clip('b', 0.4)], {
        borderColor: 'red',
        cornerColor: 'blue',
        cornerSize: 20,
        cropBackgroundColor: 'green',
        cropBackgroundOpacity: 0.8,
        transparentCorners: false,
      }),
    );
    for (const rect of getRects()) {
      expect(rect.borderColor).toBe('red');
      expect(rect.cornerColor).toBe('blue');
      expect(rect.cornerSize).toBe(20);
      expect(rect.fill).toBe('green');
      expect(rect.opacity).toBe(0.8);
      expect(rect.transparentCorners).toBe(false);
    }
  });

  // Validates: Requirements 4.3
  test('a component style prop change keeps clip styles on their shapes', () => {
    const clippings = [clip('a', 0, { cornerSize: 30 }), clip('b', 0.4)];
    const { getRects, update } = renderCrop(withClips(clippings));
    update(withClips(clippings, { cornerSize: 20, borderColor: 'red' }));
    const [a, b] = getRects();
    expect(a.cornerSize).toBe(30);
    expect(a.borderColor).toBe('red');
    expect(b.cornerSize).toBe(20);
    expect(b.borderColor).toBe('red');
  });

  // Validates: Requirements 4.4
  test('a clip style change updates only the matching shape', () => {
    const { getRects, update } = renderCrop(withClips([clip('a', 0), clip('b', 0.4)]));
    update(
      withClips([
        clip('a', 0, { cropBackgroundColor: 'purple', cropBackgroundOpacity: 0, cornerSize: 0 }),
        clip('b', 0.4),
      ]),
    );
    const [a, b] = getRects();
    expect(a.fill).toBe('purple');
    expect(a.opacity).toBe(0);
    expect(a.cornerSize).toBe(0);
    expect(b.fill).toBe(DEFAULT_CROP_STYLE.cropBackgroundColor);
    expect(b.opacity).toBe(DEFAULT_CROP_STYLE.cropBackgroundOpacity);
    expect(b.cornerSize).toBe(DEFAULT_CROP_STYLE.cornerSize);
  });

  // Validates: Requirements 4.5
  test('clearing a clip property falls back to the library default', () => {
    const { getRects, update } = renderCrop(
      withClips([clip('a', 0, { cornerSize: 30, transparentCorners: false, borderColor: 'red' })]),
    );
    expect(getRects()[0].cornerSize).toBe(30);
    update(withClips([clip('a', 0, { borderColor: 'red' })]));
    const [a] = getRects();
    expect(a.cornerSize).toBe(DEFAULT_CROP_STYLE.cornerSize);
    expect(a.transparentCorners).toBe(DEFAULT_CROP_STYLE.transparentCorners);
    expect(a.borderColor).toBe('red');
  });

  // Validates: Requirements 4.5
  test('clearing a clip property falls back to the component style', () => {
    const props = { cornerSize: 22 };
    const { getRects, update } = renderCrop(withClips([clip('a', 0, { cornerSize: 30 })], props));
    expect(getRects()[0].cornerSize).toBe(30);
    update(withClips([clip('a', 0, { cornerSize: undefined })], props));
    expect(getRects()[0].cornerSize).toBe(22);
  });

  // Validates: Requirements 4.5
  test('removing the whole clip style falls back instead of forcing empty values', () => {
    const { getRects, update } = renderCrop(
      withClips([clip('a', 0, { cropBackgroundColor: 'red', cropBackgroundOpacity: 0.1 })]),
    );
    update(withClips([clip('a', 0)]));
    const [a] = getRects();
    expect(a.fill).toBe(DEFAULT_CROP_STYLE.cropBackgroundColor);
    expect(a.opacity).toBe(DEFAULT_CROP_STYLE.cropBackgroundOpacity);
  });

  // Validates: Requirements 5.2
  test('resetting a component style prop to undefined applies the library default', () => {
    const { getRects, update } = renderCrop(
      withClips([clip('a', 0)], { cornerSize: 40, borderColor: 'red' }),
    );
    expect(getRects()[0].cornerSize).toBe(40);
    update(withClips([clip('a', 0)], { cornerSize: undefined, borderColor: undefined }));
    const [a] = getRects();
    expect(a.cornerSize).toBe(DEFAULT_CROP_STYLE.cornerSize);
    expect(a.borderColor).toBe(DEFAULT_CROP_STYLE.borderColor);
  });
});
