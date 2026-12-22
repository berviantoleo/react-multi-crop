# Requirements Document

## Introduction

GitHub issue #91 asks for touchscreen and small device compatibility in the ReactMultiCrop component. Today several interactions rely on a mouse or keyboard: zooming uses the mouse wheel, panning uses Alt + drag, creating a crop uses double-click, and deleting a crop uses the Delete key. The canvas also has a fixed pixel width and height (default 800), which overflows narrow screens. This feature adds touch equivalents for these interactions and lets the canvas fit small viewports, without changing existing mouse and keyboard behavior.

## Glossary

- **ReactMultiCrop**: The React component in `packages/react-multi-crop` that renders an image with editable crop rectangles on a Fabric canvas.
- **Canvas**: The Fabric canvas owned by ReactMultiCrop.
- **Crop_Rectangle**: A rectangle object on the Canvas that represents one crop region.
- **Touch_Input**: Input from a touchscreen, delivered as touch or pointer events with pointer type `touch`.
- **Pinch_Gesture**: A two-finger Touch_Input gesture where the distance between the fingers changes.
- **Pan_Gesture**: A two-finger Touch_Input gesture where the midpoint between the fingers moves.
- **Double_Tap**: Two consecutive single-finger taps on the Canvas within 300 ms and within 20 CSS pixels of each other.
- **Zoom_Level**: The Canvas zoom factor, bounded between 0.01 and 20.
- **Responsive_Mode**: A mode, enabled through the `responsive` prop, in which the Canvas width follows the width of its parent container.
- **Touch_Target_Size**: The minimum size, in CSS pixels, of a Crop_Rectangle corner control.
- **Readonly_Mode**: The state in which the `readonly` prop is true.
- **Disable_Zoom**: The state in which the `disableZoom` prop is true.

## Requirements

### Requirement 1: Pinch to zoom

**User Story:** As a touchscreen user, I want to pinch the image to zoom, so that I can inspect and place crops without a mouse wheel.

#### Acceptance Criteria

1. WHEN a Pinch_Gesture occurs on the Canvas, THE ReactMultiCrop SHALL change the Zoom_Level in proportion to the change in distance between the two fingers.
2. WHEN a Pinch_Gesture changes the Zoom_Level, THE ReactMultiCrop SHALL keep the Canvas point under the gesture midpoint at the same screen position.
3. WHEN a Pinch_Gesture changes the Zoom_Level, THE ReactMultiCrop SHALL call the `zoomChanged` prop with the new Zoom_Level.
4. THE ReactMultiCrop SHALL keep the Zoom_Level between 0.01 and 20 during a Pinch_Gesture.
5. WHILE Disable_Zoom is active, THE ReactMultiCrop SHALL ignore Pinch_Gesture input.

### Requirement 2: Two-finger pan

**User Story:** As a touchscreen user, I want to pan the image with two fingers, so that I can reach zoomed-in areas without the Alt key.

#### Acceptance Criteria

1. WHEN a Pan_Gesture occurs on the Canvas, THE ReactMultiCrop SHALL move the Canvas viewport by the same distance as the gesture midpoint.
2. WHEN a Pan_Gesture ends, THE ReactMultiCrop SHALL recalculate object interaction coordinates so that Crop_Rectangle selection still matches the displayed position.
3. WHILE a Pan_Gesture or Pinch_Gesture is in progress, THE ReactMultiCrop SHALL NOT move, resize, or create any Crop_Rectangle.

### Requirement 3: Touch editing of Crop_Rectangles

**User Story:** As a touchscreen user, I want to create, move, and resize crops with my finger, so that I can edit crops on a phone or tablet.

#### Acceptance Criteria

1. WHEN a Double_Tap occurs on empty Canvas area outside Readonly_Mode, THE ReactMultiCrop SHALL create a Crop_Rectangle at the tap position, with the same size and behavior as a mouse double-click.
2. WHEN a Double_Tap occurs on a Crop_Rectangle outside Readonly_Mode, THE ReactMultiCrop SHALL duplicate that Crop_Rectangle, with the same offset and behavior as a mouse double-click.
3. WHEN a single-finger drag starts on a Crop_Rectangle outside Readonly_Mode, THE ReactMultiCrop SHALL move or resize that Crop_Rectangle according to the touched control.
4. WHEN a Crop_Rectangle is created, moved, or resized by Touch_Input, THE ReactMultiCrop SHALL call `input.onChange` with the updated crop data.
5. WHILE Readonly_Mode is active, THE ReactMultiCrop SHALL NOT create, move, resize, or delete a Crop_Rectangle from Touch_Input.
6. WHEN a Crop_Rectangle is selected by Touch_Input, THE ReactMultiCrop SHALL call `onSelect` with the data of that Crop_Rectangle.
7. WHEN the Canvas is tapped on empty area, THE ReactMultiCrop SHALL clear the selection and call `onSelect` with null.

### Requirement 4: Touch deletion

**User Story:** As a touchscreen user without a keyboard, I want a way to delete selected crops, so that I can remove mistakes.

#### Acceptance Criteria

1. THE ReactMultiCrop SHALL expose a way to delete the selected Crop_Rectangles that does not need a keyboard.
2. WHEN that deletion is triggered outside Readonly_Mode, THE ReactMultiCrop SHALL remove the selected Crop_Rectangles and call `input.onChange` with the remaining crop data.
3. WHILE Readonly_Mode is active, THE ReactMultiCrop SHALL NOT delete any Crop_Rectangle through that deletion.
4. WHEN the Delete key is pressed outside Readonly_Mode, THE ReactMultiCrop SHALL continue to delete the selected Crop_Rectangles.

### Requirement 5: Touch-sized controls

**User Story:** As a touchscreen user, I want corner controls large enough to touch, so that I can resize crops accurately.

#### Acceptance Criteria

1. WHEN a Crop_Rectangle is interacted with by Touch_Input, THE ReactMultiCrop SHALL render its corner controls with a hit area of at least Touch_Target_Size 24 CSS pixels.
2. THE ReactMultiCrop SHALL keep the existing default `cornerSize` of 13 for mouse input.
3. WHERE the `cornerSize` prop is set, THE ReactMultiCrop SHALL use the larger of `cornerSize` and the Touch_Target_Size hit area for Touch_Input.

### Requirement 6: Responsive canvas size

**User Story:** As a user on a small device, I want the canvas to fit my screen, so that I do not scroll horizontally to see the image.

#### Acceptance Criteria

1. WHERE Responsive_Mode is enabled, THE ReactMultiCrop SHALL set the Canvas width to the width of its parent container, not exceeding the `width` prop.
2. WHERE Responsive_Mode is enabled, WHEN the parent container width changes, THE ReactMultiCrop SHALL update the Canvas width and height while keeping the image aspect ratio.
3. WHERE Responsive_Mode is enabled, WHEN the Canvas is resized, THE ReactMultiCrop SHALL keep the existing Crop_Rectangles at the same relative positions on the image.
4. WHERE Responsive_Mode is enabled, WHEN the Canvas is resized, THE ReactMultiCrop SHALL keep the `input.onChange` crop values unchanged.
5. WHERE Responsive_Mode is not enabled, THE ReactMultiCrop SHALL use the `width` and `height` props as it does today.
6. THE ReactMultiCrop SHALL default the `responsive` prop to false.

### Requirement 7: Page gesture handling

**User Story:** As a touchscreen user, I want gestures on the canvas not to scroll or zoom the page, so that editing is predictable.

#### Acceptance Criteria

1. WHILE a Touch_Input gesture is handled by the Canvas, THE ReactMultiCrop SHALL prevent the browser from scrolling or zooming the page for that gesture.
2. WHILE no Touch_Input gesture is in progress on the Canvas, THE ReactMultiCrop SHALL allow normal page scrolling from touches outside the Canvas.

### Requirement 8: Backward compatibility and documentation

**User Story:** As an existing library user, I want current mouse and keyboard behavior unchanged, so that upgrading does not break my application.

#### Acceptance Criteria

1. THE ReactMultiCrop SHALL keep mouse wheel zoom, Alt + drag pan, double-click creation, and Delete key deletion unchanged.
2. THE ReactMultiCrop SHALL keep the existing public props and their default values, except for newly added optional props.
3. THE ReactMultiCrop documentation SHALL describe the touch gestures and any new props.
4. THE ReactMultiCrop demo example SHALL demonstrate Touch_Input usage and Responsive_Mode.
