# Design Document

## Overview

Issue #2462 asks for default styles, inheritance from the shape class, and no need to override every style variable. The design adds one pure function, `resolveCropStyle`, that computes the effective style of a crop shape from three sources, and routes every code path in `ReactMultiCrop` through it.

Key decisions:

- **One resolver, no shared mutable state.** Today `initialObjects` mutates one `attribute` object across the clip loop, so styles leak between clips. The resolver returns a new object per shape.
- **`undefined` is the only "unset".** Truthiness checks are replaced with `!== undefined` so `0`, `false`, and `''` are honored.
- **Omit keys, never pass `undefined`.** Fabric applies constructor options with `Object.assign`-style semantics, so an `undefined` value can overwrite a class default. The resolver omits unset keys, and the Rect is built from the resolved object so the `Rect` class default applies.
- **Precedence:** Clip_Style > Component_Style > Library_Default_Style > Shape_Class_Default.
- **Library defaults move into a constant.** `DEFAULT_CROP_STYLE` is the single source for the defaults currently written in `defaultProps`. `defaultProps` keeps the same values, so existing behavior is unchanged. Because React fills `defaultProps` for `undefined` props, a prop reset to `undefined` already yields the library default (Requirement 5.2). The Shape_Class_Default tier (1.5) applies only if a default is removed from `DEFAULT_CROP_STYLE` in future.
- **No public API change.** `ICropStyle` and the top-level props stay as they are (Requirement 6).

## Architecture

```mermaid
flowchart TD
  CS[Clip_Style<br/>record.clippings[i].style] --> R[resolveCropStyle]
  PS[Component_Style<br/>top-level style props] --> R
  LD[DEFAULT_CROP_STYLE] --> R
  R --> ES[Effective_Style<br/>unset keys omitted]
  ES --> C1[initialObjects]
  ES --> C2[addNew / doubleClickEvent]
  ES --> C3[componentDidUpdate<br/>prop and clip changes]
  C1 --> F[createObjectByAttribute -> new Rect]
  C2 --> F
  C3 --> S[rect.set on existing shape]
```

## Components and Interfaces

### New module: `src/ReactMultiCrop/style.ts`

```ts
import { ICropStyle } from './interfaces';

/** Library_Default_Style. Same values as the current defaultProps. */
export const DEFAULT_CROP_STYLE: Readonly<ICropStyle> = {
  borderColor: 'black',
  cornerColor: 'black',
  cornerSize: 13,
  cropBackgroundColor: 'yellow',
  cropBackgroundOpacity: 0.5,
  transparentCorners: true,
};

/**
 * Resolves each property independently: clip ?? component ?? library default.
 * A key is omitted from the result when every source is undefined.
 * Does not mutate its inputs and returns a new object on every call.
 */
export function resolveCropStyle(
  clip?: ICropStyle,
  component?: ICropStyle,
  defaults: ICropStyle = DEFAULT_CROP_STYLE,
): ICropStyle;

/** Picks the Style_Property keys out of the component props. */
export function componentStyleFromProps(props: IReactMultiCropProps): ICropStyle;
```

`resolveCropStyle` uses `??` per key over the six `Style_Property` names. `??` treats only `null` and `undefined` as unset, so `0`, `false`, and `''` pass through. `null` is treated as unset, which matches the "unset means fall back" intent and is not reachable through `ICropStyle` types.

### Changes in `ReactMultiCrop.tsx`

- `defaultProps`: build the style entries from `DEFAULT_CROP_STYLE` (same values).
- `initialObjects`: for each clipping, compute `resolveCropStyle(coord.style, componentStyleFromProps(this.props))` and pass the result into `createObject`. Remove the shared mutable `attribute` and the truthy checks.
- `addNew` and `doubleClickEvent`: use `resolveCropStyle(undefined, componentStyleFromProps(this.props))`.
- `createObjectByAttribute`: build the Rect options by spreading the resolved style (mapped to Fabric names: `cropBackgroundColor` to `fill`, `cropBackgroundOpacity` to `opacity`) only for defined keys.
- `componentDidUpdate`: when any component style prop changes, iterate all `rect` objects. For each, find the matching clipping in `this.props.record.clippings` by non-null `id` or `objectId`, resolve with that clip's style, and apply it. This also fixes the current behavior where a prop change overwrites per-clip styles. When a clip's style changes, resolve the same way for the matching shape only.
- `updateCropAttributes`: replaced by a helper `applyStyle(rect, style)` that calls `rect.set` only for defined keys, so unset values are never forced to `''`, `0`, `false`, or `1`.

Matching of canvas shapes to clippings keeps the current rule (`id` or `objectId`), with the added requirement that the id is non-null so shapes added by the user (`id: null`) do not match unrelated clippings.

## Data Models

No new public types. Internal:

```ts
type ResolvedStyle = ICropStyle; // keys present only when a source defined them
```

`IAttribute` keeps its fields. Style fields in it are filled from `ResolvedStyle` instead of being copied from props directly.

## Error Handling

- Missing or partial `style` objects resolve to fallbacks. No exceptions are thrown by the resolver.
- If no clipping matches a canvas shape during an update, the shape is resolved with no Clip_Style.
- Unknown extra keys on `style` are ignored because only the six known keys are read.

## Testing Strategy

Property-based tests cover the pure resolver. Component behavior that depends on the Fabric canvas uses example tests, since each case is one concrete scenario.

- **Library:** `fast-check` added as a devDependency of `packages/react-multi-crop`, used with Jest. Each property runs at least 100 iterations (`numRuns: 100`).
- **Property tests** (file `test/style.property.spec.ts`), one per property below. Each carries the tag `Feature: style-management, Property N: <title>`.
- **Example tests** (extend `test/ReactMultiCrop.spec.tsx`): mount the component with an image and `record`, read the Fabric `Rect` objects from the component's canvas, and assert style values for Requirements 4.1 to 4.5, 5.1, 5.2, 6.3, 6.4. If Fabric cannot create a canvas under jsdom in the current Jest setup, tests mock `canvas` through the existing Jest environment before asserting. This is confirmed in the first test task.
- **Not property-tested:** type compatibility (6.1, 6.2) is verified by `tsc` and the existing build. Documentation (7.1) is reviewed manually.

## Correctness Properties

*A property is a statement that must hold for all valid inputs. Each one below is checked by a generated test.*

### Property 1: Precedence resolution

*For any* clip style, component style, and default style (each property independently `undefined` or any valid value, including `0`, `false`, and `''`), the resolved value of each Style_Property equals the first defined value in the order clip, component, default.

**Validates: Requirements 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 6.3**

### Property 2: Properties resolve independently

*For any* two input sets that differ only in the sources of one Style_Property, the resolved values of every other Style_Property are equal.

**Validates: Requirements 1.1**

### Property 3: Unset keys are omitted

*For any* inputs where every source leaves a Style_Property `undefined`, the resolved object has no own key for that property, and `Object.keys` of the result contains only properties some source defined.

**Validates: Requirements 1.5**

### Property 4: Clip isolation

*For any* list of clip styles and any component style, resolving the list element by element gives the same result for clip `i` as resolving clip `i` alone, regardless of the other clips, their order, or earlier clips' values. In particular, a clip with no style resolves to the component-level result.

**Validates: Requirements 3.1, 3.2**

### Property 5: Resolver purity

*For any* inputs, the resolver returns a new object and leaves its inputs deep-equal to their values before the call. Calling it twice with the same inputs returns deep-equal results.

**Validates: Requirements 3.1, 4.5**

Requirements covered by example tests: 4.1 to 4.5, 5.1, 5.2, 6.4. Requirements 6.1, 6.2, 7.1, and 7.2 are covered by type checking, review, and the existence of the test suite.
