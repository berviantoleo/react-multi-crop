# Vite Demo Image Disappears Bugfix Design

## Overview

Issue #2637: in a Vite app the `ReactMultiCrop` background image disappears on click, with no console error. The likely cause is that `ReactMultiCrop` has no unmount cleanup and always creates a Fabric `Canvas` in `componentDidMount`. Vite's React template wraps the app in `React.StrictMode`, which mounts, unmounts, and remounts components in development. The remount creates a second Fabric canvas on a `<canvas>` element that Fabric has already wrapped.

The fix has two parts:

1. Make the library safe under StrictMode: dispose the canvas on unmount and ignore late image loads.
2. Migrate `examples/demo` from the deprecated `react-scripts` to Vite, rendered under `StrictMode`, so tests cover the reporter's setup.

This root cause is a hypothesis. The first task is an exploration test that fails on current code. If it passes, revisit this design before writing the fix.

## Glossary

- **Bug_Condition (C)**: `ReactMultiCrop` is mounted under `React.StrictMode` (double mount) or remounted without cleanup.
- **Property (P)**: After mount, exactly one live Fabric canvas exists for the element, it holds the background image, and the image stays visible after a click.
- **Preservation**: Behavior for single mounts and all existing interactions must not change.
- **initialCanvas**: Method in `ReactMultiCrop.tsx` that creates the Fabric `Canvas`.
- **canvasInstance**: New private field holding the live canvas.

## Bug Details

### Bug Condition

The bug appears when the component mounts twice with no disposal between mounts. Two Fabric canvases then share one `<canvas>` element, and the interactive layer is not the one holding the background image.

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type MountSequence
  OUTPUT: boolean
  RETURN X.mountCount >= 2 AND NOT X.disposedBetweenMounts
END FUNCTION
```

### Examples

- Vite template, `<StrictMode><App/></StrictMode>`, render `<ReactMultiCrop image=... />`: image shows, then vanishes on the first click.
- Same component in the current `react-scripts` demo (no StrictMode in `index.tsx`): works, which is why the demo hid the bug.
- A parent that unmounts and remounts the component (route change, conditional render): stale canvas and handlers remain.
- Image URL resolves after unmount: `loadImage` runs against a dead canvas.

## Expected Behavior

### Preservation Requirements

- Single mount outside StrictMode loads the image, renders stored crops, and emits `input.onChange` output (3.1).
- Double click, drag, resize, and Delete behave as before (3.2).
- Prop updates (`zoomLevel`, `width`, `height`, `activeObject`, style props) apply as before (3.3).
- `readonly` locks crops and emits hover and select events (3.4).
- The demo still produces a static bundle in `examples/demo/build` for the release workflow and Dockerfile (3.5).
- Public API and props are unchanged (3.6).

## Hypothesized Root Cause

1. **No unmount cleanup**: the class has no `componentWillUnmount`, so the first canvas is never disposed (1.3).
2. **Non-idempotent initialization**: `componentDidMount` checks `state.canvas`, which is still null when StrictMode remounts, so `initialCanvas` runs twice (1.1, 1.2).
3. **Unguarded async load**: `FabricImage.fromURL(...).then(loadImageNow)` has no staleness check and no `.catch`, so late results hit a stale canvas and failures are silent (2.4, 1.4).
4. **Demo hides the bug**: the CRA demo does not use StrictMode and `react-scripts` is deprecated (1.5).

If the exploration test passes on current code, the other candidates are Fabric 7 behavior on a re-initialized element and the Vite dev server's duplicate React or Fabric module resolution. Investigate those next.

## Fix Implementation

### Changes Required

**File**: `packages/react-multi-crop/src/ReactMultiCrop/ReactMultiCrop.tsx`

- Add `private canvasInstance: Canvas | null = null`.
- `componentDidMount`: call `initialCanvas()` only when `canvasInstance` is null.
- `initialCanvas`: assign `canvasInstance` before `setState`.
- Add `componentWillUnmount`: call `off()` on the canvas, then `dispose()` (Fabric 7 returns a promise; catch and log errors), then set `canvasInstance = null`.
- `initialImage`: capture the canvas that started the load. In the `.then`, return early if `this.canvasInstance !== captured`. Add `.catch` that logs with `console.error`.
- No change to props, state shape, or public methods.

**Demo (`examples/demo`)**

- Add `vite.config.ts` with `@vitejs/plugin-react`, `server.port: 3000`, `build.outDir: 'build'`, and `base: process.env.PUBLIC_URL ?? './'`.
- Move `public/index.html` to `index.html` with `<script type="module" src="/src/index.tsx">`. Replace `%PUBLIC_URL%` references.
- `src/index.tsx`: wrap `<App />` in `<StrictMode>`. Remove `serviceWorker.ts` and `react-app-env.d.ts`, and add `vite-env.d.ts`.
- `package.json`: scripts `start` → `vite`, `build` → `vite build`, `test` → `vitest --run`. Remove `react-scripts` and `eject`. Add `vite`, `@vitejs/plugin-react`, `vitest`, and `jsdom`.
- `.github/workflows/test.yml` and `release.yml`: remove CRA-only env vars (`SKIP_PREFLIGHT_CHECK`, `DISABLE_ESLINT_PLUGIN`) and keep `PUBLIC_URL`. Keep the `build` output path.

## Testing Strategy

Property-based testing does not fit this fix. The behavior is UI lifecycle and toolchain configuration, so example-based tests are used.

### Fix Checking

- Exploration test in `packages/react-multi-crop/test` (must fail on unfixed code): render `<ReactMultiCrop>` inside `<React.StrictMode>` in jsdom with `FabricImage.fromURL` mocked. Assert one Fabric wrapper around the `<canvas>` and a background image on the live canvas.
- Unmount disposes the canvas (spy on `dispose`).
- A `fromURL` result that resolves after unmount does not set `backgroundImage` or call `setZoom`.
- A rejected `fromURL` logs an error and does not throw.

### Preservation Checking

- Single mount outside StrictMode: image loads, `record` crops render, `input.onChange` is called (written and passing before the fix).
- `readonly` locks crops; prop updates (`zoomLevel`, `width`, `height`) still apply.
- Delete key and double click still change the crop set.

### Unit and Integration Tests

- Demo `App.test.tsx` runs under Vitest and renders `<App />` inside `StrictMode`.
- Existing Cypress spec runs against Vite on port 3000, with an added check that the image is still present after a click.
- `yarn lerna run build --scope @berviantoleo/react-multi-crop-demo` produces `examples/demo/build/index.html`.
- Manual check with the reporter's setup (fresh Vite template, npm, built package).
