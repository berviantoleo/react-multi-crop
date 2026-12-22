# Design Document

## Overview

ReactMultiCrop (Fabric.js 7, class component in `packages/react-multi-crop/src/ReactMultiCrop/ReactMultiCrop.tsx`) already receives pointer input through Fabric, so single-finger select, move, and resize work on touch devices. The gaps are the interactions that depend on a mouse or keyboard (wheel zoom, Alt + drag pan, `mouse:dblclick`, Delete key), small corner controls, no `touch-action` handling, and a fixed canvas size.

Key decisions:

- **Pure gesture math in a new module** (`src/ReactMultiCrop/touch.ts`). Pinch zoom, pan, double-tap detection, touch corner size, and responsive sizing are pure functions. This keeps them unit and property testable without Fabric or a browser.
- **DOM pointer events for multi-touch.** Fabric 7 does not provide pinch gestures. The component attaches `pointerdown`, `pointermove`, `pointerup`, and `pointercancel` listeners to the canvas upper element (`canvas.upperCanvasEl`) and tracks active touch pointers in a `Map`. Only `pointerType === 'touch'` is handled, so mouse behavior is untouched.
- **Double-tap is detected by the component**, because browsers do not fire `dblclick` for touch. A detected double-tap calls the existing `doubleClickEvent` with a synthetic options object, so creation and duplication logic is reused.
- **Responsive sizing via `ResizeObserver`** on the wrapper element, enabled by a new optional `responsive` prop (default `false`). The canvas is resized with `setDimensions` and zoom scaled by the width ratio, so crops (stored in image-relative coordinates) keep their relative position.
- **Keyboardless delete** is a new optional `showDeleteButton` prop (default `false`) that renders a button calling the existing `deleteShapes`.
- **Touch corner size** is applied by setting `touchCornerSize` on each Rect (Fabric's control hit area for touch) to `max(cornerSize, 24)`. Fabric already supports a separate `touchCornerSize`, so the mouse `cornerSize` is unchanged.

## Architecture

```mermaid
flowchart TD
  U[Upper canvas element] -->|pointer events, touch only| G[Gesture tracker in ReactMultiCrop]
  G -->|2 pointers| P[touch.ts: pinchZoom / panDelta]
  G -->|1 pointer, quick repeat| D[touch.ts: isDoubleTap]
  P --> V[Canvas zoomToPoint / viewportTransform]
  V --> Z[zoomChanged prop]
  D --> E[existing doubleClickEvent]
  E --> O[setOutput -> input.onChange]
  R[ResizeObserver on wrapper] --> S[touch.ts: responsiveSize]
  S --> W[Canvas setDimensions + setZoom]
  B[Delete button] --> X[existing deleteShapes]
  X --> O
```

## Components and Interfaces

### New props (`IReactMultiCropProps`)

```ts
/** Fit the canvas width to its parent container (never above `width`). Default false. */
responsive?: boolean;
/** Render a button that deletes the selected crops, for devices without a keyboard. Default false. */
showDeleteButton?: boolean;
```

`defaultProps` gains `responsive: false` and `showDeleteButton: false`.

### `touch.ts` (pure functions)

```ts
export const MIN_ZOOM = 0.01;
export const MAX_ZOOM = 20;
export const TOUCH_TARGET_SIZE = 24;
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_DISTANCE = 20;

export interface Point { x: number; y: number }
export interface Tap extends Point { time: number }

export function clampZoom(zoom: number): number;
export function distance(a: Point, b: Point): number;
export function midpoint(a: Point, b: Point): Point;

/** startZoom * curDistance / startDistance, clamped to [MIN_ZOOM, MAX_ZOOM]. */
export function pinchZoom(startZoom: number, startDistance: number, curDistance: number): number;

/** Viewport transform after zooming to `newZoom` while keeping the canvas point under `screenPoint` fixed. */
export function zoomAtPoint(vpt: number[], screenPoint: Point, newZoom: number): number[];

/** Viewport transform translated by the movement of the gesture midpoint. */
export function panViewport(vpt: number[], prevMid: Point, curMid: Point): number[];

export function isDoubleTap(prev: Tap | null, next: Tap): boolean;

/** max(cornerSize, TOUCH_TARGET_SIZE); falls back to TOUCH_TARGET_SIZE when cornerSize is undefined. */
export function touchCornerSize(cornerSize: number | undefined): number;

/** width = min(containerWidth, maxWidth); height = width * imageHeight / imageWidth. */
export function responsiveSize(
  containerWidth: number, maxWidth: number, imageWidth: number, imageHeight: number,
): { width: number; height: number };
```

### Changes in `ReactMultiCrop.tsx`

| Area | Change |
| --- | --- |
| `initialCanvas` | Attach pointer listeners on `canvas.upperCanvasEl`; set `touch-action: none` on the upper and lower canvas elements (Req 7). |
| Pointer handlers | Track touch pointers. With two pointers: compute pinch (skipped when `disableZoom`) and pan, apply to the canvas, call `zoomChanged`, and set a `gestureActive` flag that disables `canvas.selection` and sets `canvas.skipTargetFind = true` so no crop is moved or created (Req 2.3). On gesture end, call `setViewportTransform` to refresh object coordinates (Req 2.2). |
| Double-tap | With one pointer, on `pointerup` with no movement, call `isDoubleTap` against the previous tap. On true, call `canvas.findTarget`/pointer helpers to build `{ target, pointer, absolutePointer }` and call `doubleClickEvent`. Skipped in readonly mode and in the existing edit-mode-only wiring. |
| Rect creation | `createObjectByAttribute` sets `touchCornerSize: touchCornerSize(cornerSize)`. `updateCropAttributes` and the per-clip style update in `componentDidUpdate` do the same. |
| Responsive | When `responsive` is true, observe the wrapper with `ResizeObserver`. On change call `responsiveSize`, `canvas.setDimensions`, and rescale zoom by `newWidth / oldWidth`. Disconnect in `componentWillUnmount`. |
| `render` | Render a `Delete selected` button when `showDeleteButton && !readonly`. |
| `componentWillUnmount` | New. Removes pointer listeners and disconnects the observer. |

Mouse paths (`mouse:wheel`, `mouse:down` Alt drag, `mouse:dblclick`, `keyboardHandler`) are not modified.

## Data Models

- `Map<number, Point>` of active touch pointers, keyed by `pointerId`.
- Gesture state: `{ startDistance, startZoom, prevMid }` while two pointers are down.
- `lastTap: Tap | null`.
- No change to `IOutputData`, `ICropProps`, or `IRecordProps`.

## Error Handling

- Zero `startDistance` or non-finite input to `pinchZoom` returns the clamped `startZoom` with no change.
- `pointercancel` and `pointerup` on any tracked pointer end the gesture and clear state, restoring `selection` and `skipTargetFind`.
- `ResizeObserver` is feature-checked. If it is unavailable, responsive mode logs a warning once and keeps the prop sizes.
- A container width of 0 (hidden element) is ignored to avoid a zero-size canvas.
- Responsive resize before the background image loads is deferred until `loadImage` runs, using the stored container width.

## Testing Strategy

Library: Jest with jsdom (existing). Property tests use `fast-check` (new dev dependency), at least 100 runs each. Tests go in `packages/react-multi-crop/test`. Each property test carries a comment `Feature: touch-small-device-compatibility, Property N`.

- **Property tests** for `touch.ts` (below).
- **Example tests** (React Testing Library with mocked Fabric canvas where needed): `zoomChanged` call on pinch; `disableZoom` ignores pinch; `setViewportTransform` on gesture end; double-tap create and duplicate; readonly blocks touch edits and delete; `onSelect` on select and clear; delete button renders only when enabled and removes selection; Delete key regression; default `cornerSize` 13; `responsive` default false and non-responsive sizing; `touch-action: none` style; existing wheel, Alt-drag, and double-click tests still pass.
- **Manual or browser checks** (not automated in jsdom): single-finger move and resize through Fabric, no multi-touch edits during gestures, page scroll outside the canvas, Storybook story and demo on a phone-sized viewport.
- **Docs and demo** (Req 8.3, 8.4): update `documentation/index.md` and `examples/demo`. Reviewed manually.

## Correctness Properties

A property is a statement that must hold for all valid inputs.

### Property 1: Pinch zoom is proportional and bounded

*For any* start zoom, positive start distance, and positive current distance, `pinchZoom` returns `clampZoom(startZoom * cur / start)`, and the result is always within [0.01, 20].

**Validates: Requirements 1.1, 1.4**

### Property 2: Pinch keeps the gesture midpoint fixed

*For any* valid viewport transform, screen point, and new zoom within bounds, the canvas point under the screen point before `zoomAtPoint` equals the canvas point under it after.

**Validates: Requirements 1.2**

### Property 3: Pan translates by the midpoint movement

*For any* viewport transform and two midpoints, `panViewport` changes only the translation entries, by exactly `curMid - prevMid`, and leaves scale entries unchanged.

**Validates: Requirements 2.1**

### Property 4: Double-tap detection matches the time and distance thresholds

*For any* two taps, `isDoubleTap(prev, next)` is true if and only if `0 < next.time - prev.time <= 300` and the distance between them is at most 20; and it is false when `prev` is null.

**Validates: Requirements 3.1**

### Property 5: Touch corner size is at least the touch target and never smaller than the configured size

*For any* `cornerSize` (including undefined), `touchCornerSize` returns a value of at least 24 and, when `cornerSize` is defined, at least `cornerSize`.

**Validates: Requirements 5.1, 5.3**

### Property 6: Responsive size fits the container and keeps the aspect ratio

*For any* positive container width, max width, and image size, `responsiveSize` returns `width = min(containerWidth, maxWidth)` and `height / width` equal to `imageHeight / imageWidth` (within floating-point tolerance).

**Validates: Requirements 6.1, 6.2**

### Property 7: Resizing preserves crop output

*For any* set of normalized crop rectangles and any two responsive canvas widths, converting rectangles to canvas objects and back to output data yields the same normalized `rect` values (within floating-point tolerance) at both widths.

**Validates: Requirements 6.3, 6.4**
