import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/theme';
import { motion, radius } from '@/theme/tokens';
import { AppText } from './AppText';
import { Tap } from './Tap';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** What a screen reader says, when the visible label is an abbreviation ("RD"). */
  a11yLabel?: string;
}

const HEIGHT = 36;
const PAD = 2;
/** The thumb's ledge: smaller than a sheet's 3 dp, to suit a 32 dp control. */
const THUMB_LEDGE = 2;

/**
 * A segmented control for a setting with two or three values (language, theme): equal segments on
 * a track, and a raised thumb that slides to the chosen one. The thumb stands on a 2 dp ledge in
 * the `edge` grey, the app's one depth cue at the size of a control, never a shadow. The same shape
 * as the language switch in Home's header. For filters over a list, use chips; for sections of a
 * screen, `SegmentedTabs`.
 */
export function Segmented<T extends string>({ options, value, onChange, label, style }: { options: SegmentOption<T>[]; value: T; onChange: (value: T) => void; label: string; style?: StyleProp<ViewStyle> }) {
  const { scheme, colors } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const x = useSharedValue(0);
  useEffect(() => {
    const to = index * segment;
    x.set(reduced || segment === 0 ? to : withTiming(to, { duration: motion.state, easing: Easing.out(Easing.cubic) }));
  }, [index, segment, reduced, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  // The thumb is the lighter of the two in either theme, so it reads as raised.
  const track = scheme === 'dark' ? colors.bg : colors.elevated;
  const raised = scheme === 'dark' ? colors.elevated : colors.surface;

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: track }, style]}
    >
      {segment > 0 ? <Animated.View style={[styles.thumb, { width: segment, backgroundColor: raised, borderBottomColor: colors.edge }, thumb]} /> : null}
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Tap
            key={option.value}
            feedback="none"
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={option.a11yLabel ?? option.label}
            onPress={() => onChange(option.value)}
            style={styles.segment}
          >
            <AppText variant="label" weight={on ? 'bold' : 'medium'} tone={on ? 'text' : 'textSecondary'} numberOfLines={1}>
              {option.label}
            </AppText>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: HEIGHT, padding: PAD, borderRadius: radius.sm },
  thumb: { position: 'absolute', top: PAD, left: PAD, bottom: PAD, borderRadius: radius.sm - PAD, borderBottomWidth: THUMB_LEDGE },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
