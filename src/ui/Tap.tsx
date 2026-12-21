import { useState } from 'react';
import { Pressable, StyleSheet, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useColors } from '@/theme/theme';
import { motionMark } from './webMotion';

export interface TapProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** How the pressed state shows: dim the content, or fill the row with the pressed colour. */
  feedback?: 'opacity' | 'fill' | 'none';
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Every interactive element has a visible pressed state (spec §2.5), and it eases rather than snaps
 * (owner, 14 Dec 2026): the dim fades in fast as a finger lands (70 ms) and back out more slowly
 * (220 ms), on every platform. A row's fill eases on web through CSS (webMotion). The dim multiplies
 * any opacity the caller set, so a faded, disabled-looking control stays faded.
 */
export function Tap({ style, feedback = 'opacity', onPressIn, onPressOut, ...rest }: TapProps) {
  const colors = useColors();
  const down = useSharedValue(0);
  const [filled, setFilled] = useState(false);
  const base = feedback === 'opacity' ? (StyleSheet.flatten(style)?.opacity ?? 1) : 1;
  const dim = useAnimatedStyle(() => ({ opacity: Number(base) * (1 - 0.4 * down.get()) }));

  const pressIn = (event: GestureResponderEvent) => {
    if (feedback === 'opacity') down.set(withTiming(1, { duration: 70 }));
    else if (feedback === 'fill') setFilled(true);
    onPressIn?.(event);
  };
  const pressOut = (event: GestureResponderEvent) => {
    if (feedback === 'opacity') down.set(withTiming(0, { duration: 220 }));
    else if (feedback === 'fill') setFilled(false);
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      {...(feedback === 'fill' ? motionMark('fill') : null)}
      {...rest}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[
        style,
        feedback === 'opacity' ? dim : null,
        // `elevated` is the pressed colour: it shows on the page and on white rows and cards alike.
        filled ? { backgroundColor: colors.elevated } : null,
      ]}
    />
  );
}
