import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { Field } from '@/api/types';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useRoadmapPaint } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Bone, Pulse } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { AreaGlyph, shortFieldName } from '../fields';

/**
 * The roadmap's topic switcher (24 Dec 2026: replaces the 3D hologram ring). One compact row of
 * outlined chips that stays above the scrolling roadmap, each the field's glyph and short name. The
 * selected one is filled and outlined in the field's colour, and the row scrolls to keep it in the
 * middle. Each label keeps the width of its bold form, so switching never nudges its neighbours.
 */
export function FieldTabs({ fields, value, onChange }: { fields: Field[]; value: string; onChange: (slug: string) => void }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const [rowWidth, setRowWidth] = useState(0);
  const placed = useRef(false);

  const frame = frames[value];
  useEffect(() => {
    if (!frame || !rowWidth) return;
    // The first placement jumps; every change after it slides.
    scrollRef.current?.scrollTo({ x: Math.max(0, frame.x + frame.width / 2 - rowWidth / 2), animated: placed.current && !reduced });
    placed.current = true;
  }, [frame, rowWidth, reduced]);

  const onChipLayout = (slug: string) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setFrames((all) => (all[slug]?.x === x && all[slug]?.width === width ? all : { ...all, [slug]: { x, width } }));
  };

  return (
    <View style={[styles.bar, { borderBottomColor: colors.border }]} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {fields.map((field) => (
          <FieldTab
            key={field.slug}
            field={field}
            selected={field.slug === value}
            onLayout={onChipLayout(field.slug)}
            onPress={() => {
              if (field.slug === value) return;
              tick();
              onChange(field.slug);
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function FieldTab({ field, selected, onPress, onLayout }: { field: Field; selected: boolean; onPress: () => void; onLayout: (e: LayoutChangeEvent) => void }) {
  const colors = useColors();
  const lang = useLang();
  const paint = useRoadmapPaint(field.slug);
  const reduced = useReducedMotion();
  const label = shortFieldName(field, lang);
  const ink = selected ? paint.onChip : colors.textSecondary;
  return (
    <Tap accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label} hitSlop={{ top: 6, bottom: 6 }} onPress={onPress} onLayout={onLayout}>
      <Animated.View
        style={[
          styles.chip,
          {
            backgroundColor: selected ? paint.chip : colors.surface,
            borderColor: selected ? paint.mark : colors.border,
            transitionProperty: ['backgroundColor', 'borderColor'],
            transitionDuration: reduced ? 0 : motion.state,
          },
        ]}
      >
        <AreaGlyph slug={field.slug} size={16} weight="bold" color={ink} />
        <View>
          <AppText variant="label" weight="bold" numberOfLines={1} style={styles.reserve} importantForAccessibility="no" accessibilityElementsHidden>
            {label}
          </AppText>
          <AppText variant="label" weight={selected ? 'bold' : 'medium'} numberOfLines={1} align="center" style={[styles.label, { color: ink }]}>
            {label}
          </AppText>
        </View>
      </Animated.View>
    </Tap>
  );
}

/** Loading: the row's shape. */
export function FieldTabsSkeleton() {
  const colors = useColors();
  return (
    <Pulse style={[styles.bar, styles.row, { borderBottomColor: colors.border }]}>
      {[96, 118, 78, 118].map((width, i) => (
        <Bone key={i} width={width} height={34} />
      ))}
    </Pulse>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm },
  chip: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm + 2, borderRadius: radius.sm, borderWidth: 1.5 },
  reserve: { opacity: 0 },
  label: { position: 'absolute', left: 0, right: 0 },
});
