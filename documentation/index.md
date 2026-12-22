[![lerna](https://img.shields.io/badge/maintained%20with-lerna-cc00ff.svg)](https://lerna.js.org/) [![semantic-release](https://img.shields.io/badge/%20%20%F0%9F%93%A6%F0%9F%9A%80-semantic--release-e10079.svg)](https://github.com/semantic-release/semantic-release) ![Release](https://github.com/berviantoleo/react-multi-crop/workflows/Release/badge.svg)

# React Multi Crop (ReactMultiCrop)

Easy and extensible react component to crop as multiple image.

## Announcement

Version `0.22` and newer will be hosted at [npmjs](https://www.npmjs.com/package/@berviantoleo/react-multi-crop) only.

::: tip
Explore components <a href="components/" target="_blank">here</a>
:::

## Table of Content

[[toc]]

## Build Status

| Github Action | Codecov | Netlify Status |
|:-------------:|:-------:|:--------------:|
| ![Release](https://github.com/berviantoleo/react-multi-crop/workflows/Release/badge.svg) | [![codecov](https://codecov.io/gh/berviantoleo/react-multi-crop/branch/master/graph/badge.svg?token=sGqoJBg260)](https://codecov.io/gh/berviantoleo/react-multi-crop) | [![Netlify Status](https://api.netlify.com/api/v1/badges/924d5d95-c3d2-4437-9f6e-2dd2069d9371/deploy-status)](https://app.netlify.com/sites/react-multi-crop/deploys) |

## How to Use
### Sample (Recommended) - Codesandbox.io

* [Codesandbox.io - Typescript](https://codesandbox.io/s/react-crop-typescript-5jmo0)
* [Demo](https://react-multi-crop.netlify.app/)

## Feature

1. Keyboard event, `delete` will delete your current pointing (active) of box-crop.
2. Mouse event, `double click` into box-crop will duplicate your box-crop.
3. Also there are some action in button that can be used, add shape (box-crop), delete selected object (box-crop), select all (box-crop), and discard current active selection (box-crop).

## Touch and Small Device Support

ReactMultiCrop works on touchscreens and small screens. Mouse and keyboard behavior is unchanged.

### Touch gestures

| Gesture | Action |
|:--------|:-------|
| Pinch (two fingers) | Zoom in and out around the point between your fingers. The zoom stays between `0.01` and `20`, and `zoomChanged` is called with the new value. Ignored when `disableZoom` is `true`. |
| Two-finger drag | Pan the image. No crop is moved, resized, or created while a pinch or pan is in progress. |
| Double tap on empty area | Create a new box-crop at the tap position, like a mouse `double click`. |
| Double tap on a box-crop | Duplicate that box-crop, like a mouse `double click`. |
| Tap on a box-crop | Select it, and `onSelect` is called with its data. |
| Tap on empty area | Clear the selection, and `onSelect` is called with `null`. |
| One-finger drag on a box-crop | Move or resize it, depending on the touched control. |

A double tap is two taps within 300 ms and within 20 CSS pixels of each other. When `readonly` is `true`, touch input cannot create, move, resize, or delete box-crops. Pinch and pan still work.

Corner controls have a touch hit area of at least 24 CSS pixels. If `cornerSize` is larger than 24, `cornerSize` is used. The mouse corner size is unchanged (default `13`).

The canvas handles its own touch gestures, so the page does not scroll or zoom while you touch the canvas. Touches outside the canvas scroll the page as usual.

### New props

| Prop | Type | Default | Description |
|:-----|:-----|:--------|:------------|
| `responsive` | `boolean` | `false` | Fit the canvas width to its parent container, never above the `width` prop. The height follows the image aspect ratio. Box-crops keep their relative position, and the `input.onChange` values do not change when the canvas is resized. When `false`, the `width` and `height` props are used as before. |
| `showDeleteButton` | `boolean` | `false` | Show a `Delete selected` button that removes the selected box-crops, for devices without a keyboard. It is not shown when `readonly` is `true`. The `delete` key still works. |

### Example

```tsx
<ReactMultiCrop
  // ...
  responsive
  showDeleteButton
/>
```

## Style Management

Each crop shape (box-crop) has six style properties: `borderColor`, `cornerColor`, `cornerSize`, `cropBackgroundColor`, `cropBackgroundOpacity`, and `transparentCorners`. You only need to set the values you want to change.

### Resolution order

Each property is resolved on its own, using the first source that defines it (highest priority first):

1. **Clip style**: the `style` object (`ICropStyle`) of a clipping in `record.clippings`.
2. **Component style props**: the top-level props `borderColor`, `cornerColor`, `cornerSize`, `cropBackgroundColor`, `cropBackgroundOpacity`, and `transparentCorners`.
3. **Library defaults**: the values in the table below.
4. **Fabric `Rect` class defaults**: if no source defines a property, the property is left unset and Fabric.js applies its own default for `Rect`.

A property that is `undefined` in one source falls back to the next source. A style set on one clipping applies to that clipping only. It never affects other clippings.

### Falsy values are honored

Only `undefined` means "not set". The values `0`, `false`, and `''` (empty string) are applied as given. For example, `cornerSize: 0`, `cropBackgroundOpacity: 0`, and `transparentCorners: false` in a clip style take effect, and are not replaced by a default.

### Default values

| Property | Default |
|:---------|:--------|
| `borderColor` | `'black'` |
| `cornerColor` | `'black'` |
| `cornerSize` | `13` |
| `cropBackgroundColor` | `'yellow'` |
| `cropBackgroundOpacity` | `0.5` |
| `transparentCorners` | `true` |

These apply when you pass no style at all. If you reset a style prop to `undefined`, its library default is applied again.

### Example

```tsx
<ReactMultiCrop
  // Component style: applies to every clipping that does not set its own value
  borderColor="red"
  record={{
    // ...
    clippings: [
      { /* ... */ style: { cornerSize: 0, transparentCorners: false } }, // borderColor is red
      { /* ... */ },                                                     // all component/library values
    ],
  }}
/>
```

## LICENSE

MIT
```md
MIT License

Copyright (c) 2020-2021 Bervianto Leo Pratama

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Contact Person

Email: bervianto.leo@gmail.com
