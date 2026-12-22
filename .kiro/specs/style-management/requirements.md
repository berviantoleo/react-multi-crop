# Requirements Document

## Introduction

This feature implements GitHub issue #2462 "Style Management" for `@berviantoleo/react-multi-crop`. The issue asks that crop shapes have a default style, inherit style values from the shape class, and not require the consumer to override every style variable.

Today the Component resolves styles in several places with inconsistent rules:

- `initialObjects` copies per-clip style values into one shared attribute object, so a value set on one clip leaks into every later clip that omits it.
- Per-clip values are applied only when truthy, so `0`, `false`, and an empty string cannot be set.
- `componentDidUpdate` and `updateCropAttributes` overwrite unset values with `''`, `0`, `false`, or `1`. This clears the default style instead of inheriting it.
- Defaults are defined only as `defaultProps` on the deprecated top-level style props.

This spec defines one style resolution order and applies it to initial render, newly added shapes, and updates.

Assumptions (flag any that are wrong):

- The deprecated top-level style props (`borderColor`, `cornerColor`, `cornerSize`, `cropBackgroundColor`, `cropBackgroundOpacity`, `transparentCorners`) remain supported and act as the component-level default.
- "Inherit from shape class" means a style value that is not supplied falls back to the next level and finally to the Fabric.js `Rect` class default. It is never forced to an empty value.
- The public `ICropStyle` shape does not change. No new style keys are added.

## Glossary

- **Component**: The `ReactMultiCrop` React component exported by the library.
- **Crop_Shape**: A Fabric.js `Rect` object on the canvas that represents one crop area.
- **Clip_Style**: The optional `style` object (`ICropStyle`) on a clipping in `record.clippings`.
- **Component_Style**: The style values given through the top-level style props of the Component.
- **Library_Default_Style**: The default values defined in the Component's `defaultProps` for the top-level style props.
- **Shape_Class_Default**: The default value of a style property defined by the Fabric.js `Rect` class.
- **Style_Property**: One of `borderColor`, `cornerColor`, `cornerSize`, `cropBackgroundColor`, `cropBackgroundOpacity`, `transparentCorners`.
- **Style_Resolver**: The logic in the Component that computes the effective value of each Style_Property for one Crop_Shape.
- **Effective_Style**: The set of Style_Property values the Style_Resolver produces for one Crop_Shape.
- **Unset_Value**: A Style_Property value that is `undefined`. The values `0`, `false`, and `''` are not Unset_Values.

## Requirements

### Requirement 1: Style resolution order

**User Story:** As a library consumer, I want each Style_Property resolved from a fixed order of sources, so that I only specify the values I want to change.

#### Acceptance Criteria

1. THE Style_Resolver SHALL resolve each Style_Property of a Crop_Shape independently of the other Style_Properties.
2. WHEN a Clip_Style defines a Style_Property that is not an Unset_Value, THE Style_Resolver SHALL use that value in the Effective_Style.
3. WHEN a Clip_Style has an Unset_Value for a Style_Property and Component_Style defines that Style_Property, THE Style_Resolver SHALL use the Component_Style value.
4. WHEN neither the Clip_Style nor the Component_Style defines a Style_Property, THE Style_Resolver SHALL use the Library_Default_Style value.
5. WHEN neither the Clip_Style, the Component_Style, nor the Library_Default_Style defines a Style_Property, THE Style_Resolver SHALL leave that property unset on the Crop_Shape so that the Shape_Class_Default applies.

### Requirement 2: Falsy values are honored

**User Story:** As a library consumer, I want values such as `0` and `false` to be applied, so that I can turn off a style instead of being forced back to a default.

#### Acceptance Criteria

1. WHEN a Clip_Style sets `cornerSize` to `0`, THE Style_Resolver SHALL use `0` for that Crop_Shape.
2. WHEN a Clip_Style sets `cropBackgroundOpacity` to `0`, THE Style_Resolver SHALL use `0` for that Crop_Shape.
3. WHEN a Clip_Style sets `transparentCorners` to `false`, THE Style_Resolver SHALL use `false` for that Crop_Shape.
4. WHEN a Clip_Style sets `borderColor` to an empty string, THE Style_Resolver SHALL use the empty string for that Crop_Shape.

### Requirement 3: Isolation between clips

**User Story:** As a library consumer, I want one clip's style to stay on that clip, so that styling one crop does not change the others.

#### Acceptance Criteria

1. WHEN the Component renders several clippings with different Clip_Styles, THE Component SHALL compute the Effective_Style of each Crop_Shape without using any value from another clip's Clip_Style.
2. WHEN a clipping has no Clip_Style, THE Component SHALL give the Crop_Shape the Component_Style, falling back as defined in Requirement 1, regardless of the Clip_Style of earlier clippings.

### Requirement 4: Consistent resolution on every code path

**User Story:** As a library consumer, I want shapes to look the same whichever way they are created or updated, so that styles behave predictably.

#### Acceptance Criteria

1. WHEN the Component renders the initial `record.clippings`, THE Component SHALL apply the Effective_Style to each Crop_Shape.
2. WHEN a user adds a Crop_Shape through the Component, THE Component SHALL apply the Effective_Style computed with no Clip_Style.
3. WHEN a Component_Style prop changes, THE Component SHALL recompute the Effective_Style of each Crop_Shape and apply it.
4. WHEN a Clip_Style of an existing clipping changes, THE Component SHALL recompute the Effective_Style of the matching Crop_Shape and apply it.
5. IF a Clip_Style of an existing clipping changes a Style_Property to an Unset_Value, THEN THE Component SHALL apply the next fallback value defined in Requirement 1 to that Crop_Shape instead of an empty string, `0`, `false`, or `1`.

### Requirement 5: Default style applies without configuration

**User Story:** As a library consumer, I want crop shapes to look correct when I pass no style at all, so that I do not need to define any style variable.

#### Acceptance Criteria

1. WHEN the Component renders with no Component_Style and no Clip_Style, THE Component SHALL render each Crop_Shape with the Library_Default_Style values.
2. WHEN a Component_Style prop is changed back to an Unset_Value, THE Component SHALL apply the Library_Default_Style value for that Style_Property.

### Requirement 6: Backward compatibility

**User Story:** As an existing user, I want my current style props and records to keep working, so that upgrading does not change my UI unexpectedly.

#### Acceptance Criteria

1. THE Component SHALL continue to accept the top-level style props `borderColor`, `cornerColor`, `cornerSize`, `cropBackgroundColor`, `cropBackgroundOpacity`, and `transparentCorners`.
2. THE Component SHALL keep the `ICropStyle` type unchanged.
3. WHEN a consumer supplies a Clip_Style that sets every Style_Property, THE Component SHALL render the Crop_Shape with those values.
4. WHEN a consumer supplies only top-level style props and no Clip_Style, THE Component SHALL render each Crop_Shape with those prop values.

### Requirement 7: Documentation and tests

**User Story:** As a maintainer, I want the style rules documented and covered by tests, so that the behavior stays stable.

#### Acceptance Criteria

1. THE documentation SHALL describe the style resolution order of Requirement 1 and the Library_Default_Style values.
2. THE Component test suite SHALL include tests for each acceptance criterion in Requirements 1 to 5.
