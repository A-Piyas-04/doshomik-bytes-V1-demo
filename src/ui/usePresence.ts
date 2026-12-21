import { useEffect, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useWindowDimensions } from 'react-native';
import { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const IN = { duration: 240, easing: Easing.out(Easing.cubic) };
const OUT = { duration: 200, easing: Easing.in(Easing.cubic) };

/**
 * Keeps an overlay (sheet, dialog, menu) mounted while it animates away, so closing is as smooth as
 * opening (owner, 14 Dec 2026: "you animate going in but forget the way back"). `progress` runs 0 → 1
 * when `visible` turns on and back to 0 when it turns off; `mounted` drops only once it is back at
 * 0. Reduce motion makes both instant.
 */
export function usePresence(visible: boolean) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  // Mount in the same render that turns it on, so the first frame is already the start of the entrance.
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      progress.set(reduced ? 1 : withTiming(1, IN));
      return;
    }
    progress.set(
      withTiming(0, reduced ? { duration: 0 } : OUT, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      }),
    );
  }, [visible, reduced, progress]);

  return { mounted, progress };
}

/**
 * The scrim and the sheet for a bottom sheet on `usePresence`: the scrim fades, the sheet slides up
 * by its own height and back down. Give the sheet `onLayout` so the slide is exactly its height.
 */
export function useSheetMotion(visible: boolean) {
  const { height: screen } = useWindowDimensions();
  const presence = usePresence(visible);
  const height = useSharedValue(screen);
  const { progress } = presence;
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * height.get() }] }));
  const onLayout = (event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height + 24);
  return { mounted: presence.mounted, scrim, sheet, onLayout };
}

/** A centred dialog on `usePresence`: the scrim fades, the card fades and grows from 94%. */
export function useDialogMotion(visible: boolean) {
  const presence = usePresence(visible);
  const { progress } = presence;
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const card = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ scale: 0.94 + 0.06 * progress.get() }] }));
  return { mounted: presence.mounted, scrim, card };
}
