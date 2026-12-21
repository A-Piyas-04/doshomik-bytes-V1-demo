import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { HeldTitle, XpEvent } from '@/api/types';
import { useMyTitles, useXpEvents } from '@/api/xp';
import { relativeTime, useLang, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ListFooter } from '@/ui/Bits';
import { Sparkle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { EDGE } from '@/ui/Raised';
import { Emblem } from './Emblem';
import { AMOUNT_WIDTH, XpEventRow } from './ProgressScreen';
import { byDay, localName } from './xp-text';

type Entry = { kind: 'event'; at: number; iso: string; event: XpEvent } | { kind: 'milestone'; at: number; iso: string; title: HeldTitle };
type Row = { kind: 'day'; label: string } | (Entry & { first: boolean; last: boolean });

/**
 * Every award, newest first, under day headers, with the levels and aliases reached placed where
 * they happened (from each alias's unlock time). An alias shows once the loaded awards reach back
 * to it, so it never sits out of order above awards still to load. Each day is one white sheet:
 * a hairline above its first row, hairlines between rows, and the 3 dp ledge under its last row
 * (never a ledge per row, which would read as a stack of cards).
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
    return byDay(entries, (entry) => entry.iso, lang).flatMap((day) => [
      { kind: 'day' as const, label: day.label },
      ...day.items.map((entry, index) => ({ ...entry, first: index === 0, last: index === day.items.length - 1 })),
    ]);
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
            <AppText variant="meta" tone="textTertiary" style={styles.day} accessibilityRole="header">
              {item.label}
            </AppText>
          ) : (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderBottomColor: colors.divider },
                item.first ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border } : null,
                item.last ? { borderBottomWidth: EDGE.bottom, borderBottomColor: colors.edge } : null,
              ]}
            >
              {item.kind === 'event' ? <XpEventRow event={item.event} /> : <MilestoneRow title={item.title} />}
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

/** A level reached (or an alias from the team): its emblem in the amount column, then the alias. */
function MilestoneRow({ title }: { title: HeldTitle }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  return (
    <View style={styles.milestone}>
      <View style={styles.mark}>
        <Emblem slug={title.slug} level={title.level} size={32} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" style={{ color: colors.highlightText }} numberOfLines={1}>
          {localName(title, lang)}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {title.level !== null ? t('xp.reachedLevel', { n: title.level }) : t('xp.fromTeam')}
        </AppText>
      </View>
      <AppText variant="caption" tone="textTertiary" style={styles.when}>
        {relativeTime(title.unlocked_at, lang)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  day: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.sm },
  row: { borderBottomWidth: StyleSheet.hairlineWidth },
  milestone: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  mark: { width: AMOUNT_WIDTH },
  when: { marginLeft: space.sm },
});
