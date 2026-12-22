# Bugfix Requirements Document

## Introduction

GitHub issue #2637 reports that in a Vite project (React, npm) the background image disappears when the user clicks the `<ReactMultiCrop>` component. No errors appear in the browser console. The reporter copied the demo code from this repository, so the demo and the library behave differently under Vite than under the current `react-scripts` setup.

The demo in `examples/demo` still uses the deprecated `react-scripts` (Create React App). This fix has two parts: make `ReactMultiCrop` work correctly in a Vite-based app, and migrate the demo to Vite so the library is tested in the toolchain that users run.

## Bug Analysis

### Current Behavior (Defect)

When `ReactMultiCrop` is rendered in a Vite app, the canvas is initialized and the image is shown, then the image vanishes on the first click. The component has no unmount cleanup, and it creates a Fabric `Canvas` in `componentDidMount` for an element that may already be bound to a Fabric canvas. Vite's React template renders inside `React.StrictMode`, which mounts components twice in development.

1.1 WHEN `ReactMultiCrop` is rendered inside `React.StrictMode` (Vite default template) THEN the system creates more than one Fabric `Canvas` for the same `<canvas>` element
1.2 WHEN the user clicks on the component after the duplicate canvas was created THEN the system shows a blank canvas, because the active interactive canvas has no background image
1.3 WHEN the component unmounts or remounts THEN the system leaves the previous Fabric canvas and its event handlers undisposed
1.4 WHEN the image disappears THEN the system logs no error, so the failure cannot be diagnosed from the console
1.5 WHEN the demo is built or run THEN the system uses the deprecated `react-scripts` toolchain, which does not reproduce Vite behavior

### Expected Behavior (Correct)

2.1 WHEN `ReactMultiCrop` is rendered inside `React.StrictMode` THEN the system SHALL create exactly one live Fabric `Canvas` for the `<canvas>` element
2.2 WHEN the user clicks on the component THEN the system SHALL keep the background image visible
2.3 WHEN the component unmounts THEN the system SHALL dispose the Fabric canvas and remove its event handlers, so a later mount initializes a fresh canvas with the image loaded
2.4 WHEN the image finishes loading after the component has unmounted THEN the system SHALL ignore the result and not touch a disposed canvas
2.5 WHEN the demo is built or run THEN the system SHALL use Vite, with the demo rendered under `React.StrictMode`
2.6 WHEN CI runs THEN the system SHALL build the demo with Vite and run the unit and Cypress tests against it

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `ReactMultiCrop` is mounted once outside `StrictMode` THEN the system SHALL CONTINUE TO load the image, render the stored crops, and emit output through `input.onChange`
3.2 WHEN the user double-clicks, drags, resizes, or presses Delete THEN the system SHALL CONTINUE TO add, modify, and remove crops as before
3.3 WHEN props such as `zoomLevel`, `width`, `height`, `activeObject`, and style props change THEN the system SHALL CONTINUE TO update the canvas as before
3.4 WHEN `readonly` is true THEN the system SHALL CONTINUE TO lock crops and emit hover and select events
3.5 WHEN the demo is published THEN the system SHALL CONTINUE TO produce a static bundle that the release workflow and Dockerfile can deploy
3.6 WHEN the library is published THEN the system SHALL CONTINUE TO expose the same public API and props
