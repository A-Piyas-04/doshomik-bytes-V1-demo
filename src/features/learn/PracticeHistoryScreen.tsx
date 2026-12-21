import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { usePracticeHistory } from '@/api/learn';
import type { HistoryEntry } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider, ListFooter } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ArrowCounterClockwise, BookOpen, CaretDown, CaretUp, CheckCircle, Clock, XCircle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Segmented } from '@/ui/Segmented';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { byDay } from '../xp/xp-text';
import { EDGE } from '@/ui/Raised';

type Filter = 'all' | 'wrong' | 'right';

type Row =
  | { kind: 'day'; label: string; score: { right: number; total: number } | null }
  | { kind: 'answer'; entry: HistoryEntry; first: boolean; last: boolean; key: string };

const MARK = 24;
const keyOf = (entry: HistoryEntry) => `${entry.question_id}-${entry.created_at}`;

/**
 * Every answer given, as something to revise from rather than a log. All, Incorrect or Correct;
 * grouped by day, newest first (in All, each day's head carries that day's score; a day still
 * loading more answers shows none yet, so the number never understates it). Tapping an answer
 * opens it: the correct answer, why, and two ways onward: the concept, or the question again.
 */
export function PracticeHistoryScreen() {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const [filter, setFilter] = useState<Filter>('all');
  const history = usePracticeHistory(filter === 'all' ? undefined : filter);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback((key: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const rows = useMemo<Row[]>(() => {
    const days = byDay(history.items, (entry) => entry.created_at, lang);
    return days.flatMap((day, dayIndex) => {
      const complete = dayIndex < days.length - 1 || !history.hasNextPage;
      return [
        {
          kind: 'day' as const,
          label: day.label,
          score: filter === 'all' && complete ? { right: day.items.filter((e) => e.is_correct).length, total: day.items.length } : null,
        },
        ...day.items.map((entry, index) => ({ kind: 'answer' as const, entry, first: index === 0, last: index === day.items.length - 1, key: keyOf(entry) })),
      ];
    });
  }, [history.items, history.hasNextPage, lang, filter]);

  const empty =
    filter === 'wrong'
      ? { title: t('practice.historyNoWrongTitle'), message: t('practice.historyNoWrong') }
      : filter === 'right'
        ? { title: t('practice.historyNoRightTitle'), message: t('practice.historyNoRight') }
        : { title: t('practice.historyEmptyTitle'), message: t('practice.historyEmpty') };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('practice.history')} divider={false} />
      <View style={[styles.filter, { borderBottomColor: colors.divider }]}>
        <Segmented
          label={t('practice.historyFilter')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('practice.filterAll') },
            { value: 'wrong', label: t('practice.filterWrong') },
            { value: 'right', label: t('practice.filterRight') },
          ]}
        />
      </View>
      <FlashList
        data={rows}
        extraData={open}
        keyExtractor={(row) => (row.kind === 'day' ? `day-${row.label}` : row.key)}
        getItemType={(row) => row.kind}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <View style={styles.day}>
              <AppText variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
                {item.label}
              </AppText>
              {item.score ? (
                <AppText variant="caption" weight="semibold" tone="textSecondary">
                  {t('practice.dayScore', { c: item.score.right, t: item.score.total })}
                </AppText>
              ) : null}
            </View>
          ) : (
            <View style={[{ backgroundColor: colors.surface, borderTopColor: colors.border, borderBottomColor: colors.edge }, item.first ? styles.groupTop : null, item.last ? styles.groupBottom : null]}>
              {!item.first ? <Divider inset={layout.screenPadding + MARK + space.md} /> : null}
              <AnswerRow entry={item.entry} expanded={open.has(item.key)} onToggle={() => toggle(item.key)} />
            </View>
          )
        }
        ListEmptyComponent={
          history.isPending ? (
            <RowsSkeleton rows={4} />
          ) : history.isError ? (
            <ErrorState onRetry={() => void history.refetch()} />
          ) : (
            <EmptyState
              icon={Clock}
              title={empty.title}
              message={empty.message}
              actionLabel={filter === 'all' ? t('practice.quick') : undefined}
              onAction={filter === 'all' ? () => go.practiceSession({}) : undefined}
            />
          )
        }
        onEndReached={history.loadMore}
        ListFooterComponent={<ListFooter loading={history.isFetchingNextPage} />}
      />
    </View>
  );
}

/**
 * One answer: a right or wrong mark (icon and colour), the question, what you answered and the
 * concept. Open, it adds the correct answer, the explanation, Review concept and Try again.
 */
function AnswerRow({ entry, expanded, onToggle }: { entry: HistoryEntry; expanded: boolean; onToggle: () => void }) {
  const t = useT();
  const colors = useColors();
  const tone = entry.is_correct ? colors.accent : colors.danger;
  return (
    <View>
      <Tap
        feedback="fill"
        onPress={onToggle}
        style={styles.row}
        accessibilityState={{ expanded }}
        accessibilityLabel={`${entry.is_correct ? t('practice.right') : t('practice.incorrect')}. ${entry.prompt}. ${t('practice.youAnswered', { a: entry.answer })}`}
      >
        {entry.is_correct ? <CheckCircle size={MARK} weight="fill" color={tone} /> : <XCircle size={MARK} weight="fill" color={tone} />}
        <View style={styles.text}>
          <AppText variant="body" weight="medium" numberOfLines={expanded ? undefined : 3}>
            {entry.prompt}
          </AppText>
          <AppText variant="caption" weight="semibold" numberOfLines={expanded ? undefined : 2} style={{ color: tone }}>
            {t('practice.youAnswered', { a: entry.answer })}
          </AppText>
          {entry.topic ? (
            <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
              {entry.topic.name}
            </AppText>
          ) : null}
        </View>
        {expanded ? <CaretUp size={16} color={colors.textTertiary} /> : <CaretDown size={16} color={colors.textTertiary} />}
      </Tap>
      {expanded ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.details}>
          {!entry.is_correct && entry.correct_answer ? (
            <View style={styles.block}>
              <AppText variant="label" weight="semibold" tone="textSecondary">
                {t('practice.correctAnswer')}
              </AppText>
              <AppText variant="bodyStrong">{entry.correct_answer}</AppText>
            </View>
          ) : null}
          {entry.explanation ? (
            <View style={styles.block}>
              <AppText variant="label" weight="semibold" tone="textSecondary">
                {t('practice.whyCorrect')}
              </AppText>
              <AppText variant="reading">{entry.explanation}</AppText>
            </View>
          ) : null}
          <View style={styles.actions}>
            {entry.topic ? <Button size="sm" kind="secondary" icon={BookOpen} label={t('practice.reviewConcept')} onPress={() => go.topic(entry.topic!.slug)} /> : null}
            <Button size="sm" kind="secondary" icon={ArrowCounterClockwise} label={t('practice.tryAgain')} onPress={() => go.practiceSession({ ids: [entry.question_id] })} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  filter: { paddingHorizontal: layout.screenPadding, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  day: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, paddingBottom: space.sm },
  groupTop: { borderTopWidth: StyleSheet.hairlineWidth },
  // A day's answers are one white sheet: a hairline on top, the ledge under the last.
  groupBottom: { borderBottomWidth: EDGE.bottom },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md + space.xxs },
  text: { flex: 1, gap: space.xs },
  details: { gap: space.md, paddingLeft: layout.screenPadding + MARK + space.md, paddingRight: layout.screenPadding, paddingBottom: space.lg },
  block: { gap: space.xxs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
