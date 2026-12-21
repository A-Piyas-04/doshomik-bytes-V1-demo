import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

/**
 * Feedback for an icon action: the glyph dips while pressed, and turning on (liked, saved) gives it
 * one short bounce. Turning off is quiet. Spread `press` on the Tap and put `style` on an
 * Animated.View around the glyph. Reduced motion keeps everything still.
 */
export function usePop(on?: boolean) {
  const reduced = useReducedMotion();
  const press = useSharedValue(1);
  const bounce = useSharedValue(1);
  const wasOn = useRef(on);
  useEffect(() => {
    if (on && !wasOn.current && !reduced) bounce.set(withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 320 })));
    wasOn.current = on;
  }, [on, bounce, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: press.get() * bounce.get() }] }));
  return {
    style,
    press: {
      onPressIn: () => {
        if (!reduced) press.set(withTiming(0.86, { duration: 90 }));
      },
      onPressOut: () => press.set(withSpring(1, { damping: 12, stiffness: 300 })),
    },
  };
}
