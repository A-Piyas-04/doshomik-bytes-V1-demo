import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** Web: the browser handles the keyboard. */
export function KeyboardRoot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function KeyboardView({ children, style, pointerEvents }: { children: ReactNode; style?: StyleProp<ViewStyle>; offset?: number; pointerEvents?: 'box-none' }) {
  return (
    <View pointerEvents={pointerEvents} style={[{ flex: 1 }, style]}>
      {children}
    </View>
  );
}
