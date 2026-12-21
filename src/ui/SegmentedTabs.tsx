import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useColors } from '@/theme/theme';
import { layout, motion, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Tap } from './Tap';

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Spread the tabs over the full width (Home, Library) or keep them left-aligned (paper). */
  stretch?: boolean;
  style?: StyleProp<ViewStyle>;
}

interface Frame {
  x: number;
  width: number;
}

const EASE = Easing.out(Easing.cubic);

/**
 * Text tabs with a 2 dp accent underline that slides to the selected one: the one pattern for
 * tabs-inside-a-screen (Home's Feed | Research, the paper's sections, Library, Profile, search).
 * The selected label is bold and in the text colour, the rest medium and quieter. Each label keeps
 * the width of its bold form, so switching never nudges its neighbours.
 */
export function SegmentedTabs<T extends string>({ options, value, onChange, stretch = true, style }: SegmentedTabsProps<T>) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [frames, setFrames] = useState<Partial<Record<T, Frame>>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const placed = useRef(false);

  const frame = frames[value];
  useEffect(() => {
    if (!frame) return;
    const left = frame.x + space.md;
    const span = Math.max(0, frame.width - space.md * 2);
    // The first placement jumps; every change after it slides.
    if (!placed.current || reduced) {
      x.set(left);
      width.set(span);
      placed.current = true;
      return;
    }
    x.set(withTiming(left, { duration: motion.screen, easing: EASE }));
    width.set(withTiming(span, { duration: motion.screen, easing: EASE }));
  }, [frame, reduced, x, width]);

  const underline = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));

  const onTabLayout = (tab: T) => (e: LayoutChangeEvent) => {
    const { x: tabX, width: tabWidth } = e.nativeEvent.layout;
    setFrames((all) => (all[tab]?.x === tabX && all[tab]?.width === tabWidth ? all : { ...all, [tab]: { x: tabX, width: tabWidth } }));
  };

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { borderBottomColor: colors.divider }, stretch ? null : styles.compact, style]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Tap
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            onLayout={onTabLayout(option.value)}
            style={[styles.tab, stretch ? styles.stretch : null]}
          >
            <View>
              <AppText variant="label" weight="bold" numberOfLines={1} style={styles.reserve} importantForAccessibility="no" accessibilityElementsHidden>
                {option.label}
              </AppText>
              <AppText variant="label" weight={selected ? 'bold' : 'medium'} tone={selected ? 'text' : 'textTertiary'} numberOfLines={1} align="center" style={styles.label}>
                {option.label}
              </AppText>
            </View>
          </Tap>
        );
      })}
      {frame ? <Animated.View pointerEvents="none" style={[styles.underline, { backgroundColor: colors.accent }, underline]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  compact: { paddingHorizontal: layout.screenPadding - space.md, gap: space.xs },
  tab: { height: 44, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center' },
  stretch: { flex: 1 },
  reserve: { opacity: 0 },
  label: { position: 'absolute', left: 0, right: 0 },
  underline: { position: 'absolute', left: 0, bottom: -StyleSheet.hairlineWidth, height: 2, borderRadius: 1 },
});
