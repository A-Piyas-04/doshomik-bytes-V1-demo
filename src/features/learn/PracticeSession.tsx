import { usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useAnswer, useFinishQuizRun, usePracticeSet, useQuiz, useStartQuizRun } from '@/api/learn';
import { keys, queryClient } from '@/api/query';
import type { AnswerResult, MyXp, PracticeFilter, Question, QuizRunResult } from '@/api/types';
import { holdLevelUps } from '@/api/xp';
import { useT, type MessageKey } from '@/i18n';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { confirm } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowRight, Clock, Target } from '@/ui/icons';
import { KeyboardView } from '@/ui/Keyboard';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { EmptyState, ErrorState } from '@/ui/States';
import { AreaGlyph } from '../fields';
import { PracticeResults } from './PracticeResults';
import { AnswerFeedback, QuestionProgress, QuestionSkeleton, QuizOption, ShortAnswer, shuffleOptions, type OptionState } from './quiz';

const LETTERS = 'ABCDEFGH';

/** An answer given in this session, with the server's verdict (results and review read it). */
export interface SessionAnswer {
  given: string;
  result: AnswerResult;
}

/**
 * A practice session or an exam, one question per screen, with the tab bar out of the way.
 *
 * Practice is ten questions from an area, a concept, a course, your mistakes or your recent
 * concepts, or exactly the questions asked for. Each answer is checked as it is given: the feedback
 * opens under the question, and the footer holds only the next step.
 *
 * An exam (a course exam or a concept exam, `quiz`) is a run scored on the server: it starts when
 * the screen opens and finishes on the last answer. Answers are still saved one by one, but right
 * and wrong wait for the results, so the footer submits and moves on in one tap. A timed exam
 * counts down in the header (from when the run started on this device, so a wrong phone clock
 * doesn't matter) and finishes the run itself at zero; the server refuses later answers anyway.
 */
export function PracticeSessionScreen({ quiz, filter }: { quiz?: string; filter: PracticeFilter }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [session] = useState(() => String(Date.now()));
  const set = usePracticeSet(filter, session, !quiz);
  const named = useQuiz(quiz);
  const startRun = useStartQuizRun();
  const finishRun = useFinishQuizRun();
  const answer = useAnswer();
  // Where the level bar stood when the session began, so the results can fill it from there.
  const [startXp] = useState(() => queryClient.getQueryData<MyXp>(keys.myXp) ?? null);

  const questions: Question[] = useMemo(() => shuffleOptions(quiz ? (named.data?.questions ?? []) : (set.data ?? []), session), [quiz, named.data, set.data, session]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [answers, setAnswers] = useState<(SessionAnswer | null)[]>([]);
  const [sessionXp, setSessionXp] = useState(0);
  const [runResult, setRunResult] = useState<QuizRunResult | null>(null);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const exam = !!quiz;
  // A chapter quiz runs like an exam but is worded as a quiz.
  const chapterQuiz = named.data?.kind === 'chapter';
  // A timed exam's clock: when its run started here, and its limit.
  const [clock, setClock] = useState<{ start: number; limit: number } | null>(null);
  const expired = useRef(false);
  const finishing = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const revealing = useRef(false);

  // A quiz is taken as a run: start it once, when the screen opens (and again from Retry if that
  // failed). A timed run's clock starts when the run comes back.
  const startMutate = startRun.mutate;
  const beginRun = useCallback(
    (id: string) =>
      startMutate(id, {
        onSuccess: (run) => {
          if (run.time_limit_seconds) setClock({ start: Date.now(), limit: run.time_limit_seconds });
        },
      }),
    [startMutate],
  );
  const started = useRef(false);
  useEffect(() => {
    if (!quiz || started.current) return;
    started.current = true;
    beginRun(quiz);
  }, [quiz, beginRun]);
  const runId = startRun.data?.id;

  // A level reached mid-session is celebrated at the results (or on leaving), not over a question.
  const releaseLevelUps = useRef<(() => void) | null>(null);
  useEffect(() => {
    const release = holdLevelUps();
    releaseLevelUps.current = release;
    return release;
  }, []);
  useEffect(() => {
    if (finished) releaseLevelUps.current?.();
  }, [finished]);

  // An exam is under way from its first second (a timed one is running); practice from its first answer.
  const inProgress = (exam ? !!startRun.data : answers.some(Boolean)) && !finished && !leaving;
  usePreventRemove(inProgress, ({ repeat }) => {
    void confirm({
      title: exam ? t(chapterQuiz ? 'quiz.leaveTitle' : 'exam.leaveTitle') : t('practice.leaveTitle'),
      message: exam ? t(chapterQuiz ? 'quiz.leaveBody' : 'exam.leaveBody') : t('practice.leaveSet'),
      confirmLabel: t('practice.leave'),
      cancelLabel: t('practice.keepGoing'),
    }).then((ok) => {
      if (!ok) return;
      setLeaving(true);
      repeat();
    });
  });

  // A course exam says so; a concept exam or a concept goes by its name; any other session by what kind it is.
  const title = quiz
    ? named.data?.kind === 'course'
      ? t('exam.courseExam')
      : (named.data?.title ?? t('exam.conceptExam'))
    : filter.topic && set.data?.[0]?.topic
      ? set.data[0].topic.name
      : t(sessionTitle(filter));
  const loading = quiz ? named.isPending || startRun.isPending : set.isPending;
  const failed = quiz ? named.isError || startRun.isError : set.isError;
  // Ends the session; an exam's run is scored on the server first (once, however many ways it ends).
  const finish = () => {
    if (finishing.current) return;
    if (quiz && runId) {
      finishing.current = true;
      finishRun.mutate(runId, {
        onSuccess: (run) => {
          setRunResult(run);
          setSessionXp((n) => n + run.xp.awarded);
          setFinished(true);
        },
        onError: () => {
          finishing.current = false;
        },
      });
      return;
    }
    setFinished(true);
  };

  // The exam's clock ran out: finish now, or as soon as the answer being checked comes back.
  const timeUp = () => {
    expired.current = true;
    if (!answer.isPending) finish();
  };

  // During an exam the header holds the clock (XP shows at the results); in practice, the XP so far.
  const headerRight = exam ? (clock ? <Countdown clock={clock} onTimeUp={() => timeUp()} /> : undefined) : sessionXp > 0 ? <SessionXp n={sessionXp} /> : undefined;

  if (loading || failed || !questions.length) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader title={title} leading="close" divider={false} />
        {loading ? (
          <QuestionSkeleton />
        ) : failed ? (
          <ErrorState
            onRetry={() => {
              if (!quiz) void set.refetch();
              else if (named.isError) void named.refetch();
              else beginRun(quiz);
            }}
          />
        ) : (
          <NothingToPractise filter={filter} />
        )}
      </View>
    );
  }

  if (finished) {
    return (
      <PracticeResults
        title={title}
        questions={questions}
        answers={answers}
        run={runResult}
        chapterQuiz={chapterQuiz}
        sessionXp={sessionXp}
        startXp={startXp}
        onAgain={quiz ? () => go.practiceSession({ quiz }, true) : filter.ids?.length || filter.mode === 'mistakes' ? undefined : () => go.practiceSession(filter, true)}
      />
    );
  }

  const question = questions[index]!;
  const result = answers[index]?.result ?? null;
  const given = question.kind === 'mcq' ? choice : typed.trim();
  const last = index + 1 >= questions.length;
  const numeric = question.kind !== 'mcq' && question.answer_format === 'number';

  const advance = () => {
    setIndex((i) => i + 1);
    setChoice(null);
    setTyped('');
    scroll.current?.scrollTo({ y: 0, animated: true });
  };

  const submit = () => {
    // One answer per question: ignore a second tap (or Return) while the first is being checked,
    // and anything once an exam is ending.
    if (!given || result || answer.isPending || finishing.current) return;
    input.current?.blur();
    answer.mutate(
      { questionId: question.id, answer: given, quizRun: runId },
      {
        onSuccess: (res) => {
          if (!exam) revealing.current = true;
          setAnswers((all) => {
            const next = [...all];
            next[index] = { given, result: res };
            return next;
          });
          setSessionXp((n) => n + (res.xp?.awarded ?? 0));
          // An exam moves straight on: the verdict waits for the results.
          if (exam) {
            if (last || expired.current) finish();
            else advance();
          }
        },
        onError: (error) => {
          if (exam && (expired.current || (error instanceof ApiError && error.code === 'QUIZ_TIME_UP'))) {
            expired.current = true;
            finish();
          }
        },
      },
    );
  };

  const optionState = (option: string): OptionState => {
    if (!result || exam) return choice === option ? 'picked' : 'idle';
    if (option === result.correct_answer) return 'correct';
    return answers[index]?.given === option ? 'wrong' : 'dimmed';
  };

  const next = () => {
    if (last) finish();
    else advance();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={title} leading="close" right={headerRight} divider={false} />
      <QuestionProgress total={questions.length} current={index} answered={questions.map((_, i) => answers[i]?.result.correct ?? null)} blind={exam} />
      <KeyboardView>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (!revealing.current) return;
            revealing.current = false;
            scroll.current?.scrollToEnd({ animated: true });
          }}
        >
          {/* Keyed by question, so each one fades in instead of the text swapping under you. */}
          <Animated.View key={question.id} entering={FadeInRight.duration(240)} style={styles.question}>
            <Concept topic={question.topic} />
            <AppText variant="question" accessibilityRole="header">
              {question.prompt}
            </AppText>
            <AppText variant="label" tone="textSecondary" style={styles.instruction}>
              {question.kind === 'mcq' ? t('practice.chooseOne') : numeric ? t('practice.typeANumber') : t('practice.typeShort')}
            </AppText>

            {question.kind === 'mcq' ? (
              <View style={styles.options} accessibilityRole="radiogroup">
                {(question.options ?? []).map((option, i) => (
                  <QuizOption key={option} letter={LETTERS[i] ?? ''} label={option} state={optionState(option)} onPress={() => setChoice(option)} />
                ))}
              </View>
            ) : (
              <ShortAnswer
                ref={input}
                value={result ? (answers[index]?.given ?? typed) : typed}
                onChange={setTyped}
                onSubmit={submit}
                numeric={numeric}
                result={exam ? null : result}
              />
            )}

            {result && !exam ? <AnswerFeedback result={result} topic={question.topic} /> : null}
          </Animated.View>
        </ScrollView>
        <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
          {exam ? (
            // Once the last answer is in (or the clock ran out) and finishing failed, the button
            // retries the finish instead of standing disabled.
            <Button
              size="lg"
              kind="practice"
              label={last || finishRun.isError ? t(chapterQuiz ? 'quiz.finish' : 'exam.finish') : t('exam.next')}
              trailingIcon={last || finishRun.isError ? undefined : ArrowRight}
              block
              disabled={!given && !finishRun.isError}
              loading={answer.isPending || finishRun.isPending}
              onPress={result || finishRun.isError ? finish : submit}
            />
          ) : result ? (
            <Button size="lg" kind="practice" label={last ? t('practice.finish') : t('practice.next')} trailingIcon={ArrowRight} block onPress={next} />
          ) : (
            <Button size="lg" kind="practice" label={t('practice.submit')} block disabled={!given} loading={answer.isPending} onPress={submit} />
          )}
        </View>
      </KeyboardView>
    </View>
  );
}

/** The header title of a session that isn't a named quiz. */
function sessionTitle(filter: PracticeFilter): MessageKey {
  if (filter.ids?.length) return 'practice.reviewTitle';
  if (filter.mode === 'mistakes') return 'practice.mistakes';
  if (filter.mode === 'recent') return 'practice.recent';
  if (filter.course || filter.topic) return 'practice.title';
  return 'practice.quick';
}

/** The concept a question tests: its area's glyph, bare, and the name in the area's colour. */
function Concept({ topic }: { topic: Question['topic'] }) {
  const area = useArea(topic?.field);
  if (!topic) return null;
  return (
    <View style={styles.concept}>
      <AreaGlyph slug={topic.field} size={16} weight="duotone" color={area.ink} />
      <AppText variant="label" weight="semibold" numberOfLines={1} style={[styles.flexText, { color: area.ink }]}>
        {topic.name}
      </AppText>
    </View>
  );
}

/**
 * A timed exam's time left, in the header: a clock glyph and "9:42" in mono, in Practice's text
 * colour, turning red in the last minute. Counts from when the run started on this device and
 * calls `onTimeUp` once at zero.
 */
function Countdown({ clock, onTimeUp }: { clock: { start: number; limit: number }; onTimeUp: () => void }) {
  const t = useT();
  const colors = useColors();
  const [now, setNow] = useState(() => Date.now());
  const callback = useRef(onTimeUp);
  const fired = useRef(false);
  const left = Math.max(0, Math.ceil(clock.limit - (now - clock.start) / 1000));
  useEffect(() => {
    callback.current = onTimeUp;
  });
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (left > 0 || fired.current) return;
    fired.current = true;
    callback.current();
  }, [left]);
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const tone = left <= 60 ? colors.danger : colors.practiceText;
  return (
    <View style={styles.countdown} accessible accessibilityLabel={t('exam.timeLeft', { time })}>
      <Clock size={16} weight="bold" color={tone} />
      <AppText variant="mono" weight="semibold" style={{ color: tone }}>
        {time}
      </AppText>
    </View>
  );
}

/** XP earned so far in this session, in the header: gold, and small. */
function SessionXp({ n }: { n: number }) {
  const colors = useColors();
  const t = useT();
  return (
    <AppText variant="mono" weight="semibold" style={[styles.sessionXp, { color: colors.highlightText }]} accessibilityLiveRegion="polite">
      {t('xp.gained', { n })}
    </AppText>
  );
}

/**
 * A session with no questions: what happened, why, and something to do instead, by what was asked
 * for (mistakes, recent concepts, a concept or course, an area).
 */
function NothingToPractise({ filter }: { filter: PracticeFilter }) {
  const t = useT();
  const quick = () => go.practiceSession({ field: filter.field }, true);
  if (filter.mode === 'mistakes') {
    return <EmptyState icon={Target} title={t('practice.noMistakesTitle')} message={t('practice.noMistakesBody')} actionLabel={t('practice.quick')} onAction={quick} />;
  }
  if (filter.mode === 'recent') {
    return <EmptyState icon={Target} title={t('practice.noRecentTitle')} message={t('practice.noRecentBody')} actionLabel={t('practice.quick')} onAction={quick} />;
  }
  if (filter.topic || filter.course || filter.ids?.length) {
    return <EmptyState icon={Target} title={t('practice.noQuestionsTitle')} message={t('practice.noConceptBody')} actionLabel={t('practice.practiseAll')} onAction={() => go.practiceSession({}, true)} />;
  }
  if (filter.field) {
    return <EmptyState icon={Target} title={t('practice.noQuestionsTitle')} message={t('practice.noAreaBody')} actionLabel={t('practice.practiseAll')} onAction={() => go.practiceSession({}, true)} />;
  }
  return <EmptyState icon={Target} title={t('practice.noQuestionsTitle')} message={t('practice.noneYet')} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flexText: { flexShrink: 1 },
  sessionXp: { paddingHorizontal: space.md },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, minWidth: 72, justifyContent: 'flex-end' },
  scroll: { flexGrow: 1, paddingBottom: space.xxl },
  question: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg, gap: space.md, width: '100%', maxWidth: layout.maxTextWidth, alignSelf: 'center' },
  concept: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs },
  instruction: { marginTop: -space.xs },
  options: { gap: space.sm + space.xxs, marginTop: space.xs },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
