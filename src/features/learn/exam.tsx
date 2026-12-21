import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Quiz, QuizBest, QuizKind } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { countKey, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowRight, Check, Exam, Question } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { Rail, type Segment } from './journey';

// Course exams and concept exams (5 Dec 2026): the pieces every exam surface shares. An exam is a
// quiz with a pass mark and, for course exams, usually a time limit (docs/frontend-implementation-
// notes.md §15). Practice's yellow marks what is about an exam; teal stays for "passed" (progress
// done), gold for XP.

/** The XP rule that passing pays: a course exam's or a chapter quiz's. Passing a concept exam pays none of its own. */
export const passRule = (kind: QuizKind): string | null =>
  kind === 'course' ? 'course_exam.passed' : kind === 'chapter' ? 'chapter_quiz.passed' : null;

/** Whole minutes for a time limit, rounded up: "10 min". */
export const limitMinutes = (seconds: number) => Math.ceil(seconds / 60);

/** "10 questions · 10 min · Pass 70%" (or "No time limit"). */
export function useExamFacts(): (quiz: Pick<Quiz, 'question_count' | 'time_limit_seconds' | 'pass_percent'>) => string {
  const t = useT();
  return (quiz) =>
    [
      t(countKey(quiz.question_count, 'practice.questionOne', 'practice.questions'), { n: quiz.question_count }),
      quiz.time_limit_seconds ? t('exam.minutes', { n: limitMinutes(quiz.time_limit_seconds) }) : t('exam.untimed'),
      t('exam.passAt', { n: quiz.pass_percent }),
    ].join(' · ');
}

/**
 * Your record on an exam, in one line: a teal check and "Passed · 9/10" once passed, "Best 6/10 ·
 * not passed yet" after tries that fell short, or "Not taken yet" in tertiary.
 */
export function ExamStatus({ best, variant = 'caption' }: { best: QuizBest | null; variant?: 'caption' | 'label' }) {
  const t = useT();
  const colors = useColors();
  if (!best) {
    return (
      <AppText variant={variant} weight="medium" tone="textTertiary">
        {t('exam.notTaken')}
      </AppText>
    );
  }
  if (best.passed) {
    return (
      <View style={styles.status}>
        <Check size={variant === 'label' ? 14 : 12} weight="bold" color={colors.accent} />
        <AppText variant={variant} weight="semibold" tone="accent">
          {t('exam.passedScore', { c: best.correct, t: best.total })}
        </AppText>
      </View>
    );
  }
  return (
    <AppText variant={variant} weight="semibold" tone="textSecondary">
      {t('exam.bestNotPassed', { c: best.correct, t: best.total })}
    </AppText>
  );
}

/**
 * A score against the pass mark: the bar fills to the share right (teal once passed, grey short of
 * it), and an ink tick stands at the pass mark with "Pass 70%" under it, so how near you came reads
 * at a glance. `from` animates the fill (results count up from 0).
 */
export function ScoreBar({ share, passPercent, passed, from, delay }: { share: number; passPercent: number; passed: boolean; from?: number; delay?: number }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.scoreBar} accessible accessibilityLabel={`${Math.round(share * 100)}%. ${t('exam.passAt', { n: passPercent })}`}>
      <ProgressBar value={share} from={from} delay={delay} height={8} color={passed ? colors.accent : colors.textTertiary} />
      <View style={[styles.tick, { left: `${passPercent}%`, backgroundColor: colors.text }]} />
      <AppText
        variant="micro"
        tone="textSecondary"
        style={[styles.tickLabel, passPercent > 80 ? { right: `${100 - passPercent}%` } : { left: `${passPercent}%` }]}
      >
        {t('exam.passAt', { n: passPercent })}
      </AppText>
    </View>
  );
}

const RAIL = 24;

/**
 * The course's exam, alone in its own yellow-rimmed card under the chapters (CourseScreen). The
 * marker is a square like a step's, in Practice's yellow: outlined with the exam glyph until the
 * course is done, then filled (it is what comes next), and filled with a check once passed. Below
 * the title, the facts, then your record or what passing pays.
 */
export const ExamStop = memo(function ExamStop({ exam, courseDone, onPress }: { exam: Quiz; courseDone: boolean; onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const facts = useExamFacts();
  const xpOf = useRuleXp();
  const passed = !!exam.my_best?.passed;
  const next = courseDone && !passed;
  const reward = xpOf('course_exam.passed');

  return (
    <Tap
      feedback="fill"
      onPress={onPress}
      accessibilityLabel={`${t('exam.courseExam')}. ${facts(exam)}`}
      accessibilityState={{ checked: passed }}
      style={styles.stop}
    >
      <View style={styles.rail}>
        <View
          style={[
            styles.marker,
            passed || next ? { backgroundColor: colors.practice, borderColor: colors.practice } : { backgroundColor: colors.surface, borderColor: colors.practiceDeep },
          ]}
        >
          {passed ? (
            <Check size={14} weight="bold" color={colors.onPractice} />
          ) : (
            <Exam size={14} weight="bold" color={next ? colors.onPractice : colors.practiceText} />
          )}
        </View>
      </View>
      <View style={styles.text}>
        <AppText variant="body" weight="bold">
          {t('exam.courseExam')}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {facts(exam)}
        </AppText>
        {exam.my_best || !reward ? (
          <ExamStatus best={exam.my_best} />
        ) : (
          <AppText variant="caption" weight="semibold" style={{ color: colors.highlightText }}>
            {t('exam.passPays', { n: reward })}
          </AppText>
        )}
      </View>
      <View style={styles.trailing}>
        <AppText variant="label" weight="semibold" style={{ color: colors.practiceText }}>
          {exam.my_best ? t('exam.retakeShort') : t('exam.takeShort')}
        </AppText>
        <ArrowRight size={14} weight="bold" color={colors.practiceText} />
      </View>
    </Tap>
  );
});

/**
 * A chapter's quiz, the last stop in its chapter's card, on the same rail as the steps. The marker
 * is a step's square in Practice's yellow: outlined with a question mark ahead of you, filled once
 * the chapter's steps are done (it is what comes next), and filled with a check once passed. No row
 * wash (owner, 14 Dec 2026). Under "Chapter 2 quiz",
 * the facts (the time only when timed), then your record or what passing pays. A tap opens the
 * quiz's page (what it asks, the rules, your attempts) with Start at its foot.
 */
export const ChapterQuizStop = memo(function ChapterQuizStop({
  quiz,
  n,
  chapterDone,
  above,
  below,
  onPress,
}: {
  quiz: Quiz;
  n: number;
  chapterDone: boolean;
  above: Segment;
  below: Segment;
  onPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const xpOf = useRuleXp();
  const passed = !!quiz.my_best?.passed;
  const next = chapterDone && !passed;
  const reward = xpOf('chapter_quiz.passed');
  const label = t('quiz.chapterQuizN', { n });
  const facts = [
    t(countKey(quiz.question_count, 'practice.questionOne', 'practice.questions'), { n: quiz.question_count }),
    quiz.time_limit_seconds ? t('exam.minutes', { n: limitMinutes(quiz.time_limit_seconds) }) : null,
    t('exam.passAt', { n: quiz.pass_percent }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Tap
      feedback="fill"
      onPress={onPress}
      accessibilityLabel={`${label}. ${facts}`}
      accessibilityState={{ checked: passed }}
      style={styles.quizStop}
    >
      <Rail above={above} below={below}>
        <View
          style={[
            styles.marker,
            passed || next ? { backgroundColor: colors.practice, borderColor: colors.practice } : { backgroundColor: colors.surface, borderColor: colors.practiceDeep },
          ]}
        >
          {passed ? (
            <Check size={14} weight="bold" color={colors.onPractice} />
          ) : (
            <Question size={14} weight="bold" color={next ? colors.onPractice : colors.practiceText} />
          )}
        </View>
      </Rail>
      <View style={styles.text}>
        <AppText variant="body" weight="bold">
          {label}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {facts}
        </AppText>
        {quiz.my_best || !reward ? (
          <ExamStatus best={quiz.my_best} />
        ) : (
          <AppText variant="caption" weight="semibold" style={{ color: colors.highlightText }}>
            {t('exam.passPays', { n: reward })}
          </AppText>
        )}
      </View>
      <View style={styles.trailing}>
        <AppText variant="label" weight="semibold" style={{ color: colors.practiceText }}>
          {quiz.my_best ? t('exam.retakeShort') : t('exam.takeShort')}
        </AppText>
        <ArrowRight size={14} weight="bold" color={colors.practiceText} />
      </View>
    </Tap>
  );
});

const styles = StyleSheet.create({
  quizStop: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 72 },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  // Room under the bar for the pass-mark label.
  scoreBar: { paddingTop: space.xs, paddingBottom: space.lg + space.xxs, justifyContent: 'center' },
  tick: { position: 'absolute', top: 0, width: 2, height: 16, marginLeft: -1, borderRadius: 1 },
  tickLabel: { position: 'absolute', bottom: 0, marginLeft: -2 },
  stop: { flexDirection: 'row', alignItems: 'stretch', gap: space.md, paddingHorizontal: space.lg, minHeight: 76 },
  rail: { width: RAIL, alignItems: 'center', justifyContent: 'center' },
  marker: { width: RAIL, height: RAIL, borderRadius: radius.xs, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, justifyContent: 'center', gap: space.xxs, paddingVertical: space.md },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
});
