import { Platform, type TextStyle } from 'react-native';

/**
 * Web only: hide the browser's focus ring on our inputs (they draw their own focus state). The
 * style has to be "none" too: Chrome's default ring is `outline-style: auto`, which ignores a zero
 * width. React Native's types know only solid, dotted and dashed, hence the cast.
 */
export const noOutline: TextStyle = Platform.OS === 'web' ? ({ outlineWidth: 0, outlineStyle: 'none' } as unknown as TextStyle) : {};
