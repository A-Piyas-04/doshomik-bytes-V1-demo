import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useColors } from '@/theme/theme';

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/**
 * A progress bar: teal on the pale grey track by default, 6 dp with rounded ends. It fills to its new
 * value whenever the value changes. `from` starts it somewhere else on mount (an XP gain fills from
 * where you were); `delay` holds the fill until the thing around it has arrived. With reduced
 * motion it jumps.
 */
export function ProgressBar({
  value,
  from,
  delay = 0,
  color,
  track,
  height = 6,
  style,
}: {
  value: number;
  from?: number;
  delay?: number;
  color?: string;
  /** The empty part; the pale grey track by default (set it on dark blocks). */
  track?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const width = useSharedValue(clamp(reduced ? value : (from ?? value)));
  useEffect(() => {
    const next = clamp(value);
    if (reduced) width.set(next);
    else width.set(withDelay(delay, withTiming(next, { duration: from === undefined ? 200 : 600, easing: Easing.out(Easing.cubic) })));
  }, [value, reduced, width, delay, from]);
  const fill = useAnimatedStyle(() => ({ width: `${width.get() * 100}%` }));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: track ?? colors.elevated }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.fill, { borderRadius: height / 2, backgroundColor: color ?? colors.accent }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // No width of its own: it stretches in a column; in a row, give it flex.
  track: { overflow: 'hidden' },
  fill: { height: '100%' },
});
