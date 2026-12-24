import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { Easing, makeMutable, useSharedValue, withTiming } from 'react-native-reanimated';

/**
 * The bottom bar steps aside while you read down a page and comes back when you scroll up. The bar
 * floats over those pages (`FLOATING` in BrandTabBar) and only slides, so the page under it is never
 * resized: hiding it can't move the text or feed back into the scroll position.
 */

/** 0 the bar is in place, 1 it is below the screen's edge. */
export const tabBarHidden = makeMutable(0);
const target = makeMutable(0);

/** How far a finger travels one way before the bar reacts, so a resting thumb never makes it flicker. */
const HIDE_AFTER = 20;
const SHOW_AFTER = 12;
/** Near the top the bar is always there. */
const TOP = 32;
/** A page with less than this to scroll keeps its bar. */
const MIN_SCROLL = 120;

export function setTabBarHidden(hidden: boolean) {
  'worklet';
  const to = hidden ? 1 : 0;
  if (target.get() === to) return;
  target.set(to);
  tabBarHidden.set(withTiming(to, { duration: 220, easing: Easing.out(Easing.cubic) }));
}

/**
 * A worklet to call from a page's scroll handler with the offset and the furthest it can go. With
 * a screen reader on, the bar stays, since nothing announces that it left.
 */
export function useTabBarOnScroll() {
  const last = useSharedValue(0);
  const travel = useSharedValue(0);
  const pinned = useSharedValue(false);

  useEffect(() => {
    setTabBarHidden(false);
    // The web can't tell: react-native-web always answers true.
    if (Platform.OS === 'web') return;
    const pin = (on: boolean) => {
      pinned.set(on);
      if (on) setTabBarHidden(false);
    };
    void AccessibilityInfo.isScreenReaderEnabled().then(pin);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', pin);
    return () => sub.remove();
  }, [pinned]);

  return (offset: number, max: number) => {
    'worklet';
    // Held inside the page, so an overscroll bounce at either end isn't read as a change of direction.
    const y = Math.max(0, Math.min(offset, max));
    const step = y - last.get();
    last.set(y);
    if (pinned.get()) return;
    if (y <= TOP || max < MIN_SCROLL) {
      travel.set(0);
      setTabBarHidden(false);
      return;
    }
    if (step === 0) return;
    const moved = step > 0 === travel.get() > 0 ? travel.get() + step : step;
    travel.set(moved);
    if (moved > HIDE_AFTER) setTabBarHidden(true);
    else if (moved < -SHOW_AFTER) setTabBarHidden(false);
  };
}
