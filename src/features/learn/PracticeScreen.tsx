import { createElement, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { usePracticeModes, usePracticeStats, usePracticeTopics, useQuizzes } from '@/api/learn';
import { useFields } from '@/api/research';
import type { PracticeModes, PracticeStats } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { countKey, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { BottomSheet } from '@/ui/BottomSheet';
import { IconButton } from '@/ui/IconButton';
import { ArrowCounterClockwise, ArrowRight, CaretDown, CaretRight, ClockCounterClockwise, SquaresFour, Target, X, type IconComponent } from '@/ui/icons';
import { BLOCK, EDGE, Raised } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ALL, AreaGlyph, fieldName } from '../fields';
import { FilterSheet } from './AreaFilter';
import { ExamRow, ROW_TEXT_INSET } from './rows';

// Practice (5 Dec 2026): its own page, reached from the yellow tile on Learn (it was a tab of
// Learn). Practice's yellow is the page's colour: the header and the band under it, and the
// actions that start practice. docs/frontend-implementation-notes.md §15.

/**
 * Practice, top to bottom. A yellow band (it carries on from the yellow header): the area every
 * list on the page draws from, Quick practice with your numbers (accuracy, streak, this week) and
 * one Start. Then the ways to strengthen what you know (recently studied, your mistakes, one
 * concept), and the course exams (one per course). History is the header's clock. Concept exams
 * are not listed here: "One concept" above covers them, and each concept's page has its own exam.
 */
export function PracticeScreen() {
  const t = useT();
  const colors = useColors();
  const [area, setArea] = useState(ALL);
  const [concepts, setConcepts] = useState(false);
  const field = area === ALL ? undefined : area;
  const stats = usePracticeStats();
  const modes = usePracticeModes(field);
  const courseExams = useQuizzes({ kind: 'course', field });
  const refreshing = stats.isRefetching || modes.isRefetching || courseExams.isRefetching;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title={t('practice.title')}
        divider={false}
        tint={{ bg: colors.practice, fg: colors.onPractice }}
        right={<IconButton icon={ClockCounterClockwise} color={colors.onPractice} label={t('practice.history')} onPress={go.practiceHistory} />}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              tick();
              void stats.refetch();
              void modes.refetch();
              void courseExams.refetch();
            }}
            tintColor={colors.onPractice}
            colors={[colors.onPractice]}
            progressBackgroundColor={colors.practice}
          />
        }
      >
        <Band area={area} onArea={setArea} stats={stats.data} statsPending={stats.isPending} />

        <View style={styles.body}>
          <SectionHead title={t('practice.strengthen')} />
          <Modes field={field} modes={modes.data} loading={modes.isPending} onConcept={() => setConcepts(true)} />

          <CourseExams list={courseExams} field={field} />
        </View>
      </ScrollView>
      <ConceptSheet visible={concepts} field={field} onClose={() => setConcepts(false)} />
    </View>
  );
}

/**
 * The yellow band: where the questions come from, Quick practice, your three numbers with ink
 * hairlines between them, and the ink Start. Everything on it is ink, so it reads in both themes.
 * It runs on from the yellow header and ends on a 4 dp ledge of deeper yellow, and Start is a
 * raised slate key on its own near-black ledge that presses in (owner, 5 Dec 2026: the 3D look on
 * every block and action).
 */
function Band({ area, onArea, stats, statsPending }: { area: string; onArea: (area: string) => void; stats: PracticeStats | undefined; statsPending: boolean }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const current = area === ALL ? undefined : fields.data?.find((f) => f.slug === area);
  const ink = { color: colors.onPractice };

  return (
    <View style={[styles.band, { backgroundColor: colors.practice, borderBottomColor: colors.practiceEdge }]}>
      <AreaChooser area={area} onArea={onArea} />
      <View style={styles.bandHead}>
        <AppText variant="display" style={ink} accessibilityRole="header">
          {t('practice.quick')}
        </AppText>
        <AppText variant="reading" style={ink}>
          {current ? t('practice.quickFromArea', { area: fieldName(current, lang) }) : t('practice.quickFromAll')}
        </AppText>
      </View>
      <Numbers stats={stats} pending={statsPending} />
      <Pressable
        onPress={() => go.practiceSession({ field: current?.slug })}
        style={({ pressed }) => [
          styles.start,
          { backgroundColor: colors.inkFace, borderBottomColor: colors.inkEdge },
          pressed ? styles.startPressed : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('practice.start')}
      >
        <AppText variant="lead" style={{ color: colors.practice }}>
          {t('practice.start')}
        </AppText>
        <ArrowRight size={18} weight="bold" color={colors.practice} />
      </Pressable>
    </View>
  );
}

/**
 * The area every list on the page draws from, as one ink line you tap to change, with a cross
 * that goes back to all areas while one is chosen (all areas is the random mix).
 */
function AreaChooser({ area, onArea }: { area: string; onArea: (area: string) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const fields = useFields();
  const [open, setOpen] = useState(false);
  const current = area === ALL ? undefined : fields.data?.find((f) => f.slug === area);
  const name = current ? fieldName(current, lang) : t('learn.allAreas');
  const ink = colors.onPractice;

  return (
    <View style={styles.chooser}>
      <Tap onPress={() => setOpen(true)} style={styles.chooserPick} accessibilityLabel={`${t('practice.area')}: ${name}`} accessibilityHint={t('practice.changeArea')}>
        {current ? <AreaGlyph slug={current.slug} size={18} weight="bold" color={ink} /> : <SquaresFour size={18} weight="bold" color={ink} />}
        <AppText variant="label" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: ink }]}>
          {`${t('practice.area')}: ${name}`}
        </AppText>
        <CaretDown size={14} weight="bold" color={ink} />
      </Tap>
      {current ? <IconButton icon={X} size={18} weight="bold" color={ink} label={t('practice.allAreasBack')} onPress={() => onArea(ALL)} /> : null}
      <FilterSheet
        visible={open}
        value={area}
        onClose={() => setOpen(false)}
        onChange={(next) => {
          onArea(next);
          setOpen(false);
        }}
      />
    </View>
  );
}

const pct = (correct: number, attempts: number) => Math.round((correct / attempts) * 100);

/**
 * Accuracy (all time, with its sample in the label for screen readers), the streak in days, and
 * this week's right answers out of all of them. Before any answer, one line says what will show
 * here. While loading, the row keeps its height so nothing jumps.
 */
function Numbers({ stats, pending }: { stats: PracticeStats | undefined; pending: boolean }) {
  const t = useT();
  const colors = useColors();
  if (!pending && (!stats || stats.attempts === 0)) {
    return (
      <AppText variant="label" style={{ color: colors.onPractice }}>
        {t('practice.numbersNone')}
      </AppText>
    );
  }
  const week = stats?.week;
  const rule = <View style={[styles.rule, { backgroundColor: colors.onPractice }]} />;
  return (
    <View style={styles.numbers}>
      <Figure
        value={stats ? `${pct(stats.correct, stats.attempts)}%` : ' '}
        label={t('practice.figAccuracy')}
        spoken={stats ? `${t('practice.accuracyAllTime')} ${pct(stats.correct, stats.attempts)}%. ${t(countKey(stats.attempts, 'practice.ofAnswersOne', 'practice.ofAnswers'), { n: stats.attempts })}` : undefined}
      />
      {rule}
      <Figure value={stats ? String(stats.streak_days) : ' '} label={t(countKey(stats?.streak_days ?? 0, 'practice.figStreakOne', 'practice.figStreak'))} />
      {rule}
      <Figure value={week && week.attempts > 0 ? `${week.correct}/${week.attempts}` : stats ? '0' : ' '} label={t('practice.figWeek')} />
    </View>
  );
}

function Figure({ value, label, spoken }: { value: string; label: string; spoken?: string }) {
  const colors = useColors();
  return (
    <View style={styles.number} accessible accessibilityLabel={spoken ?? `${value} ${label}`}>
      <AppText variant="headline" numberOfLines={1} style={{ color: colors.onPractice }}>
        {value}
      </AppText>
      <AppText variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.onPractice }}>
        {label}
      </AppText>
    </View>
  );
}

/** The course exams (few, so all shown), as rows in a raised panel under a heading and a line on the reward. */
function CourseExams({ list, field }: { list: ReturnType<typeof useQuizzes>; field: string | undefined }) {
  const t = useT();
  const xpOf = useRuleXp();
  const reward = xpOf('course_exam.passed');

  return (
    <>
      <SectionHead title={t('exam.courseExams')} hint={reward ? t('exam.courseExamsHint', { n: reward }) : t('exam.courseExamsHintNoXp')} />
      {list.isPending ? (
        <Raised style={styles.panel}>
          <RowsSkeleton rows={2} />
        </Raised>
      ) : list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : list.items.length === 0 ? (
        <AppText variant="body" tone="textSecondary">
          {field ? t('exam.noneInArea') : t('exam.noneYet')}
        </AppText>
      ) : (
        <Raised style={styles.panel}>
          {list.items.map((quiz, index) => (
            <View key={quiz.id}>
              {index > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
              <ExamRow quiz={quiz} />
            </View>
          ))}
        </Raised>
      )}
    </>
  );
}

/**
 * Ways to strengthen what you know, as rows in one raised panel: the concepts you studied lately,
 * the questions you got wrong (until you get them right), and one concept of your choosing. A mode
 * with nothing in it says why instead of disappearing, so the panel keeps its shape.
 */
function Modes({ field, modes, loading, onConcept }: { field: string | undefined; modes: PracticeModes | undefined; loading: boolean; onConcept: () => void }) {
  const t = useT();
  const recent = modes?.recent;
  const mistakes = modes?.mistakes.question_count ?? 0;
  const recentNames = recent?.topics.slice(0, 2).map((topic) => topic.name) ?? [];

  return (
    <Raised style={styles.panel}>
      <ModeRow
        icon={ClockCounterClockwise}
        title={t('practice.recent')}
        detail={
          loading
            ? ' '
            : recent && recent.question_count > 0
              ? t(recentNames.length > 1 ? 'practice.recentFromTwo' : 'practice.recentFromOne', {
                  a: recentNames[0] ?? '',
                  b: recentNames[1] ?? '',
                  count: t(countKey(recent.question_count, 'practice.questionOne', 'practice.questions'), { n: recent.question_count }),
                })
              : t('practice.recentNone')
        }
        disabled={loading || !recent?.question_count}
        onPress={() => go.practiceSession({ mode: 'recent', field })}
      />
      <Divider inset={MODE_TEXT_INSET} />
      <ModeRow
        icon={ArrowCounterClockwise}
        title={t('practice.mistakes')}
        detail={loading ? ' ' : mistakes > 0 ? t(countKey(mistakes, 'practice.toReviewOne', 'practice.toReview'), { n: mistakes }) : t('practice.mistakesNone')}
        disabled={loading || mistakes === 0}
        onPress={() => go.practiceSession({ mode: 'mistakes', field })}
      />
      <Divider inset={MODE_TEXT_INSET} />
      <ModeRow icon={Target} title={t('practice.concept')} detail={t('practice.conceptHint')} onPress={onConcept} />
    </Raised>
  );
}

const GLYPH = 22;
const MODE_TEXT_INSET = space.lg + GLYPH + space.md;

function ModeRow({ icon, title, detail, disabled, onPress }: { icon: IconComponent; title: string; detail: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" disabled={disabled} onPress={onPress} style={styles.mode} accessibilityLabel={`${title}. ${detail}`} accessibilityState={{ disabled: !!disabled }}>
      {createElement(icon, { size: GLYPH, weight: 'bold', color: disabled ? colors.textTertiary : colors.practiceText })}
      <View style={styles.modeText}>
        <AppText variant="bodyStrong" tone={disabled ? 'textSecondary' : 'text'}>
          {title}
        </AppText>
        <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
          {detail}
        </AppText>
      </View>
      {disabled ? null : <CaretRight size={16} color={colors.textTertiary} />}
    </Tap>
  );
}

/** Pick one concept to practise: those with questions, in the chosen area, with your record on each. */
function ConceptSheet({ visible, field, onClose }: { visible: boolean; field: string | undefined; onClose: () => void }) {
  const t = useT();
  const topics = usePracticeTopics(field, visible);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('practice.concept')} subtitle={t('practice.conceptSheetHint')}>
      {topics.isPending ? (
        <RowsSkeleton rows={4} />
      ) : topics.isError ? (
        <ErrorState onRetry={() => void topics.refetch()} />
      ) : !topics.data?.length ? (
        <AppText variant="body" tone="textSecondary" style={styles.sheetEmpty}>
          {t('practice.noConcepts')}
        </AppText>
      ) : (
        topics.data.map((topic, index) => (
          <View key={topic.slug}>
            {index > 0 ? <Divider inset={layout.screenPadding + GLYPH + space.md} /> : null}
            <ConceptChoice
              name={topic.name}
              field={topic.field}
              detail={[
                t(countKey(topic.question_count, 'practice.questionOne', 'practice.questions'), { n: topic.question_count }),
                topic.attempts > 0 ? t('practice.dayScore', { c: topic.correct, t: topic.attempts }) : t('practice.notPractised'),
              ].join(' · ')}
              onPress={() => {
                onClose();
                go.practiceSession({ topic: topic.slug });
              }}
            />
          </View>
        ))
      )}
    </BottomSheet>
  );
}

function ConceptChoice({ name, field, detail, onPress }: { name: string; field: string | null; detail: string; onPress: () => void }) {
  const colors = useColors();
  const area = useArea(field);
  return (
    <Tap feedback="fill" onPress={onPress} style={styles.choice} accessibilityLabel={`${name}. ${detail}`}>
      <AreaGlyph slug={field} size={GLYPH} weight="duotone" color={area.ink} />
      <View style={styles.modeText}>
        <AppText variant="bodyStrong">{name}</AppText>
        <AppText variant="caption" tone="textSecondary">
          {detail}
        </AppText>
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

function SectionHead({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.sectionHead}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {hint ? (
        <AppText variant="label" tone="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const WIDTH = { width: '100%', maxWidth: layout.maxTextWidth + layout.screenPadding * 2, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  shrink: { flexShrink: 1 },
  scroll: { paddingBottom: space.x5 },
  band: { paddingHorizontal: layout.screenPadding, paddingBottom: space.xl, gap: space.lg, borderBottomLeftRadius: radius.sheet, borderBottomRightRadius: radius.sheet, borderBottomWidth: BLOCK.bottom },
  bandHead: { gap: space.xs, ...WIDTH },
  chooser: { flexDirection: 'row', alignItems: 'center', ...WIDTH },
  chooserPick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  numbers: { flexDirection: 'row', alignItems: 'stretch', ...WIDTH },
  number: { flex: 1, gap: space.xxs },
  rule: { width: StyleSheet.hairlineWidth * 2, opacity: 0.18, marginHorizontal: space.md },
  start: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 52, borderRadius: radius.sm, borderBottomWidth: EDGE.bottom, ...WIDTH },
  // Pressed in: the ledge drops to 1 dp and the face moves down inside the same 52 dp footprint.
  startPressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed, height: 52 - (EDGE.bottom - EDGE.pressed) },
  body: { paddingHorizontal: layout.screenPadding, ...WIDTH },
  sectionHead: { paddingTop: space.x3, paddingBottom: space.md, gap: space.xxs },
  panel: { overflow: 'hidden' },
  mode: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.lg, paddingVertical: space.md },
  modeText: { flex: 1, gap: space.xxs },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  sheetEmpty: { paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
});
