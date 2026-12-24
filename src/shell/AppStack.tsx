import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { Platform } from 'react-native';
import JSStack from 'expo-router/js-stack';
import { Stack as NativeStack } from 'expo-router/stack';

/**
 * The app's stacks (root, every tab, create). On iOS and Android this is the native stack, which
 * animates every push and every pop itself. On web the native stack has no transitions at all:
 * pages appeared and vanished (owner, 14 Dec 2026: "smooth transition everywhere … going to a page
 * and coming back"). So on web it is the JavaScript stack, which animates both ways: the back
 * button, the browser's Back, and any router.back() or replace. Write the options once with
 * `stackOptions`; it turns them into whichever navigator's options are running.
 */
export const Stack = (Platform.OS === 'web' ? JSStack : NativeStack) as unknown as ComponentType<{
  screenOptions?: object | ((props: { route: { name: string } }) => object);
  children?: ReactNode;
}> & { Screen: typeof NativeStack.Screen };

/** The options a screen takes, typed as the native stack's; on web they are the JS stack's. */
type ScreenOptions = Exclude<NonNullable<ComponentProps<typeof NativeStack.Screen>['options']>, (...args: never[]) => unknown>;

export interface ScreenMotion {
  /** How the screen comes in, and leaves the same way when you go back. */
  animation?: 'slide_from_right' | 'slide_from_bottom' | 'fade' | 'none';
  /** A full-screen flow that rises over everything, or a see-through layer over the page below. */
  presentation?: 'card' | 'fullScreenModal' | 'transparentModal';
  gestureEnabled?: boolean;
  background?: string;
}

const web = Platform.OS === 'web';

export function stackOptions({ animation = 'slide_from_right', presentation = 'card', gestureEnabled, background }: ScreenMotion): ScreenOptions {
  if (!web) {
    return {
      headerShown: false,
      animation,
      presentation,
      ...(gestureEnabled === undefined ? null : { gestureEnabled }),
      ...(background ? { contentStyle: { backgroundColor: background } } : null),
    };
  }
  const transparent = presentation === 'transparentModal';
  const options = {
    headerShown: false,
    animation,
    // The web stack has no full-screen modal: a card that rises from the bottom looks the same.
    presentation: transparent ? 'transparentModal' : 'card',
    // No edge swipe with a mouse; the back button and the browser's Back animate instead.
    gestureEnabled: false,
    // A card as large as the window gets only a minimum height from the web stack, so that the document
    // can scroll it; our screens scroll inside themselves, so they need the height itself.
    cardStyle: { height: '100%', backgroundColor: transparent ? 'transparent' : (background ?? 'transparent') },
    ...(transparent ? { cardOverlayEnabled: false } : null),
  };
  return options as unknown as ScreenOptions;
}
