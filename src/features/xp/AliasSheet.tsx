import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { HeldTitle } from '@/api/types';
import { useMyTitles, useMyXp, useSetTitle } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { useToneBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SectionLabel } from '@/ui/Bits';
import { BottomSheet } from '@/ui/BottomSheet';
import { Check } from '@/ui/icons';
import { BLOCK, EDGE } from '@/ui/Raised';
import { RowsSkeleton } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { Emblem } from './Emblem';
import { localName } from './xp-text';

/** A picked card stands this much higher than the rest, on a teal rim and ledge. */
const LIFT = 2;

/**
 * Pick the alias shown on the profile, in one tap: the level's own (it follows you up) in a
 * full-width card at the top, then every level alias you hold as a two-column grid of equal cards,
 * then any alias the team gave you under "Special aliases", on amber. The sheet's subtitle keeps the
 * level you have earned apart from the alias the profile shows. Only held aliases appear.
 */
export function AliasSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const titles = useMyTitles(visible);
  const mine = useMyXp();
  const setTitle = useSetTitle();
  if (!visible) return null;
  const data = titles.data;
  const pick = (slug: string | null) => setTitle.mutate(slug, { onSuccess: onClose });
  const levelAliases = data?.items.filter((title) => title.source === 'level' || title.level !== null) ?? [];
  const special = data?.items.filter((title) => !(title.source === 'level' || title.level !== null)) ?? [];
  const subtitle = mine.data
    ? t('xp.aliasSubtitle', {
        n: mine.data.level.level,
        alias: localName(mine.data.title, lang),
      })
    : undefined;

  return (
    <BottomSheet visible onClose={onClose} title={t('xp.chooseAlias')} subtitle={subtitle}>
      {!data ? <RowsSkeleton rows={3} /> : null}
      {data ? (
        <View accessibilityRole="radiogroup" style={styles.body}>
          <AliasCard
            wide
            selected={data.automatic}
            onPress={() => pick(null)}
            emblem={
              mine.data ? <Emblem slug={mine.data.level.title.slug} level={mine.data.level.level} size={48} depth /> : <View style={styles.emblemSpace} />
            }
            title={t('xp.automatic')}
            subtitle={mine.data ? `${t('xp.automaticHint')} · ${t('xp.nowShowing', { alias: localName(mine.data.level.title, lang) })}` : t('xp.automaticHint')}
          />
          {levelAliases.length ? (
            <>
              <SectionLabel label={t('xp.levelAliases')} style={styles.label} />
              <Grid items={levelAliases} selected={data.automatic ? null : data.displayed} onPick={pick} />
            </>
          ) : null}
          {special.length ? (
            <>
              <SectionLabel label={t('xp.specialAliases')} style={styles.label} />
              <Grid items={special} selected={data.automatic ? null : data.displayed} onPick={pick} special />
            </>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}

function Grid({ items, selected, onPick, special }: { items: HeldTitle[]; selected: string | null; onPick: (slug: string) => void; special?: boolean }) {
  const t = useT();
  const lang = useLang();
  const rows: HeldTitle[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={styles.grid}>
      {rows.map((row, index) => (
        <View key={index} style={styles.gridRow}>
          {row.map((title) => (
            <View key={title.slug} style={styles.cell}>
              <AliasCard
                special={special}
                selected={selected === title.slug}
                onPress={() => onPick(title.slug)}
                emblem={<Emblem slug={title.slug} level={title.level} size={56} depth />}
                title={localName(title, lang)}
                subtitle={title.level !== null ? t('xp.levelN', { n: title.level }) : t('xp.fromTeam')}
              />
            </View>
          ))}
          {row.length < 2 ? <View style={styles.cell} /> : null}
        </View>
      ))}
    </View>
  );
}

function AliasCard({
  emblem,
  title,
  subtitle,
  selected,
  onPress,
  wide,
  special,
}: {
  emblem: ReactNode;
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
  wide?: boolean;
  special?: boolean;
}) {
  const colors = useColors();
  const amber = useToneBlock('highlight');
  const face = special ? amber.face : colors.surface;
  const text = special ? amber.text : colors.text;
  const soft = special ? amber.soft : colors.textSecondary;
  const frame: ViewStyle = selected
    ? {
        backgroundColor: face,
        borderColor: colors.accent,
        borderBottomColor: colors.accentEdge,
        borderWidth: 2,
        borderBottomWidth: BLOCK.bottom + LIFT,
        marginTop: -LIFT,
      }
    : special
      ? {
          backgroundColor: face,
          borderColor: amber.edge,
          borderWidth: BLOCK.side,
          borderBottomWidth: BLOCK.bottom,
        }
      : {
          backgroundColor: face,
          borderColor: colors.edge,
          borderWidth: EDGE.side,
          borderBottomWidth: EDGE.bottom,
        };

  return (
    <Tap
      feedback="opacity"
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${title}, ${subtitle}`}
      onPress={onPress}
      style={[wide ? styles.wide : styles.tile, frame]}
    >
      {emblem}
      <View style={wide ? styles.flex : styles.tileText}>
        <AppText variant="bodyStrong" align={wide ? 'left' : 'center'} style={{ color: text }}>
          {title}
        </AppText>
        <AppText variant="caption" align={wide ? 'left' : 'center'} style={{ color: soft }}>
          {subtitle}
        </AppText>
      </View>
      {selected ? (
        <View style={[styles.check, wide ? null : styles.checkCorner, { backgroundColor: colors.accent }]}>
          <Check size={13} weight="bold" color={colors.onAccent} />
        </View>
      ) : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: layout.screenPadding, paddingTop: space.xs },
  label: {
    paddingHorizontal: 0,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  emblemSpace: { width: 48, height: 48 },
  wide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    minHeight: 72,
  },
  grid: { gap: space.md },
  gridRow: { flexDirection: 'row', alignItems: 'stretch', gap: space.md },
  // A bare cell with a zero basis holds each card, so both columns keep one width.
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  tile: {
    flexGrow: 1,
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingTop: space.md,
    paddingBottom: space.md,
  },
  tileText: { alignItems: 'center', gap: 2 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCorner: { position: 'absolute', top: space.sm, right: space.sm },
});
