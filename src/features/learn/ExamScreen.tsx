import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuiz, useQuizAttempts } from '@/api/learn';
import type { QuizAttempt, QuizDetail } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { countKey, shortDate, useLang, useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { ArrowRight, CaretRight, CheckCircle, Exam, MinusCircle, Question } from '@/ui/icons';
import { block, Raised, RaisedTap } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { ColorCap } from '@/ui/ColorCap';
import { useArea } from '@/theme/area';
import { limitMinutes, passRule, ScoreBar } from './exam';
import { AreaMark } from './rows';

/**
 * An exam or a chapter quiz before you take it, reached from the course page or from Practice. A
 * chapter quiz reads as a quiz ("Start the quiz") and leads back to its course; the rest is the
 * same. One yellow block on its ledge says what it is: the kind, the course (or the concept exam's
 * or chapter quiz's title, with the chapter quiz's course under it), and three figures:
 * questions, time and the pass mark. Under it, each part on its own raised panel under a heading on
 * the page: your best run against the pass mark, the rules in plain sentences, your past attempts;
 * then the way back to what it tests, as a sheet capped in its area's colour. The footer starts the
 * exam (or retakes it).
 */
export function ExamScreen({ id }: { id: string }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const quiz = useQuiz(id);

  if (quiz.isPending || quiz.isError || !quiz.data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        {quiz.isPending ? <RowsSkeleton rows={4} /> : <ErrorState onRetry={() => void quiz.refetch()} />}
      </View>
    );
  }

  const exam = quiz.data;
  const empty = exam.question_count === 0;
  const chapter = exam.kind === 'chapter';
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Lead exam={exam} />
        <Record exam={exam} />
        <Rules exam={exam} />
        <Attempts id={exam.id} />
        <Source exam={exam} />
      </ScrollView>
      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <Button
          kind="practice"
          size="lg"
          block
          icon={chapter ? Question : Exam}
          disabled={empty}
          label={empty ? t('exam.noQuestions') : exam.my_best ? t(chapter ? 'quiz.retake' : 'exam.retake') : t(chapter ? 'quiz.start' : 'exam.start')}
          onPress={() => go.practiceSession({ quiz: exam.id })}
        />
      </View>
    </View>
  );
}

/** The yellow block on its ledge: kind, title, and the three figures with hairlines between them. */
function Lead({ exam }: { exam: QuizDetail }) {
  const t = useT();
  const colors = useColors();
  const ink = { color: colors.onPractice };
  const course = exam.kind === 'course' ? exam.course : null;
  const chapter = exam.kind === 'chapter';
  const minutes = exam.time_limit_seconds ? limitMinutes(exam.time_limit_seconds) : null;
  return (
    <View style={[styles.lead, block(colors.practice, colors.practiceEdge)]}>
      <View style={styles.leadHead}>
        <AppText variant="label" weight="semibold" style={ink}>
          {course ? t('exam.courseExam') : chapter ? t('quiz.chapterQuiz') : t('exam.conceptExam')}
        </AppText>
        <AppText variant="paperTitle" style={ink} accessibilityRole="header">
          {course ? course.title : exam.title}
        </AppText>
        {chapter && exam.course ? (
          // A chapter quiz names the course it belongs to.
          <AppText variant="label" weight="medium" style={ink}>
            {exam.course.title}
          </AppText>
        ) : !course && exam.topic ? (
          <AppText variant="label" weight="medium" style={ink}>
            {exam.topic.name}
          </AppText>
        ) : null}
      </View>
      <View style={styles.figures}>
        <Figure value={String(exam.question_count)} label={t(countKey(exam.question_count, 'exam.factQuestion', 'exam.factQuestions'))} />
        <View style={[styles.rule, { backgroundColor: colors.onPractice }]} />
        <Figure value={minutes ? t('exam.minutes', { n: minutes }) : t('exam.factNone')} label={t('exam.factTime')} />
        <View style={[styles.rule, { backgroundColor: colors.onPractice }]} />
        <Figure value={`${exam.pass_percent}%`} label={t('exam.factPass')} />
      </View>
    </View>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  const colors = useColors();
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${value} ${label}`}>
      <AppText variant="headline" style={{ color: colors.onPractice }} numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="caption" weight="medium" style={{ color: colors.onPractice }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

/** Your best run against the pass mark, or, before any, what passing is worth. */
function Record({ exam }: { exam: QuizDetail }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const xpOf = useRuleXp();
  const best = exam.my_best;
  const rule = passRule(exam.kind);
  const reward = rule ? xpOf(rule) : 0;
  const chapter = exam.kind === 'chapter';
  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header">
        {t('exam.yourBest')}
      </AppText>
      <Raised style={styles.card}>
        {best ? (
          <>
            <View style={styles.bestLine}>
              <AppText variant="headline">{`${best.correct}/${best.total}`}</AppText>
              {best.passed ? (
                <View style={styles.passed}>
                  <CheckCircle size={16} weight="fill" color={colors.accent} />
                  <AppText variant="label" weight="semibold" tone="accent">
                    {t('exam.passed')}
                  </AppText>
                </View>
              ) : (
                <AppText variant="label" weight="semibold" tone="textSecondary">
                  {t('exam.notPassed')}
                </AppText>
              )}
              <AppText variant="caption" tone="textTertiary" style={styles.bestDate}>
                {shortDate(best.finished_at, lang)}
              </AppText>
            </View>
            <ScoreBar share={best.total ? best.correct / best.total : 0} passPercent={exam.pass_percent} passed={best.passed} />
          </>
        ) : (
          <AppText variant="body" tone="textSecondary">
            {chapter
              ? reward
                ? t('quiz.firstTryPays', { n: reward })
                : t('quiz.firstTry')
              : reward
                ? t('exam.firstTryCourse', { n: reward })
                : t('exam.firstTry')}
          </AppText>
        )}
        {best && !best.passed && reward ? (
          <AppText variant="label" weight="semibold" style={{ color: colors.highlightText }}>
            {t('exam.passPays', { n: reward })}
          </AppText>
        ) : null}
      </Raised>
    </View>
  );
}

/** How the exam works, as plain sentences: checked at the end, the clock, the pass mark, final answers. */
function Rules({ exam }: { exam: QuizDetail }) {
  const t = useT();
  const colors = useColors();
  const lines = [
    t('exam.ruleChecked'),
    exam.time_limit_seconds ? t('exam.ruleTimed', { n: limitMinutes(exam.time_limit_seconds) }) : t('exam.ruleUntimed'),
    t('exam.rulePass', { n: exam.pass_percent }),
    t(exam.kind === 'chapter' ? 'quiz.ruleFinal' : 'exam.ruleFinal'),
  ];
  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header">
        {t('exam.howItWorks')}
      </AppText>
      <Raised style={styles.card}>
        {lines.map((line) => (
          <View key={line} style={styles.ruleLine}>
            <View style={[styles.bullet, { backgroundColor: colors.practiceDeep }]} />
            <AppText variant="reading" style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
      </Raised>
    </View>
  );
}

/** Your finished attempts, newest first (the first ten): when, the score, and passed or not. */
function Attempts({ id }: { id: string }) {
  const t = useT();
  const attempts = useQuizAttempts(id);
  if (!attempts.items.length) return null;
  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header">
        {t('exam.attempts')}
      </AppText>
      <Raised style={styles.panel}>
        {attempts.items.map((attempt, index) => (
          <View key={attempt.id}>
            {index > 0 ? <Divider inset={space.lg + 20 + space.md} /> : null}
            <AttemptRow attempt={attempt} />
          </View>
        ))}
      </Raised>
    </View>
  );
}

function AttemptRow({ attempt }: { attempt: QuizAttempt }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const verdict = attempt.passed ? t('exam.passed') : t('exam.notPassed');
  return (
    <View style={styles.attempt} accessible accessibilityLabel={`${shortDate(attempt.finished_at, lang)}, ${attempt.correct_count}/${attempt.question_count}, ${verdict}`}>
      {attempt.passed ? <CheckCircle size={20} weight="fill" color={colors.accent} /> : <MinusCircle size={20} color={colors.textTertiary} />}
      <AppText variant="body" weight="semibold" style={styles.flex}>
        {shortDate(attempt.finished_at, lang)}
      </AppText>
      <AppText variant="mono" weight="semibold">{`${attempt.correct_count}/${attempt.question_count}`}</AppText>
      <AppText variant="label" weight="semibold" tone={attempt.passed ? 'accent' : 'textSecondary'} style={styles.verdict}>
        {verdict}
      </AppText>
    </View>
  );
}

/**
 * Back to what the exam tests, the course or the concept's page: a sheet like a course or concept
 * on Learn, its area's glyph, and a solid cap of its colour across its top.
 */
function Source({ exam }: { exam: QuizDetail }) {
  const t = useT();
  const colors = useColors();
  // A chapter quiz leads back to its course, like the course's exam.
  const course = exam.kind === 'concept' ? null : exam.course;
  const topic = exam.topic;
  const field = course ? course.field : (topic?.field ?? null);
  const area = useArea(field);
  if (!course && !topic) return null;
  const label = course ? t('exam.openCourse') : t('exam.studyConcept', { concept: topic!.name });
  return (
    <RaisedTap onPress={() => (course ? go.course(course.id) : go.topic(topic!.slug))} style={styles.source} accessibilityLabel={label}>
      <ColorCap color={area.solid} />
      <AreaMark slug={field} />
      <AppText variant="bodyStrong" tone="accent" style={styles.flex}>
        {label}
      </AppText>
      {course ? <ArrowRight size={16} weight="bold" color={colors.accent} /> : <CaretRight size={16} weight="bold" color={colors.accent} />}
    </RaisedTap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4, width: '100%', maxWidth: layout.maxTextWidth + layout.screenPadding * 2, alignSelf: 'center' },
  lead: { marginHorizontal: layout.screenPadding, marginTop: space.sm, borderRadius: radius.lg, padding: space.lg, gap: space.xl },
  leadHead: { gap: space.xs },
  figures: { flexDirection: 'row', alignItems: 'stretch' },
  figure: { flex: 1, gap: space.xxs },
  rule: { width: StyleSheet.hairlineWidth * 2, opacity: 0.18, marginHorizontal: space.md },
  section: { paddingHorizontal: layout.screenPadding, paddingTop: space.x3, gap: space.md },
  bestLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  bestDate: { marginLeft: 'auto' },
  passed: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'center' },
  // A panel's own padding; its parts keep their gaps.
  card: { padding: space.lg, gap: space.md },
  ruleLine: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  // Sits on the first line's x-height.
  bullet: { width: 6, height: 6, borderRadius: 1, marginTop: 9 },
  panel: { overflow: 'hidden' },
  attempt: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 52 },
  verdict: { minWidth: 84, textAlign: 'right' },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: layout.screenPadding, marginTop: space.x3, minHeight: 60, paddingLeft: space.md, paddingRight: space.lg, overflow: 'hidden' },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
