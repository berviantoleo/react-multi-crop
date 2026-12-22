# Implementation Plan: Style Management

## Overview

Add a pure `resolveCropStyle` function in TypeScript and route every style code path in `ReactMultiCrop` through it. Tests go in `packages/react-multi-crop/test`. Do not edit `CHANGELOG.md` or version fields.

## Tasks

- [x] 1. Add the style resolver module
  - [x] 1.1 Create `src/ReactMultiCrop/style.ts` with `DEFAULT_CROP_STYLE`, `resolveCropStyle`, and `componentStyleFromProps`
    - Resolve each property as clip ?? component ?? default, omitting keys no source defines
    - Return a new object and do not mutate inputs
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4_
  - [x] 1.2 Add `fast-check` as a devDependency of `packages/react-multi-crop` using `yarn`
    - _Requirements: 7.2_
  - [x] 1.3 Write property test for precedence resolution
    - **Property 1: Precedence resolution**
    - **Validates: Requirements 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 6.3**
  - [x] 1.4 Write property test for independent properties
    - **Property 2: Properties resolve independently**
    - **Validates: Requirements 1.1**
  - [x] 1.5 Write property test for omitted unset keys
    - **Property 3: Unset keys are omitted**
    - **Validates: Requirements 1.5**
  - [x] 1.6 Write property test for clip isolation
    - **Property 4: Clip isolation**
    - **Validates: Requirements 3.1, 3.2**
  - [x] 1.7 Write property test for resolver purity
    - **Property 5: Resolver purity**
    - **Validates: Requirements 3.1, 4.5**

- [x] 2. Checkpoint
  - Run `yarn test` and `yarn lint` in `packages/react-multi-crop`. Ask the user if questions arise.

- [x] 3. Route component code paths through the resolver
  - [x] 3.1 Build `defaultProps` style values from `DEFAULT_CROP_STYLE` with unchanged values
    - _Requirements: 5.1, 6.1, 6.4_
  - [x] 3.2 Update `createObjectByAttribute` to pass only defined style keys to `new Rect`
    - Map `cropBackgroundColor` to `fill` and `cropBackgroundOpacity` to `opacity`
    - _Requirements: 1.5, 4.1, 4.2_
  - [x] 3.3 Update `initialObjects` to resolve a fresh style per clipping
    - Remove the shared mutable `attribute` and the truthy checks
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 4.1_
  - [x] 3.4 Update `addNew` and `doubleClickEvent` to resolve with no Clip_Style
    - _Requirements: 4.2_
  - [x] 3.5 Replace `updateCropAttributes` with an `applyStyle(rect, style)` helper that sets only defined keys
    - _Requirements: 4.5_
  - [x] 3.6 Update `componentDidUpdate` to recompute per shape using the matching clipping, matching only on non-null `id` or `objectId`
    - Cover both component style prop changes and Clip_Style changes
    - _Requirements: 4.3, 4.4, 4.5, 5.2_

- [x] 4. Add component tests
  - [x] 4.1 Confirm Fabric canvas creation works in the Jest setup and add a test helper that returns the canvas `Rect` objects
    - If it does not work under jsdom, mock the canvas in the helper
    - _Requirements: 7.2_
  - [x] 4.2 Write example tests for initial render, no-style render, and props-only render
    - _Requirements: 4.1, 5.1, 6.3, 6.4_
  - [x] 4.3 Write example tests for added shapes
    - _Requirements: 4.2_
  - [x] 4.4 Write example tests for prop changes, clip style changes, and clearing a clip property
    - _Requirements: 4.3, 4.4, 4.5, 5.2_

- [x] 5. Update documentation
  - [x] 5.1 Document the resolution order and default values in `documentation/index.md`
    - _Requirements: 7.1_

- [x] 6. Final checkpoint
  - Run `yarn test` and `yarn lint` in `packages/react-multi-crop`, and `yarn build`. Ask the user if questions arise.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3", "1.4", "1.5", "1.6", "1.7", "3.1", "3.2"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3.3", "3.4", "3.5"] },
    { "id": 4, "tasks": ["3.6", "4.1"] },
    { "id": 5, "tasks": ["4.2", "4.3", "4.4", "5.1"] },
    { "id": 6, "tasks": ["6"] }
  ]
}
```
