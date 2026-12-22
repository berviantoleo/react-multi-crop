# Design Document

## Overview

ReactMultiCrop (Fabric.js 7.4, class component in `packages/react-multi-crop/src/ReactMultiCrop/ReactMultiCrop.tsx`) already receives pointer input through Fabric, so single-finger select, move, and resize work on touch devices. The gaps are the interactions that depend on a mouse or keyboard (wheel zoom, Alt + drag pan, `mouse:dblclick`, Delete key), small corner controls, and a fixed canvas size.

The component has been split into helper modules, and the design follows that structure: `canvasInteractions.ts` (wheel zoom, Alt panning, `MIN_ZOOM`/`MAX_ZOOM`), `shapes.ts` (Rect creation and `styleToFabricOptions`), and `style.ts` (style resolution). The component keeps the canvas in `state.canvas` and in `this.canvasInstance`.

Key decisions:

- **Pure gesture math in a new module** (`src/ReactMultiCrop/touch.ts`). Pinch zoom, pan, double-tap detection, touch corner size, and responsive sizing are pure functions. This keeps them unit and property testable without Fabric or a browser. `MIN_ZOOM` and `MAX_ZOOM` are exported from `canvasInteractions.ts` (currently private) and imported by `touch.ts`, so wheel and pinch share one bound.
- **Gesture wiring in a new function `enableTouchGestures(canvas, options)`** in `src/ReactMultiCrop/touchGestures.ts`, mirroring `enablePanning`. It returns a dispose function that the component calls in `componentWillUnmount`. The component class only passes callbacks.
- **DOM pointer events for multi-touch.** Fabric 7 does not provide pinch gestures. `enableTouchGestures` attaches `pointerdown`, `pointermove`, `pointerup`, and `pointercancel` listeners to `canvas.upperCanvasEl` and tracks active touch pointers in a `Map`. Only `pointerType === 'touch'` is handled, so mouse behavior is untouched. `canvas.off()` does not remove DOM listeners, so explicit removal is required.
- **Double-tap is detected by `enableTouchGestures`**, because browsers do not fire `dblclick` for touch. A detected double-tap calls the existing `doubleClickEvent` with `{ e, target, scenePoint }`. `doubleClickEvent` already reads `scenePoint` (Fabric 7) and falls back to `absolutePointer`, so creation and duplication logic is reused.
- **Responsive sizing via `ResizeObserver`** on the `#canvas-wrapper` element, enabled by a new optional `responsive` prop (default `false`). The canvas is resized with `setDimensions` and zoom scaled by the width ratio, so crops (stored in image-relative coordinates) keep their relative position. The `Container` component currently fixes `width` and `height` in pixels, so in responsive mode it receives `width="100%"` and no fixed height.
- **Keyboardless delete** is a new optional `showDeleteButton` prop (default `false`) that renders a button calling the existing `deleteShapes`.
- **Touch corner size** is set once in `styleToFabricOptions` (`shapes.ts`) as `touchCornerSize: max(cornerSize, 24)`. Fabric's `ControlProps` has a separate `touchCornerSize`, so the mouse `cornerSize` is unchanged. Because creation (`createRectFromAttribute`) and style updates (`applyStyle`) both go through this function, no other call site changes. When `cornerSize` is undefined the key is omitted today, so the function sets `touchCornerSize` to 24 in that case.
- **`touch-action` is already handled by Fabric.** `CanvasDOMManager` applies `touch-action: none` to the upper canvas unless `allowTouchScrolling` is set, and this library does not set it. The design therefore adds no style code for Req 7; a test asserts the behavior so a Fabric upgrade cannot silently regress it.

## Architecture

```mermaid
flowchart TD
  U[Upper canvas element] -->|pointer events, touch only| G[enableTouchGestures in touchGestures.ts]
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

### `touchGestures.ts`

```ts
export interface TouchGestureOptions {
  /** Read at event time so prop changes apply without re-subscribing. */
  isZoomDisabled: () => boolean;
  isReadonly: () => boolean;
  onZoomChanged: (zoom: number) => void;
  /** Called for a detected double-tap; the component passes `doubleClickEvent`. */
  onDoubleTap: (event: { e: TPointerEvent; target?: FabricObject; scenePoint: Point }) => void;
}

/** Attaches touch listeners to canvas.upperCanvasEl. Returns a function that removes them. */
export function enableTouchGestures(canvas: Canvas, options: TouchGestureOptions): () => void;
```

### Changes in `ReactMultiCrop.tsx`, `shapes.ts`, and `canvasInteractions.ts`

| File | Area | Change |
| --- | --- | --- |
| `canvasInteractions.ts` | Exports | Export `MIN_ZOOM` and `MAX_ZOOM`. No behavior change. |
| `shapes.ts` | `styleToFabricOptions` | Add `touchCornerSize: touchCornerSize(style.cornerSize)` to the returned options (Req 5). |
| `touchGestures.ts` | Pointer handlers | Track touch pointers. With two pointers: compute pinch (skipped when `isZoomDisabled()`) and pan, apply to the canvas, call `onZoomChanged`, and set a gesture-active state that sets `canvas.selection = false` and `canvas.skipTargetFind = true` so no crop is moved or created (Req 2.3). On gesture end, call `setViewportTransform` to refresh object coordinates (Req 2.2) and restore the previous `selection` and `skipTargetFind` values. |
| `touchGestures.ts` | Double-tap | With one pointer, on `pointerup` with little movement, call `isDoubleTap` against the previous tap. On true, build `{ e, target: canvas.findTarget(e).target, scenePoint: canvas.getScenePoint(e) }` and call `onDoubleTap`. Skipped when `isReadonly()` is true. |
| `ReactMultiCrop.tsx` | `initialCanvas` | In the non-readonly branch and the readonly branch, call `enableTouchGestures` (readonly still allows pinch and pan) and store the dispose function in a private field. |
| `ReactMultiCrop.tsx` | Responsive | When `responsive` is true, observe `#canvas-wrapper` with `ResizeObserver`. On change call `responsiveSize`, `canvas.setDimensions`, and rescale zoom by `newWidth / oldWidth`. `syncSize` and `loadImage` must not overwrite a responsive width (they currently assign `canvas.width` and `canvas.height` directly). |
| `ReactMultiCrop.tsx` | `render` | Render a `Delete selected` button when `showDeleteButton && !readonly`. In responsive mode, pass `width="100%"` semantics to `Container` (no fixed pixel width or height). |
| `ReactMultiCrop.tsx` | `componentWillUnmount` | Already disposes the canvas. Add: call the gesture dispose function and disconnect the observer before `canvas.off()`. |

Mouse paths (`mouse:wheel`, `mouse:down` Alt drag, `mouse:dblclick`, `keyboardHandler`) are not modified. `enablePanning` and the gesture code both use `canvas.selection`, but Alt panning is mouse-only and touch pointers never set `altKey`, so they do not interact.

## Data Models

- `Map<number, Point>` of active touch pointers, keyed by `pointerId`, local to the closure in `enableTouchGestures`.
- Gesture state: `{ startDistance, startZoom, prevMid, savedSelection, savedSkipTargetFind }` while two pointers are down.
- `lastTap: Tap | null`.
- Points are in viewport (client-relative to the canvas element) coordinates; `canvas.getScenePoint(e)` converts to scene coordinates for creation.
- No change to `IOutputData`, `ICropProps`, or `IRecordProps`.

## Error Handling

- Zero `startDistance` or non-finite input to `pinchZoom` returns the clamped `startZoom` with no change.
- `pointercancel` and `pointerup` on any tracked pointer end the gesture and clear state, restoring `selection` and `skipTargetFind`.
- `ResizeObserver` is feature-checked. If it is unavailable, responsive mode logs a warning once and keeps the prop sizes.
- A container width of 0 (hidden element) is ignored to avoid a zero-size canvas.
- Responsive resize before the background image loads is deferred until `loadImage` runs, using the stored container width. `loadImage` then derives the height from the image ratio with the responsive width.
- Gesture listeners are removed on unmount and when the canvas is replaced (StrictMode remount), so a disposed canvas never receives events.

## Testing Strategy

Library: Jest with jsdom (existing). Property tests use `fast-check` (new dev dependency), at least 100 runs each. Tests go in `packages/react-multi-crop/test`. Each property test carries a comment `Feature: touch-small-device-compatibility, Property N`.

- **Property tests** for `touch.ts` (below).
- **Example tests** (React Testing Library with mocked Fabric canvas where needed): `zoomChanged` call on pinch; `disableZoom` ignores pinch; `setViewportTransform` on gesture end; double-tap create and duplicate; readonly blocks touch edits and delete; `onSelect` on select and clear; delete button renders only when enabled and removes selection; Delete key regression; default `cornerSize` 13; `responsive` default false and non-responsive sizing; `touch-action: none` on `canvas.upperCanvasEl` (provided by Fabric); gesture listeners removed on unmount; existing wheel, Alt-drag, and double-click tests still pass.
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
