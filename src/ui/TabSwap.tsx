import { useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const DURATION = 240;
const SHIFT = 24;

/** Which way you moved through tabs: +1 towards a later tab, -1 back towards an earlier one, 0 not yet. */
function useDirection<T extends string>(value: T, order: readonly T[]) {
  const [state, setState] = useState({ value, direction: 0 });
  if (state.value !== value) setState({ value, direction: order.indexOf(value) >= order.indexOf(state.value) ? 1 : -1 });
  return state.direction;
}

/**
 * In-page tab content that slides and fades in when the tab changes, from the side you moved
 * towards: a later tab comes in from the right, going back to an earlier one comes in from the left,
 * so both directions animate (owner, 14 Dec 2026). The content remounts per tab; the first one shows
 * without motion, and reduce motion turns it into a plain switch.
 */
export function TabSwap<T extends string>({ value, order, children, style }: { value: T; order: readonly T[]; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const direction = useDirection(value, order);
  const entering = reduced || direction === 0 ? undefined : (direction > 0 ? FadeInRight : FadeInLeft).duration(DURATION);
  return (
    <Animated.View key={value} entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * The same entrance for a pane that stays mounted while hidden (so it keeps its scroll): spread
 * the style on the pane, and it slides and fades in each time `active` turns on.
 */
export function useShowMotion<T extends string>(pane: T, current: T, order: readonly T[]) {
  const reduced = useReducedMotion();
  const direction = useDirection(current, order);
  const active = pane === current;
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!active || reduced || direction === 0) return;
    x.set(direction * SHIFT);
    opacity.set(0);
    x.set(withTiming(0, { duration: DURATION, easing: Easing.out(Easing.cubic) }));
    opacity.set(withTiming(1, { duration: DURATION }));
  }, [active, direction, reduced, x, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }] }));
}

/** A list cell, or any block that appears with new data, fading in instead of popping in. */
export function FadeInView({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(220)} style={style}>
      {children}
    </Animated.View>
  );
}
