import { ICropStyle, IReactMultiCropProps } from './interfaces';

/** Library_Default_Style. Same values as the component defaultProps. */
export const DEFAULT_CROP_STYLE: Readonly<ICropStyle> = {
  borderColor: 'black',
  cornerColor: 'black',
  cornerSize: 13,
  cropBackgroundColor: 'yellow',
  cropBackgroundOpacity: 0.5,
  transparentCorners: true,
};

export const STYLE_KEYS = [
  'borderColor',
  'cornerColor',
  'cornerSize',
  'cropBackgroundColor',
  'cropBackgroundOpacity',
  'transparentCorners',
] as const satisfies ReadonlyArray<keyof ICropStyle>;

/**
 * Resolves each property independently: clip ?? component ?? library default.
 * A key is omitted from the result when every source is unset.
 * Does not mutate its inputs and returns a new object on every call.
 */
export function resolveCropStyle(
  clip?: ICropStyle,
  component?: ICropStyle,
  defaults: ICropStyle = DEFAULT_CROP_STYLE,
): ICropStyle {
  const result: Record<string, unknown> = {};
  for (const key of STYLE_KEYS) {
    const value = clip?.[key] ?? component?.[key] ?? defaults?.[key];
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as ICropStyle;
}

/** Picks the defined Style_Property keys out of the component props. */
export function componentStyleFromProps(props: IReactMultiCropProps): ICropStyle {
  const result: Record<string, unknown> = {};
  for (const key of STYLE_KEYS) {
    const value = props[key];
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as ICropStyle;
}
