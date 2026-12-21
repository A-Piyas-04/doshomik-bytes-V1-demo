import { StyleSheet, View } from 'react-native';
import type { LearnItemDetail } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowLeft, ArrowRight, BookOpen, Check } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { LessonTypeIndicator, minutesOf } from './kinds';

/**
 * The top of every lesson, whatever its kind: the concept (in its area's colour, opens the topic)
 * with the kind of lesson across from it, the title in serif, then where it sits in the course
 * ("Lesson 5 of 12") and whether you've done it. Video, note, picture, interactive and diagram
 * lessons all start the same way, so they read as one system.
 */
export function LessonHeader({ item, position }: { item: LearnItemDetail; position?: { step: number; total: number } }) {
  const t = useT();
  const colors = useColors();
  const area = useArea(item.topic?.field);
  const where = position ? t('learn.lessonOf', { n: position.step, total: position.total }) : null;
  return (
    <View style={styles.head}>
      <View style={styles.topRow}>
        {item.topic ? (
          <Tap onPress={() => go.topic(item.topic!.slug)} hitSlop={8} style={styles.topic}>
            <AppText variant="label" weight="semibold" style={{ color: area.ink }} numberOfLines={1}>
              {item.topic.name}
            </AppText>
          </Tap>
        ) : (
          <View style={styles.topic} />
        )}
        <LessonTypeIndicator kind={item.kind} extra={minutesOf(item, t)} />
      </View>
      <AppText variant="paperTitle" accessibilityRole="header">
        {item.title}
      </AppText>
      {where || item.completed_by_me ? (
        <View style={styles.status}>
          {where ? (
            <AppText variant="caption" weight="medium" tone="textSecondary">
              {where}
            </AppText>
          ) : null}
          {where && item.completed_by_me ? (
            <AppText variant="caption" tone="textTertiary">
              ·
            </AppText>
          ) : null}
          {item.completed_by_me ? (
            <View style={styles.doneMark}>
              <Check size={12} weight="bold" color={colors.accent} />
              <AppText variant="caption" weight="semibold" tone="accent">
                {t('learn.done')}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The quiet end of a lesson's text: a short rule either side of a book glyph. It tells the reader
 * there is nothing more to scroll for, so the next move is the bar below.
 */
export function EndMark() {
  const colors = useColors();
  return (
    <View style={styles.end} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.endRule, { backgroundColor: colors.border }]} />
      <BookOpen size={16} color={colors.textTertiary} />
      <View style={[styles.endRule, { backgroundColor: colors.border }]} />
    </View>
  );
}

/**
 * Moving through a course from a lesson: how much of the course is done ("7 of 12 lessons done",
 * the share in teal) over a bar, the same figure the Continue card shows, then Previous (quiet)
 * and Next lesson (the one primary, twice as wide). Which lesson this is sits in the header, so
 * the two never repeat each other. Both buttons are 44 dp with the same radius; on the last step
 * Next becomes Finish course.
 */
export function LessonNavigation({
  step,
  total,
  done,
  saving,
  quizNext,
  onPrevious,
  onNext,
}: {
  step: number;
  total: number;
  /** Lessons done in this course (its saved position). */
  done: number;
  saving: boolean;
  /** Set when Next leads into this chapter's quiz: the button's label ("Chapter 2 quiz"). */
  quizNext?: string;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const t = useT();
  const last = step >= total;
  const share = Math.min(done, total) / Math.max(total, 1);
  return (
    <View style={styles.nav}>
      <View style={styles.navLine}>
        <AppText variant="caption" weight="semibold" tone="textSecondary">
          {t('learn.lessonsDone', { done: Math.min(done, total), total })}
        </AppText>
        <AppText variant="mono" weight="semibold" tone="accent">{`${Math.round(share * 100)}%`}</AppText>
      </View>
      <ProgressBar value={share} />
      <View style={styles.buttons}>
        <Button label={t('common.previous')} icon={ArrowLeft} kind="secondary" disabled={step <= 1} onPress={onPrevious} style={styles.previous} />
        <Button
          kind={quizNext ? 'practice' : undefined}
          label={quizNext ?? (last ? t('learn.finish') : t('learn.nextLesson'))}
          trailingIcon={quizNext ? ArrowRight : last ? Check : ArrowRight}
          loading={saving}
          onPress={onNext}
          style={styles.next}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.xl, gap: space.sm, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xxs },
  topic: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  doneMark: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  end: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md, paddingTop: space.x3 },
  endRule: { width: space.xxl, height: StyleSheet.hairlineWidth },
  nav: { gap: space.sm },
  navLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  previous: { flex: 1 },
  next: { flex: 2 },
});
