/**
 * @jest-environment node
 */
import fc from 'fast-check';
import { ICropStyle } from '../src/ReactMultiCrop/interfaces';
import { resolveCropStyle } from '../src/ReactMultiCrop/style';

const STYLE_KEYS = [
  'borderColor',
  'cornerColor',
  'cornerSize',
  'cropBackgroundColor',
  'cropBackgroundOpacity',
  'transparentCorners',
] as const;
type StyleKey = (typeof STYLE_KEYS)[number];

const has = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

// Each property is absent, explicitly undefined, or a valid value
// (including the falsy values 0, false and '').
const maybe = <T>(arb: fc.Arbitrary<T>) => fc.option(arb, { nil: undefined, freq: 2 });

const colorArb = fc.oneof(fc.constant(''), fc.constantFrom('red', 'black', '#fff'), fc.string());
const sizeArb = fc.oneof(fc.constant(0), fc.nat({ max: 100 }));
const opacityArb = fc.oneof(
  fc.constant(0),
  fc.constant(1),
  fc.double({ min: 0, max: 1, noNaN: true }),
);

const styleArb: fc.Arbitrary<ICropStyle> = fc.record(
  {
    borderColor: maybe(colorArb),
    cornerColor: maybe(colorArb),
    cornerSize: maybe(sizeArb),
    cropBackgroundColor: maybe(colorArb),
    cropBackgroundOpacity: maybe(opacityArb),
    transparentCorners: maybe(fc.boolean()),
  },
  { requiredKeys: [] },
);
const maybeStyleArb = fc.option(styleArb, { nil: undefined });

const NUM_RUNS = { numRuns: 100 };

describe('Property 1: Precedence resolution', () => {
  // **Validates: Requirements 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 6.3**
  it('Feature: style-management, Property 1: Precedence resolution', () => {
    fc.assert(
      fc.property(maybeStyleArb, maybeStyleArb, styleArb, (clip, component, defaults) => {
        const result = resolveCropStyle(clip, component, defaults);
        for (const key of STYLE_KEYS) {
          const expected = [clip?.[key], component?.[key], defaults[key]].find(
            (v) => v !== undefined,
          );
          expect(result[key]).toBe(expected);
        }
      }),
      NUM_RUNS,
    );
  });
});

describe('Property 2: Properties resolve independently', () => {
  // **Validates: Requirements 1.1**
  it('Feature: style-management, Property 2: Properties resolve independently', () => {
    // Returns a copy of `style` where only `key` is taken from `source`.
    const withKeyFrom = (
      style: ICropStyle | undefined,
      source: ICropStyle | undefined,
      key: StyleKey,
    ): ICropStyle => {
      const copy: Record<string, unknown> = { ...(style ?? {}) };
      delete copy[key];
      if (source?.[key] !== undefined) copy[key] = source[key];
      return copy as ICropStyle;
    };
    fc.assert(
      fc.property(
        maybeStyleArb,
        maybeStyleArb,
        styleArb,
        maybeStyleArb,
        maybeStyleArb,
        styleArb,
        fc.constantFrom(...STYLE_KEYS),
        (clipA, compA, defA, clipB, compB, defB, key) => {
          // Input set 2 equals set 1 for every property except `key`.
          const first = resolveCropStyle(clipA, compA, defA);
          const second = resolveCropStyle(
            withKeyFrom(clipA, clipB, key),
            withKeyFrom(compA, compB, key),
            withKeyFrom(defA, defB, key),
          );
          for (const other of STYLE_KEYS) {
            if (other === key) continue;
            expect(has(second, other)).toBe(has(first, other));
            expect(second[other]).toEqual(first[other]);
          }
        },
      ),
      NUM_RUNS,
    );
  });
});

describe('Property 3: Unset keys are omitted', () => {
  // **Validates: Requirements 1.5**
  it('Feature: style-management, Property 3: Unset keys are omitted', () => {
    fc.assert(
      fc.property(maybeStyleArb, maybeStyleArb, styleArb, (clip, component, defaults) => {
        const result = resolveCropStyle(clip, component, defaults);
        const sources = [clip, component, defaults];
        for (const key of STYLE_KEYS) {
          if (!sources.some((s) => s?.[key] !== undefined)) {
            expect(has(result, key)).toBe(false);
          }
        }
        for (const key of Object.keys(result)) {
          expect(STYLE_KEYS as readonly string[]).toContain(key);
          expect(sources.some((s) => s?.[key as StyleKey] !== undefined)).toBe(true);
          expect(result[key as StyleKey]).not.toBeUndefined();
        }
      }),
      NUM_RUNS,
    );
  });
});

describe('Property 4: Clip isolation', () => {
  // **Validates: Requirements 3.1, 3.2**
  it('Feature: style-management, Property 4: Clip isolation', () => {
    fc.assert(
      fc.property(
        fc.array(maybeStyleArb, { maxLength: 10 }),
        styleArb,
        styleArb,
        (clips, component, defaults) => {
          const together = clips.map((clip) => resolveCropStyle(clip, component, defaults));
          // Resolve each clip alone, in reverse order, with fresh calls.
          const alone: ICropStyle[] = [];
          for (let i = clips.length - 1; i >= 0; i--) {
            alone[i] = resolveCropStyle(clips[i], component, defaults);
          }
          expect(together).toEqual(alone);
          // A clip with no style resolves to the component-level result.
          const componentLevel = resolveCropStyle(undefined, component, defaults);
          clips.forEach((clip, i) => {
            if (clip === undefined) expect(together[i]).toEqual(componentLevel);
          });
          expect(resolveCropStyle({}, component, defaults)).toEqual(componentLevel);
          // No object is shared between clips.
          together.forEach((a, i) =>
            together.forEach((b, j) => {
              if (i !== j) expect(a).not.toBe(b);
            }),
          );
        },
      ),
      NUM_RUNS,
    );
  });
});

describe('Property 5: Resolver purity', () => {
  // **Validates: Requirements 3.1, 4.5**
  it('Feature: style-management, Property 5: Resolver purity', () => {
    fc.assert(
      fc.property(maybeStyleArb, maybeStyleArb, styleArb, (clip, component, defaults) => {
        // Styles are flat, so spread copies keep undefined-valued keys (Jest 27 has no structuredClone).
        const before = [clip, component, defaults].map((s) => (s === undefined ? s : { ...s }));
        const result = resolveCropStyle(clip, component, defaults);
        expect(result).not.toBe(clip);
        expect(result).not.toBe(component);
        expect(result).not.toBe(defaults);
        expect([clip, component, defaults]).toEqual(before);

        const again = resolveCropStyle(clip, component, defaults);
        expect(again).toEqual(result);
        expect(again).not.toBe(result);
      }),
      NUM_RUNS,
    );
  });
});
