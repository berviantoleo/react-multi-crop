# Implementation Plan

## Overview

Fix the StrictMode canvas duplication in ReactMultiCrop (issue #2637), then migrate the demo to Vite. Tasks run in order.

## Tasks

- [x] 1. Write exploration test that fails on unfixed code
  - [x] 1.1 Add a StrictMode test to `packages/react-multi-crop/test/ReactMultiCrop.spec.tsx`
    - Mock `FabricImage.fromURL`, render `<ReactMultiCrop>` inside `<React.StrictMode>`, and assert one Fabric wrapper around the `<canvas>` and a background image on the live canvas
    - Run it and record that it fails on current code; if it passes, stop and revisit the design root cause
    - _Requirements: 1.1, 1.2, 2.1, 2.2_

- [x] 2. Write preservation tests that pass on unfixed code
  - [x] 2.1 Add single-mount tests (no StrictMode)
    - Image loads, `record` crops render, and `input.onChange` is called with the crops
    - _Requirements: 3.1_
  - [x] 2.2 Add interaction and prop tests
    - Delete key removes the selected crop, double click adds a crop, `readonly` locks crops, and `zoomLevel`, `width`, `height` updates apply
    - _Requirements: 3.2, 3.3, 3.4_

- [x] 3. Fix `ReactMultiCrop` lifecycle
  - [x] 3.1 Make canvas initialization idempotent
    - Add `private canvasInstance: Canvas | null`, guard `componentDidMount`, and assign the instance in `initialCanvas`
    - _Requirements: 2.1, 2.2_
  - [x] 3.2 Add unmount cleanup
    - Add `componentWillUnmount` that calls `off()`, `dispose()` with caught errors, and clears `canvasInstance`
    - _Requirements: 2.3_
  - [x] 3.3 Guard async image loading
    - Capture the canvas in `initialImage`, ignore results when `canvasInstance` differs, and add `.catch` that logs with `console.error`
    - _Requirements: 2.4, 1.4_
  - [x] 3.4 Add fix-check tests
    - Unmount calls `dispose`, a late `fromURL` result after unmount is ignored, and a rejected `fromURL` logs without throwing
    - _Requirements: 2.3, 2.4_
  - [x] 3.5 Confirm the exploration test (1.1) and preservation tests (2.1, 2.2) pass
    - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.6_

- [x] 4. Checkpoint
  - Run `yarn lerna run test --scope @berviantoleo/react-multi-crop` and `yarn lint`. Ask the user if questions arise.

- [x] 5. Migrate the demo to Vite
  - [x] 5.1 Add Vite config and entry
    - Create `examples/demo/vite.config.ts` (plugin-react, port 3000, `outDir: 'build'`, `base` from `PUBLIC_URL`) and move `public/index.html` to `examples/demo/index.html` with a module script entry
    - _Requirements: 2.5, 3.5_
  - [x] 5.2 Update source files
    - Wrap `<App />` in `<StrictMode>` in `src/index.tsx`, delete `serviceWorker.ts` and `react-app-env.d.ts`, add `vite-env.d.ts`, and fix any `process.env.PUBLIC_URL` usage
    - _Requirements: 2.5_
  - [x] 5.3 Update `examples/demo/package.json`
    - Replace `react-scripts` with `vite`, `@vitejs/plugin-react`, `vitest`, `jsdom`; change `start`, `build`, `test` scripts and remove `eject`
    - _Requirements: 2.5, 2.6_
  - [x] 5.4 Port `App.test.tsx` to Vitest
    - Render `<App />` inside `StrictMode` and unmount
    - _Requirements: 2.5, 2.6_
  - [x] 5.5 Add a Cypress check that the image remains after a click
    - Extend `cypress/e2e/sample.cy.js`
    - _Requirements: 2.2, 2.6_

- [x] 6. Update CI and deployment
  - [x] 6.1 Update workflows
    - Remove `SKIP_PREFLIGHT_CHECK` and `DISABLE_ESLINT_PLUGIN` from `.github/workflows/test.yml` and `release.yml`, run the demo unit tests, and keep `PUBLIC_URL` and the `examples/demo/build` path
    - _Requirements: 2.6, 3.5_
  - [x] 6.2 Check `Dockerfile`, `deploy.sh`, `eslint.config.mjs`, and `.prettierignore`
    - Confirm they still work with the Vite output folder and update if not
    - _Requirements: 3.5_

- [x] 7. Final checkpoint
  - Run package tests, lint, `yarn lerna run build --scope @berviantoleo/react-multi-crop-demo`, demo unit tests, and Cypress. Confirm `examples/demo/build/index.html` exists. Ask the user if questions arise.
  - _Requirements: 2.5, 2.6, 3.5_

## Notes

- Task 1.1 must fail on unfixed code. If it passes, revisit the root cause in the design before continuing.
- Tasks 2.1 and 2.2 must pass on unfixed code.
