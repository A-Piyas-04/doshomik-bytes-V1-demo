import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/**
 * Content that opens and closes smoothly (owner, 14 Dec 2026): its height grows from 0 to the
 * content's own height while it fades in, and shrinks back while it fades out, so whatever sits
 * below glides instead of jumping. Closing animates as fully as opening; the content stays mounted
 * until it has shrunk away. Reduce motion makes it a plain show and hide.
 */
export function Reveal({ open, children, style }: { open: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const height = useSharedValue(0);
  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    const to = open ? 1 : 0;
    progress.set(
      withTiming(to, reduced ? { duration: 0 } : { duration: open ? 260 : 200, easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic) }, (finished) => {
        if (finished && !open) runOnJS(setMounted)(false);
      }),
    );
  }, [open, reduced, progress]);

  const outer = useAnimatedStyle(() => ({ height: height.get() * progress.get(), opacity: progress.get() }));

  if (!mounted) return null;
  return (
    <Animated.View style={[styles.clip, outer, style]}>
      <View style={styles.content} onLayout={(event) => height.set(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  // Measured at its natural height, whatever the clip's current height.
  content: { position: 'absolute', top: 0, left: 0, right: 0 },
});

/**
 * A block whose height glides to its content's new height whenever that changes: a description
 * opening from three lines to all of them and closing again, a list growing by a row. Wrap the
 * content; nothing else changes.
 */
export function SmoothHeight({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const height = useSharedValue(-1);
  const outer = useAnimatedStyle(() => (height.get() < 0 ? {} : { height: height.get() }));
  return (
    <Animated.View style={[styles.clip, outer, style]}>
      <View
        style={styles.content}
        onLayout={(event) => {
          const next = event.nativeEvent.layout.height;
          height.set(height.get() < 0 || reduced ? next : withTiming(next, { duration: 240, easing: Easing.out(Easing.cubic) }));
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}
