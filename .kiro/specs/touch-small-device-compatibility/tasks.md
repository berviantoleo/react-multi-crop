# Implementation Plan: Touch and Small Device Compatibility

## Overview

Add touch gestures (pinch zoom, two-finger pan, double-tap create), touch-sized corner controls, a keyboardless delete button, and a responsive canvas to ReactMultiCrop. Pure math goes in `touch.ts` first, then the component is wired to it. Language: TypeScript. Work is in `packages/react-multi-crop`.

## Tasks

- [x] 1. Add the pure touch helpers
  - [x] 1.1 Create `src/ReactMultiCrop/touch.ts` with the constants and functions from the design
    - Implement `clampZoom`, `distance`, `midpoint`, `pinchZoom`, `zoomAtPoint`, `panViewport`, `isDoubleTap`, `touchCornerSize`, `responsiveSize`
    - Guard zero or non-finite distances in `pinchZoom`
    - _Requirements: 1.1, 1.2, 1.4, 2.1, 3.1, 5.1, 5.3, 6.1, 6.2_
  - [x] 1.2 Add `fast-check` as a dev dependency of `packages/react-multi-crop` using `yarn`
    - _Requirements: 1.1_
  - [x] 1.3 Write property test for pinch zoom
    - **Property 1: Pinch zoom is proportional and bounded**
    - **Validates: Requirements 1.1, 1.4**
  - [x] 1.4 Write property test for pinch midpoint
    - **Property 2: Pinch keeps the gesture midpoint fixed**
    - **Validates: Requirements 1.2**
  - [x] 1.5 Write property test for pan
    - **Property 3: Pan translates by the midpoint movement**
    - **Validates: Requirements 2.1**
  - [x] 1.6 Write property test for double-tap detection
    - **Property 4: Double-tap detection matches the time and distance thresholds**
    - **Validates: Requirements 3.1**
  - [x] 1.7 Write property test for touch corner size
    - **Property 5: Touch corner size is at least the touch target and never smaller than the configured size**
    - **Validates: Requirements 5.1, 5.3**
  - [x] 1.8 Write property test for responsive size
    - **Property 6: Responsive size fits the container and keeps the aspect ratio**
    - **Validates: Requirements 6.1, 6.2**

- [x] 2. Checkpoint
  - Run `yarn test` and `yarn lint` in `packages/react-multi-crop`. Ensure all tests pass, ask the user if questions arise.

- [x] 3. Wire props, touch corners, and page gesture handling
  - [x] 3.1 Add `responsive` and `showDeleteButton` to `IReactMultiCropProps` and `defaultProps` (both `false`)
    - _Requirements: 6.6, 8.2_
  - [x] 3.2 Add `touchCornerSize` to `styleToFabricOptions` in `shapes.ts`, so creation and style updates both apply it
    - Keep the default `cornerSize` of 13
    - _Requirements: 5.1, 5.2, 5.3_
  - [x] 3.3 Export `MIN_ZOOM` and `MAX_ZOOM` from `canvasInteractions.ts` and import them in `touch.ts`
    - Fabric already sets `touch-action: none` on the upper canvas, so no style code is needed
    - _Requirements: 1.4, 7.1, 7.2_
  - [x] 3.4 Write example tests for default props, `touchCornerSize` on created crops, and `touch-action: none` on the upper canvas
    - _Requirements: 5.2, 6.6, 7.1, 8.2_

- [x] 4. Implement touch gestures
  - [x] 4.1 Create `src/ReactMultiCrop/touchGestures.ts` with `enableTouchGestures`, call it from `initialCanvas`, and call its dispose function in the existing `componentWillUnmount`
    - Listen on `canvas.upperCanvasEl` and track touch pointers in a `Map`
    - Handle only `pointerType === 'touch'`
    - _Requirements: 1.1, 2.1, 8.1_
  - [x] 4.2 Implement pinch zoom and two-finger pan using `touch.ts`
    - Call `zoomChanged`; ignore pinch when `disableZoom` is true
    - Disable selection and target finding while a gesture is active, then restore it
    - On gesture end call `setViewportTransform`
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 2.1, 2.2, 2.3_
  - [x] 4.3 Implement double-tap detection that calls the existing `doubleClickEvent`
    - Skip in readonly mode
    - _Requirements: 3.1, 3.2, 3.5_
  - [x] 4.4 Confirm touch select, clear, move, resize, and `input.onChange` use the existing Fabric paths, and fix gaps found
    - _Requirements: 3.3, 3.4, 3.6, 3.7_
  - [x] 4.5 Write example tests for `zoomChanged` on pinch, `disableZoom`, gesture-end viewport refresh, double-tap create and duplicate, readonly blocking, and `onSelect`
    - _Requirements: 1.3, 1.5, 2.2, 3.1, 3.2, 3.5, 3.6, 3.7_

- [x] 5. Checkpoint
  - Run `yarn test` and `yarn lint` in `packages/react-multi-crop`. Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement keyboardless delete
  - [x] 6.1 Render a `Delete selected` button in `render` when `showDeleteButton && !readonly`, calling `deleteShapes`
    - _Requirements: 4.1, 4.2, 4.3_
  - [x] 6.2 Write example tests for button visibility, deletion with `input.onChange`, readonly blocking, and the Delete key regression
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 7. Implement responsive canvas
  - [x] 7.1 Add a `ResizeObserver` on the wrapper when `responsive` is true
    - Use `responsiveSize`, `setDimensions`, and zoom rescaling by the width ratio
    - Stop `syncSize` and `loadImage` from overwriting the responsive size, and drop the fixed pixel size on `Container`
    - Ignore zero width, defer until the image loads, feature-check `ResizeObserver`, disconnect on unmount
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  - [x] 7.2 Write property test for resize preserving crop output
    - **Property 7: Resizing preserves crop output**
    - **Validates: Requirements 6.3, 6.4**
  - [x] 7.3 Write example test that non-responsive mode uses the `width` and `height` props
    - _Requirements: 6.5_

- [x] 8. Documentation, demo, and story
  - [x] 8.1 Document touch gestures and the new props in `documentation/index.md`
    - _Requirements: 8.3_
  - [x] 8.2 Update `examples/demo` and the Storybook story to show touch use, `responsive`, and `showDeleteButton`
    - _Requirements: 8.4_

- [x] 9. Final checkpoint
  - Run `yarn test` and `yarn lint` in `packages/react-multi-crop` and `yarn lint` at the root. Confirm existing mouse and keyboard tests still pass. Ask the user if questions arise.
    - _Requirements: 8.1_

## Notes

- Tasks marked with `*` are optional tests and can be skipped for a faster first version.
- Checkpoints 2, 5, and 9 appear in the graph in the wave after the tasks they gate.
- Property tests need at least 100 runs and a comment `Feature: touch-small-device-compatibility, Property N`.
- Commit messages follow Conventional Commits (`feat` for the new props and gestures).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "3.1"] },
    { "id": 2, "tasks": ["2", "3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4", "4.1", "6.1", "7.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "6.2", "7.2", "7.3"] },
    { "id": 5, "tasks": ["4.4", "8.1", "8.2"] },
    { "id": 6, "tasks": ["4.5"] },
    { "id": 7, "tasks": ["5"] },
    { "id": 8, "tasks": ["9"] }
  ]
}
```
