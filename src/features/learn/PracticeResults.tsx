import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MyXp, Question, QuizRunResult, TopicRef } from '@/api/types';
import { useMyXp } from '@/api/xp';
import { countKey, useT, type MessageKey } from '@/i18n';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ArrowCounterClockwise, CaretDown, CaretRight, CaretUp, CheckCircle, Minus, XCircle } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Raised } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Tap } from '@/ui/Tap';
import { useCountUp } from '@/ui/useCountUp';
import { AreaGlyph } from '../fields';
import { Emblem } from '../xp/Emblem';
import { ScoreBar } from './exam';
import type { SessionAnswer } from './PracticeSession';
import { Reveal } from '@/ui/Reveal';

/** What the results say about a score: honest, never gushing, and always pointing somewhere next. */
function verdict(share: number): { head: MessageKey; body: MessageKey } {
  if (share >= 1) return { head: 'practice.resultPerfect', body: 'practice.resultPerfectBody' };
  if (share >= 0.8) return { head: 'practice.resultStrong', body: 'practice.resultStrongBody' };
  if (share >= 0.5) return { head: 'practice.resultSteady', body: 'practice.resultSteadyBody' };
  return { head: 'practice.resultTough', body: 'practice.resultToughBody' };
}

/**
 * The end of a session. "Session complete", the score counting up, right and to-review counted,
 * and a line that fits the score. Then what it paid and where that leaves your level (the bar
 * fills from where the session began), the concepts worth revisiting (from the questions you
 * missed), and every answer, folded away until asked for. The footer leads with Review mistakes
 * when there are any, else Practise again.
 *
 * The score and the level each sit on a raised panel, like every block on the page (owner, 5 Dec
 * 2026: one depth language everywhere).
 *
 * An exam (`run` is set) ends the same way, but says passed or not against the pass mark, draws
 * the score against it (the tick on the bar), and opens every answer with its explanation, since
 * the answers weren't checked one by one. Short of the pass mark with nothing missed to review
 * (the clock ran out first), the lead action retakes the exam; a passed exam ends on Done.
 */
export function PracticeResults({
  title,
  questions,
  answers,
  run,
  chapterQuiz = false,
  sessionXp,
  startXp,
  onAgain,
}: {
  title: string;
  questions: Question[];
  answers: (SessionAnswer | null)[];
  run: QuizRunResult | null;
  /** The run was a chapter quiz: worded as a quiz, not an exam. */
  chapterQuiz?: boolean;
  sessionXp: number;
  startXp: MyXp | null;
  onAgain?: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const exam = !!run;
  const [showAll, setShowAll] = useState(exam);
  const correct = run ? run.correct_count : answers.filter((a) => a?.result.correct).length;
  const total = run ? run.question_count : questions.length;
  const review = Math.max(0, total - correct);
  const shown = useCountUp(correct, { from: 0, duration: 700, delay: 200 });
  const share = total ? correct / total : 0;
  const { head, body } = verdict(share);
  const missed = questions.filter((_, i) => answers[i] && !answers[i]!.result.correct);
  const revisit = conceptsOf(missed);
  // A passed exam ends on Done; retaking it is on the exam's page.
  const again = run?.passed ? undefined : onAgain;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={title} leading="close" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Animated.View entering={FadeIn.duration(220)} style={styles.scoreWrap}>
          <Raised style={styles.score}>
            <AppText variant="label" weight="semibold" tone="textSecondary">
              {exam ? t(chapterQuiz ? 'quiz.complete' : 'exam.complete') : t('practice.sessionComplete')}
            </AppText>
            <View style={styles.figure} accessible accessibilityLabel={t('practice.score', { c: correct, t: total })}>
              <AppText variant="stat">{shown}</AppText>
              <AppText variant="title" tone="textSecondary">{`/ ${total}`}</AppText>
            </View>
            <AppText variant="bodyStrong">{t('practice.tally', { right: correct, review })}</AppText>
            {run ? (
              <>
                <View style={styles.scoreBar}>
                  <ScoreBar share={share} passPercent={run.pass_percent} passed={run.passed} from={0} delay={200} />
                </View>
                <View style={styles.examVerdict}>
                  {run.passed ? <CheckCircle size={24} weight="fill" color={colors.accent} /> : null}
                  <AppText variant="headline" accessibilityRole="header" style={styles.flex}>
                    {run.passed ? t('exam.resultPassed') : t('exam.resultNotPassed')}
                  </AppText>
                </View>
                <AppText variant="reading" tone="textSecondary">
                  {t(run.passed ? 'exam.resultPassedBody' : 'exam.resultNotPassedBody', { got: Math.round(share * 100), need: run.pass_percent })}
                </AppText>
              </>
            ) : (
              <>
                <ProgressBar value={share} from={0} delay={200} style={styles.scoreBar} />
                <AppText variant="headline" accessibilityRole="header" style={styles.verdict}>
                  {t(head)}
                </AppText>
                <AppText variant="reading" tone="textSecondary">
                  {t(body)}
                </AppText>
              </>
            )}
          </Raised>
        </Animated.View>

        <LevelLine sessionXp={sessionXp} startXp={startXp} />

        {revisit.length ? (
          <Animated.View entering={FadeInDown.delay(150).duration(220)} style={styles.section}>
            <AppText variant="title" accessibilityRole="header">
              {t('practice.worthRevisiting')}
            </AppText>
            <AppText variant="label" tone="textSecondary">
              {t('practice.worthRevisitingHint')}
            </AppText>
            <Raised style={styles.panel}>
              {revisit.map(({ topic, missed: n }, i) => (
                <View key={topic.slug}>
                  {i > 0 ? <Divider inset={space.lg + 22 + space.md} /> : null}
                  <RevisitRow topic={topic} missed={n} />
                </View>
              ))}
            </Raised>
          </Animated.View>
        ) : null}

        <View style={styles.section}>
          <Tap
            onPress={() => setShowAll((v) => !v)}
            style={styles.toggle}
            accessibilityState={{ expanded: showAll }}
            accessibilityLabel={t('practice.viewAnswers', { n: questions.length })}
          >
            <AppText variant="title" style={styles.flex}>
              {t('practice.viewAnswers', { n: questions.length })}
            </AppText>
            {showAll ? <CaretUp size={18} weight="bold" color={colors.textSecondary} /> : <CaretDown size={18} weight="bold" color={colors.textSecondary} />}
          </Tap>
          {/* Opens and closes by height, so the answers never pop in or vanish. */}
          <Reveal open={showAll}>
              <Raised style={styles.panel}>
                {questions.map((question, i) => (
                  <View key={question.id}>
                    {i > 0 ? <Divider inset={space.lg + 22 + space.md} /> : null}
                    <AnswerLine question={question} answer={answers[i] ?? null} explain={exam} />
                  </View>
                ))}
              </Raised>
          </Reveal>
        </View>
      </ScrollView>
      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        {missed.length ? (
          <Button
            size="lg"
            kind="practice"
            label={t('practice.reviewMistakes')}
            icon={ArrowCounterClockwise}
            style={styles.flex}
            onPress={() => go.practiceSession({ ids: missed.map((q) => q.id) }, true)}
          />
        ) : again ? (
          <Button size="lg" kind="practice" label={exam ? t(chapterQuiz ? 'quiz.retake' : 'exam.retake') : t('practice.again')} style={styles.flex} onPress={again} />
        ) : null}
        <Button size="lg" label={t('common.done')} kind={missed.length || again ? 'secondary' : 'practice'} style={styles.flex} onPress={() => router.back()} />
      </View>
    </View>
  );
}

/** The concepts behind the missed questions, most missed first. */
function conceptsOf(missed: Question[]): { topic: TopicRef; missed: number }[] {
  const byConcept = new Map<string, { topic: TopicRef; missed: number }>();
  for (const question of missed) {
    if (!question.topic) continue;
    const entry = byConcept.get(question.topic.slug) ?? { topic: question.topic, missed: 0 };
    entry.missed += 1;
    byConcept.set(question.topic.slug, entry);
  }
  return [...byConcept.values()].sort((a, b) => b.missed - a.missed).slice(0, 4);
}

/** XP from this session in gold, then the level bar filling from where the session started. */
function LevelLine({ sessionXp, startXp }: { sessionXp: number; startXp: MyXp | null }) {
  const t = useT();
  const colors = useColors();
  const xp = useMyXp();
  if (!xp.data) return null;
  const level = xp.data.level;
  const from = startXp && startXp.level.level === level.level ? startXp.progress : 0;
  return (
    <Animated.View entering={FadeInDown.delay(80).duration(220)} style={styles.levelWrap}>
      <Raised style={styles.level}>
        <Emblem slug={level.title.slug} level={level.level} size={44} />
        <View style={styles.levelBody}>
          <View style={styles.levelLine}>
            <AppText variant="bodyStrong" style={{ color: colors.highlightText }}>
              {sessionXp > 0 ? t('practice.xpEarned', { n: sessionXp }) : t('xp.levelN', { n: level.level })}
            </AppText>
            <AppText variant="label" tone="textSecondary" numberOfLines={1} style={styles.flexText}>
              {xp.data.next_level ? t('xp.toNext', { n: xp.data.next_level.xp_to_go, level: xp.data.next_level.level }) : t('xp.topLevel')}
            </AppText>
          </View>
          <ProgressBar value={xp.data.progress} from={from} delay={300} color={colors.highlight} />
        </View>
      </Raised>
    </Animated.View>
  );
}

/** A concept to look at again: its glyph in its area's colour, its name, how many were missed. */
function RevisitRow({ topic, missed }: { topic: TopicRef; missed: number }) {
  const t = useT();
  const colors = useColors();
  const area = useArea(topic.field);
  return (
    <Tap feedback="fill" onPress={() => go.topic(topic.slug)} style={styles.row} accessibilityLabel={`${topic.name}, ${t(countKey(missed, 'practice.missedOne', 'practice.missed'), { n: missed })}`}>
      <AreaGlyph slug={topic.field} size={22} weight="duotone" color={area.ink} />
      <View style={styles.rowText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {topic.name}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {t(countKey(missed, 'practice.missedOne', 'practice.missed'), { n: missed })}
        </AppText>
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

/**
 * One question of the session: right, missed or skipped, what you said and, if missed, the answer.
 * `explain` adds why the answer is right under a miss (exams, where nothing was explained as you went).
 */
function AnswerLine({ question, answer, explain }: { question: Question; answer: SessionAnswer | null; explain?: boolean }) {
  const t = useT();
  const colors = useColors();
  const right = answer?.result.correct;
  return (
    <View style={styles.row}>
      {!answer ? (
        <View accessible accessibilityLabel={t('practice.unanswered')}>
          <Minus size={22} color={colors.textTertiary} />
        </View>
      ) : (
        <View accessible accessibilityLabel={right ? t('practice.right') : t('practice.incorrect')}>
          {right ? <CheckCircle size={22} weight="fill" color={colors.accent} /> : <XCircle size={22} weight="fill" color={colors.danger} />}
        </View>
      )}
      <View style={styles.rowText}>
        <AppText variant="body" weight="medium">
          {question.prompt}
        </AppText>
        {answer ? (
          <AppText variant="caption" tone="textSecondary">
            {t('practice.youAnswered', { a: answer.given })}
          </AppText>
        ) : null}
        {answer && !right ? (
          <AppText variant="caption" weight="semibold" tone="accent">
            {`${t('practice.correctAnswer')}: ${answer.result.correct_answer}`}
          </AppText>
        ) : null}
        {explain && answer && !right && answer.result.explanation ? (
          <AppText variant="caption" tone="textSecondary">
            {answer.result.explanation}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  flexText: { flexShrink: 1 },
  scroll: { paddingBottom: space.x4, width: '100%', maxWidth: layout.maxTextWidth, alignSelf: 'center' },
  scoreWrap: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl },
  score: { padding: space.lg, gap: space.xs },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, marginTop: space.xs },
  scoreBar: { marginTop: space.sm, marginBottom: space.md },
  verdict: { marginTop: space.xs },
  examVerdict: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  levelWrap: { paddingHorizontal: layout.screenPadding, paddingTop: space.md },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  levelBody: { flex: 1, gap: space.sm },
  levelLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  section: { paddingHorizontal: layout.screenPadding, paddingTop: space.x3, gap: space.xs },
  panel: { marginTop: space.sm, overflow: 'hidden' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  rowText: { flex: 1, gap: space.xxs },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
