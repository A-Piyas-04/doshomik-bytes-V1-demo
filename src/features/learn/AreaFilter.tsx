import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFields } from '@/api/research';
import { useLang, useT } from '@/i18n';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { BottomSheet } from '@/ui/BottomSheet';
import { Check, FunnelSimple, SquaresFour } from '@/ui/icons';
import { usePop } from '@/ui/Pop';
import { Tap } from '@/ui/Tap';
import { ALL, AreaGlyph, fieldName } from '../fields';

/**
 * The area filter for Learn and Practice: a funnel glyph in a 44 dp target, like every other icon
 * control (no box). While a filter is on, the glyph fills teal on a teal wash. FilterSheet picks
 * the area. Areas filter what a tab shows; they are not tabs themselves. FilterNote names the
 * filter in use under the bar.
 */
export function AreaFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const [open, setOpen] = useState(false);
  const current = value === ALL ? undefined : fields.data?.find((field) => field.slug === value);
  const pop = usePop(!!current);

  return (
    <>
      <Tap
        feedback="none"
        onPress={() => setOpen(true)}
        {...pop.press}
        hitSlop={4}
        accessibilityLabel={`${t('learn.filterTitle')}: ${current ? fieldName(current, lang) : t('learn.allAreas')}`}
        accessibilityState={{ selected: !!current }}
        style={styles.button}
      >
        <Animated.View style={[styles.face, current ? { backgroundColor: colors.accentWash } : null, pop.style]}>
          <FunnelSimple size={22} weight={current ? 'fill' : 'regular'} color={current ? colors.accent : colors.text} />
        </Animated.View>
      </Tap>
      <FilterSheet
        visible={open}
        value={value}
        onClose={() => setOpen(false)}
        onChange={(next) => {
          onChange(next);
          setOpen(false);
        }}
      />
    </>
  );
}

/**
 * The area picker: All areas, then each area with its glyph in its colour. The chosen row is washed
 * teal, bold, and carries a check, so the selection reads from across the sheet.
 */
export function FilterSheet({ visible, value, onClose, onChange }: { visible: boolean; value: string; onClose: () => void; onChange: (value: string) => void }) {
  const t = useT();
  const lang = useLang();
  const fields = useFields();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('learn.filterTitle')}>
      <View accessibilityRole="radiogroup">
        <Choice label={t('learn.allAreas')} selected={value === ALL} onPress={() => onChange(ALL)} />
        {(fields.data ?? []).map((field) => (
          <View key={field.slug}>
            <Divider inset={CHOICE_TEXT_INSET} />
            <Choice label={fieldName(field, lang)} slug={field.slug} selected={value === field.slug} onPress={() => onChange(field.slug)} />
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

/** While an area filter is on: its name, and Clear. Sits under the bar the filter button is in. */
export function FilterNote({ value, onClear }: { value: string; onClear: () => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const current = value === ALL ? undefined : fields.data?.find((field) => field.slug === value);
  const area = useArea(current?.slug);
  if (!current) return null;
  return (
    <View style={[styles.note, { borderBottomColor: colors.divider }]}>
      <AppText variant="label" tone="textSecondary">
        {t('learn.filteredBy')}
      </AppText>
      <AppText variant="label" weight="semibold" style={[styles.flex, { color: area.ink }]} numberOfLines={1}>
        {fieldName(current, lang)}
      </AppText>
      <Tap onPress={onClear} hitSlop={12}>
        <AppText variant="label" weight="semibold" tone="accent">
          {t('learn.clearFilter')}
        </AppText>
      </Tap>
    </View>
  );
}

const GLYPH = 24;
const CHOICE_TEXT_INSET = layout.screenPadding + GLYPH + space.md;

function Choice({ label, slug, selected, onPress }: { label: string; slug?: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  const area = useArea(slug);
  return (
    <Tap
      feedback="fill"
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.row, selected ? { backgroundColor: colors.accentWash } : null]}
    >
      <View style={styles.glyph}>
        {slug ? <AreaGlyph slug={slug} size={22} weight="duotone" color={area.ink} /> : <SquaresFour size={22} color={colors.textSecondary} />}
      </View>
      <AppText variant="body" weight={selected ? 'bold' : 'medium'} style={styles.flex}>
        {label}
      </AppText>
      {selected ? <Check size={20} weight="bold" color={colors.accent} /> : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  face: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 56 },
  glyph: { width: GLYPH, alignItems: 'center' },
});
