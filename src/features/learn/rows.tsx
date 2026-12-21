import { createElement, memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Course, LearnItem, Quiz, Ref } from '@/api/types';
import { useFields } from '@/api/research';
import { useRuleXp } from '@/api/xp';
import { countKey, useLang, useT } from '@/i18n';
import { hostOf } from '@/lib/share';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowUpRight, CaretRight, Check } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { RaisedTap } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { ColorCap } from '@/ui/ColorCap';
import { AreaGlyph, fieldName } from '../fields';
import { ExamStatus, passRule, useExamFacts } from './exam';
import { KindCounts, kindIcon, useKindLine } from './kinds';

/** The mark column of a Learn row: a 24 dp glyph in a 28 dp column. */
const MARK = 28;
/** Where a divider between Learn rows starts: under the text, past the mark. */
export const ROW_TEXT_INSET = layout.screenPadding + MARK + space.md;

/** The most XP one of our courses can pay: each lesson, halfway (2 steps or more) and finishing. */
export function useCourseXp(): (steps: number) => number {
  const xpOf = useRuleXp();
  return (steps) => steps * xpOf('learn_item.completed') + (steps >= 2 ? xpOf('course.halfway') : 0) + (steps > 0 ? xpOf('course.completed') : 0);
}

/**
 * The area's name in its own colour. Takes the area by slug (topics carry only the slug) and
 * names it from the cached list of areas.
 */
export function AreaName({ slug, variant = 'caption', separator }: { slug: string | null | undefined; variant?: 'caption' | 'label'; separator?: boolean }) {
  const lang = useLang();
  const area = useArea(slug);
  const fields = useFields();
  const field: Ref | undefined = fields.data?.find((f) => f.slug === slug);
  if (!slug || !field) return null;
  return (
    <>
      <AppText variant={variant} weight="semibold" style={{ color: area.ink }} numberOfLines={1}>
        {fieldName(field, lang)}
      </AppText>
      {separator ? (
        <AppText variant={variant} tone="textTertiary">
          ·
        </AppText>
      ) : null}
    </>
  );
}

/**
 * A course's or concept's mark: its area's glyph in the area's colour, bare (no tile), so a list
 * mixing areas can be scanned by area before a word is read.
 */
export function AreaMark({ slug, size = 24 }: { slug: string | null | undefined; size?: number }) {
  const area = useArea(slug);
  return (
    <View style={styles.mark}>
      <AreaGlyph slug={slug} size={size} weight="duotone" color={area.ink} />
    </View>
  );
}

/**
 * How far through a course: a 6 dp teal bar with "5 of 12" beside it, or, once finished, a check
 * and "Completed". `onBanner` draws it in white for the ink Continue block.
 */
export function CourseProgress({ reached, total, completed, onBanner }: { reached: number; total: number; completed?: boolean; onBanner?: boolean }) {
  const t = useT();
  const colors = useColors();
  if (completed) {
    return (
      <View style={styles.progress}>
        <Check size={14} weight="bold" color={onBanner ? colors.onBanner : colors.accent} />
        <AppText variant="caption" weight="semibold" style={{ color: onBanner ? colors.onBanner : colors.accent }}>
          {t('learn.completed')}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.progress} accessible accessibilityLabel={t('learn.lessonsDone', { done: reached, total })}>
      <ProgressBar
        value={total ? reached / total : 0}
        color={onBanner ? colors.onBanner : undefined}
        track={onBanner ? colors.bannerTrack : undefined}
        style={styles.progressBar}
      />
      <AppText variant="caption" weight="semibold" style={{ color: onBanner ? colors.onBanner : colors.textSecondary }}>
        {t('learn.stepOf', { n: reached, total })}
      </AppText>
    </View>
  );
}

/**
 * A course, as its own raised sheet: a solid cap of the area's colour runs across its top
 * (ColorCap), and the 3 dp ledge lifts it off the page, so one course never runs into the next (owner,
 * 5 Dec 2026). The title is serif (courses read as editorial content, like papers), with its area
 * mark and name. Ours: the lesson count and what it can pay, then how far you got. Outside: the
 * site it runs on and its XP for finishing. A finished course says so in teal.
 */
export const CourseRow = memo(function CourseRow({ course }: { course: Course }) {
  const t = useT();
  const colors = useColors();
  const courseXp = useCourseXp();
  const xpOf = useRuleXp();
  const outside = !!course.external_url;
  const done = !!course.my_progress?.completed_at;
  const reached = course.my_progress?.last_position ?? 0;
  const started = !outside && !!course.my_progress && reached > 0;
  const reward = outside ? xpOf('external_course.completed') : courseXp(course.item_count);
  const area = useArea(course.field?.slug);

  return (
    <RaisedTap onPress={() => go.course(course.id)} style={styles.sheet} accessibilityLabel={course.title}>
      <ColorCap color={area.solid} />
      <AreaMark slug={course.field?.slug} />
      <View style={styles.text}>
        <AppText variant="paperRow" numberOfLines={2}>
          {course.title}
        </AppText>
        <AreaName slug={course.field?.slug} />
        <View style={styles.meta}>
          {outside ? (
            <>
              <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
                {hostOf(course.external_url!)}
              </AppText>
              <ArrowUpRight size={12} weight="bold" color={colors.textSecondary} />
            </>
          ) : (
            <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
              {t(countKey(course.item_count, 'learn.lessonOne', 'learn.lessonCount'), { n: course.item_count })}
            </AppText>
          )}
          {reward && !done ? (
            <>
              <AppText variant="caption" tone="textTertiary">
                ·
              </AppText>
              <AppText variant="caption" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: colors.highlightText }]}>
                {outside ? t('xp.gained', { n: reward }) : t('learn.upToXp', { n: reward })}
              </AppText>
            </>
          ) : null}
        </View>
        {done || started ? <CourseProgress reached={reached} total={course.item_count} completed={done} /> : null}
      </View>
      <CaretRight size={16} color={colors.textTertiary} style={styles.chevron} />
    </RaisedTap>
  );
});

/** A concept that has lessons, with the kinds of lesson it holds, counted. */
export interface Concept {
  slug: string | null;
  name: string;
  field: string | null;
  counts: Record<string, number>;
}

/**
 * A concept: the same sheet and anatomy as a course (colour cap, mark, name, area) so Courses and
 * Concepts read as one family, but a plain sans name and glyph counts instead of progress. Opens
 * the topic.
 */
export const ConceptRow = memo(function ConceptRow({ concept }: { concept: Concept }) {
  const colors = useColors();
  const area = useArea(concept.field);
  return (
    <RaisedTap onPress={() => go.topic(concept.slug!)} style={styles.sheet} accessibilityLabel={concept.name}>
      <ColorCap color={area.solid} />
      <AreaMark slug={concept.field} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {concept.name}
        </AppText>
        <AreaName slug={concept.field} />
        <View style={styles.counts}>
          <KindCounts counts={concept.counts} />
        </View>
      </View>
      <CaretRight size={16} color={colors.textTertiary} style={styles.chevron} />
    </RaisedTap>
  );
});

/** A lesson outside a course (a concept's lessons, search): its kind glyph, title, kind and length. */
export const LessonRow = memo(function LessonRow({ item, done }: { item: Pick<LearnItem, 'id' | 'title' | 'kind' | 'duration_seconds'>; done?: boolean }) {
  const t = useT();
  const colors = useColors();
  const kindLine = useKindLine();
  return (
    <Tap feedback="fill" onPress={() => go.lesson(item.id)} style={styles.lesson} accessibilityState={{ checked: !!done }}>
      <View style={styles.mark}>
        {createElement(kindIcon(item.kind), { size: 22, color: colors.textSecondary })}
      </View>
      <View style={styles.text}>
        <AppText variant="body" weight="semibold" numberOfLines={2}>
          {item.title}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {kindLine(item)}
        </AppText>
      </View>
      {done ? (
        <View accessible accessibilityLabel={t('learn.done')}>
          <Check size={18} weight="bold" color={colors.accent} />
        </View>
      ) : (
        <CaretRight size={16} color={colors.textTertiary} />
      )}
    </Tap>
  );
});

/**
 * An exam: a course's exam or a concept exam. Its area's glyph, then the course's title (serif, as
 * every course title is) or the concept exam's own, the facts ("10 questions · 10 min · Pass 70%")
 * and your record: passed, your best short of the mark, or, before a first try at a course exam,
 * what passing pays. Take or Retake on the right, in Practice's yellow-family text. A tap opens the
 * exam's page (what it asks and the rules), never the exam itself.
 */
export const ExamRow = memo(function ExamRow({ quiz }: { quiz: Quiz }) {
  const t = useT();
  const colors = useColors();
  const facts = useExamFacts();
  const xpOf = useRuleXp();
  const course = quiz.kind === 'course' ? quiz.course : null;
  const rule = passRule(quiz.kind);
  const reward = rule ? xpOf(rule) : 0;
  const action = quiz.my_best ? t('exam.retakeShort') : t('exam.takeShort');
  const title = course ? course.title : quiz.title;
  return (
    <Tap feedback="fill" onPress={() => go.exam(quiz.id)} style={styles.item} accessibilityLabel={`${title}. ${facts(quiz)}. ${action}`}>
      <AreaMark slug={course ? course.field : quiz.topic?.field} />
      <View style={styles.text}>
        <AppText variant={course ? 'paperRow' : 'bodyStrong'} numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {facts(quiz)}
        </AppText>
        {quiz.my_best || !reward ? (
          <ExamStatus best={quiz.my_best} />
        ) : (
          <AppText variant="caption" weight="semibold" style={{ color: colors.highlightText }}>
            {t('exam.passPays', { n: reward })}
          </AppText>
        )}
      </View>
      <View style={styles.action}>
        <AppText variant="label" weight="semibold" style={{ color: colors.practiceText }}>
          {action}
        </AppText>
        <CaretRight size={14} weight="bold" color={colors.practiceText} />
      </View>
    </Tap>
  );
});

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
  // A course or concept sheet: inset from the screen edge, the colour cap clipped to its corners.
  sheet: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingLeft: space.md, paddingRight: space.lg, paddingVertical: space.lg, overflow: 'hidden' },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 60 },
  mark: { width: MARK, alignItems: 'center' },
  text: { flex: 1, gap: space.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  counts: { marginTop: space.xxs },
  shrink: { flexShrink: 1 },
  chevron: { alignSelf: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, alignSelf: 'center', minHeight: 44 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs, maxWidth: 260 },
  progressBar: { flex: 1 },
});
