import { useCallback, useState } from 'react';
import { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const SHIFT = 28;
const OUT_MS = 140;
const IN_MS = 240;

/**
 * Tabs whose content slides (owner, 13 Dec 2026: "make them slide … in every transition"). On a
 * change the underline moves at once (`selected`); the current content slides out towards where it
 * came from and fades, then the new one (`tab`) slides in from the side you travelled to. With
 * `enabled` off, or with reduce motion on, it is a plain switch. Spread `style` on the content.
 */
export function useTabSwap<T extends string>(initial: T, order: readonly T[], enabled: boolean) {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<T>(initial);
  const [selected, setSelected] = useState<T>(initial);
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);

  const enter = useCallback(
    (next: T, direction: number) => {
      setTab(next);
      x.set(direction * SHIFT);
      x.set(withTiming(0, { duration: IN_MS, easing: Easing.out(Easing.cubic) }));
      opacity.set(withTiming(1, { duration: IN_MS }));
    },
    [x, opacity],
  );

  const change = useCallback(
    (next: T) => {
      if (next === selected) return;
      setSelected(next);
      if (!enabled || reduced) {
        setTab(next);
        return;
      }
      const direction = order.indexOf(next) > order.indexOf(selected) ? 1 : -1;
      opacity.set(withTiming(0, { duration: OUT_MS }));
      x.set(
        withTiming(-direction * SHIFT, { duration: OUT_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
          if (finished) runOnJS(enter)(next, direction);
        }),
      );
    },
    [selected, enabled, reduced, order, x, opacity, enter],
  );

  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }] }));

  return { tab, selected, change, style };
}
