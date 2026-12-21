import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Field } from '@/api/types';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useAreaPalette } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, motion, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tap } from '@/ui/Tap';
import { areaIcon, shortFieldName } from '../fields';

interface Frame {
  x: number;
  width: number;
}

const EASE = Easing.out(Easing.cubic);

/**
 * The roadmap's field switcher (demo, 21 Dec 2026: replaces the 3D hologram ring). One row of
 * text tabs, each the field's glyph and short name, that scrolls sideways when it does not fit.
 * The selected tab is bold in the text colour with its glyph filled in the field's colour; a 2 dp
 * underline in that colour slides to it, and the row scrolls to keep it in view. The rest are
 * quiet. Each label keeps the width of its bold form, so switching never nudges its neighbours.
 */
export function FieldTabs({ fields, value, onChange, style }: { fields: Field[]; value: string; onChange: (slug: string) => void; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const lang = useLang();
  const palette = useAreaPalette();
  const reduced = useReducedMotion();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [frames, setFrames] = useState<Record<string, Frame>>({});
  const [rowWidth, setRowWidth] = useState(0);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const placed = useRef(false);

  const frame = frames[value];
  useEffect(() => {
    if (!frame) return;
    const left = frame.x + space.md;
    const span = Math.max(0, frame.width - space.md * 2);
    // The first placement jumps; every change after it slides.
    const animate = placed.current && !reduced;
    if (animate) {
      x.set(withTiming(left, { duration: motion.screen, easing: EASE }));
      width.set(withTiming(span, { duration: motion.screen, easing: EASE }));
    } else {
      x.set(left);
      width.set(span);
    }
    placed.current = true;
    // Keep the selected tab in the middle of the row when the row scrolls.
    if (rowWidth) scrollRef.current?.scrollTo({ x: Math.max(0, frame.x + frame.width / 2 - rowWidth / 2), animated: animate });
  }, [frame, rowWidth, reduced, x, width]);

  const underline = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));

  const onTabLayout = (slug: string) => (e: LayoutChangeEvent) => {
    const { x: tabX, width: tabWidth } = e.nativeEvent.layout;
    setFrames((all) => (all[slug]?.x === tabX && all[slug]?.width === tabWidth ? all : { ...all, [slug]: { x: tabX, width: tabWidth } }));
  };

  const pick = (slug: string) => {
    if (slug === value) return;
    tick();
    onChange(slug);
  };

  return (
    <View style={[styles.bar, { borderBottomColor: colors.divider }, style]} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {fields.map((field) => {
          const selected = field.slug === value;
          const area = palette(field.slug);
          const Glyph = areaIcon(field.slug);
          const label = shortFieldName(field, lang);
          return (
            <Tap
              key={field.slug}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
              onPress={() => pick(field.slug)}
              onLayout={onTabLayout(field.slug)}
              style={styles.tab}
            >
              <Glyph size={16} weight={selected ? 'fill' : 'bold'} color={selected ? area.solid : colors.textTertiary} />
              <View>
                <AppText variant="label" weight="bold" numberOfLines={1} style={styles.reserve} importantForAccessibility="no" accessibilityElementsHidden>
                  {label}
                </AppText>
                <AppText variant="label" weight={selected ? 'bold' : 'medium'} tone={selected ? 'text' : 'textTertiary'} numberOfLines={1} style={styles.label}>
                  {label}
                </AppText>
              </View>
            </Tap>
          );
        })}
        {frame ? <Animated.View pointerEvents="none" style={[styles.underline, { backgroundColor: palette(value).solid }, underline]} /> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { paddingHorizontal: layout.screenPadding - space.md },
  tab: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md },
  reserve: { opacity: 0 },
  label: { position: 'absolute', left: 0, right: 0 },
  underline: { position: 'absolute', left: 0, bottom: 0, height: 2, borderRadius: 1 },
});
