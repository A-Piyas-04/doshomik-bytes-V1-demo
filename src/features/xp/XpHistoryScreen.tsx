import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { HeldTitle, XpEvent } from '@/api/types';
import { useMyTitles, useXpEvents } from '@/api/xp';
import { useLang, useT } from '@/i18n';
import { useToneBlock } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ListFooter } from '@/ui/Bits';
import { Sparkle } from '@/ui/icons';
import { block, EDGE } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Emblem } from './Emblem';
import { XpEventRow } from './ProgressParts';
import { byDay, localName } from './xp-text';

type Entry = { kind: 'event'; at: number; iso: string; event: XpEvent } | { kind: 'milestone'; at: number; iso: string; title: HeldTitle };
type Row =
  | { kind: 'day'; label: string; total: number }
  | { kind: 'event'; event: XpEvent; first: boolean; last: boolean }
  | { kind: 'milestone'; title: HeldTitle };

/**
 * Every award, newest first, grouped by day under a head with the day's XP total, with the levels and
 * aliases reached placed where they happened (from each alias's unlock time). An alias shows once the
 * loaded awards reach back to it, so it never sits out of order above awards still to load.
 *
 * A day's awards sit in one raised panel (a rim round the run, hairlines between rows, the 3 dp
 * ledge under its last row), so a day reads as one unit, not a stack of cards. A level reached
 * breaks the run as an amber achievement card with its emblem. No row repeats the time: the day
 * head already says when.
 */
export function XpHistoryScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const events = useXpEvents(30);
  const titles = useMyTitles();
  const rows = useMemo<Row[]>(() => {
    const entries: Entry[] = events.items.map((event) => ({ kind: 'event', at: Date.parse(event.created_at), iso: event.created_at, event }));
    // Only beside awards that loaded: after a failed load the list stays empty, so Retry shows.
    if (events.data && titles.data) {
      const oldest = entries.at(-1)?.at;
      const complete = !events.hasNextPage;
      for (const title of titles.data.items) {
        // Level 0's alias is everyone's from the start: nothing was reached.
        if (title.level === 0) continue;
        const at = Date.parse(title.unlocked_at);
        if (complete || (oldest !== undefined && at >= oldest)) entries.push({ kind: 'milestone', at, iso: title.unlocked_at, title });
      }
    }
    // Newest first; a level reached sits above the award that reached it (same moment).
    entries.sort((a, b) => b.at - a.at || (a.kind === b.kind ? 0 : a.kind === 'milestone' ? -1 : 1));
    return byDay(entries, (entry) => entry.iso, lang).flatMap((day) => {
      const total = day.items.reduce((sum, entry) => sum + (entry.kind === 'event' ? entry.event.amount : 0), 0);
      const out: Row[] = [{ kind: 'day', label: day.label, total }];
      day.items.forEach((entry, index) => {
        if (entry.kind === 'milestone') {
          out.push({ kind: 'milestone', title: entry.title });
          return;
        }
        const before = day.items[index - 1];
        const after = day.items[index + 1];
        out.push({ kind: 'event', event: entry.event, first: before?.kind !== 'event', last: after?.kind !== 'event' });
      });
      return out;
    });
  }, [events.items, events.data, events.hasNextPage, titles.data, lang]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('xp.history')} />
      <FlashList
        data={rows}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.kind === 'event' ? row.event.id : `title-${row.title.slug}`)}
        getItemType={(row) => row.kind}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <DayHead label={item.label} total={item.total} />
          ) : item.kind === 'milestone' ? (
            <MilestoneCard title={item.title} />
          ) : (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderColor: colors.edge },
                item.first ? styles.rowFirst : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
                item.last ? styles.rowLast : null,
              ]}
            >
              <XpEventRow event={item.event} />
            </View>
          )
        }
        ListEmptyComponent={
          events.isPending ? (
            <RowsSkeleton rows={5} />
          ) : events.isError ? (
            <ErrorState onRetry={() => void events.refetch()} />
          ) : (
            <EmptyState icon={Sparkle} message={t('xp.historyEmpty')} />
          )
        }
        onEndReached={events.loadMore}
        ListFooterComponent={<ListFooter loading={events.isFetchingNextPage} done={!events.hasNextPage && rows.length > 0} doneLabel={t('common.endOfList')} />}
      />
    </View>
  );
}

/** A day's name and what it earned in all. */
function DayHead({ label, total }: { label: string; total: number }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.day} accessible accessibilityRole="header" accessibilityLabel={t('xp.dayTotal', { n: total, day: label })}>
      <AppText variant="bodyStrong" style={styles.flex}>
        {label}
      </AppText>
      {total !== 0 ? (
        <AppText variant="mono" weight="bold" style={{ color: total > 0 ? colors.highlightText : colors.danger }}>
          {total > 0 ? `+${total} XP` : `${total} XP`}
        </AppText>
      ) : null}
    </View>
  );
}

/** A level reached (or an alias from the team): an amber achievement card with its emblem in depth. */
function MilestoneCard({ title }: { title: HeldTitle }) {
  const t = useT();
  const lang = useLang();
  const amber = useToneBlock('highlight');
  const alias = localName(title, lang);
  const kicker = title.level !== null ? t('xp.reachedLevel', { n: title.level }) : t('xp.teamAward');
  return (
    <View style={[styles.milestone, block(amber.face, amber.edge)]} accessible accessibilityLabel={`${kicker}: ${alias}`}>
      <Emblem slug={title.slug} level={title.level} size={48} depth cast={amber.edge} />
      <View style={styles.flex}>
        <AppText variant="meta" style={{ color: amber.soft }}>
          {kicker}
        </AppText>
        <AppText variant="title" style={{ color: amber.text }}>
          {alias}
        </AppText>
        {title.level !== null ? (
          <AppText variant="caption" style={{ color: amber.soft }}>
            {t('xp.newAlias')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  day: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.sm },
  // One panel per run of awards: the rim on the sides, the top rim and corners on its first row,
  // the ledge and corners under its last.
  row: { marginHorizontal: layout.screenPadding, borderLeftWidth: EDGE.side, borderRightWidth: EDGE.side },
  rowFirst: { borderTopWidth: EDGE.side, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  rowLast: { borderBottomWidth: EDGE.bottom, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, marginBottom: space.sm },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: layout.screenPadding, marginBottom: space.sm, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.md },
});
