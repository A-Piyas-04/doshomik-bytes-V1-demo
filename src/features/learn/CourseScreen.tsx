import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useCourse, usePracticeTopics } from '@/api/learn';
import type { CourseDetail } from '@/api/types';
import { useRuleXp } from '@/api/xp';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useArea, useAreaPalette, useToneBlock } from '@/theme/area';
import { PageScope, useColors, useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowRight, Check, Exam, Question, Target } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { LayerCard } from '@/ui/LayerCard';
import { ErrorState } from '@/ui/States';
import { ChapterQuizStop, ExamStop } from './exam';
import { type Chapter, chaptersOf, JourneyHero, JourneyStep, MilestoneIndicator, type StepState } from './journey';
import { OutsideCourse } from './OutsideCourseScreen';
import { useCourseXp } from './rows';

/** A course: ours shows its steps; a free outside course gets its own page (OutsideCourse). */
export function CourseScreen({ id }: { id: string }) {
  const colors = useColors();
  const course = useCourse(id);

  if (course.isPending || course.isError || !course.data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        {course.isPending ? <RowsSkeleton rows={4} /> : <ErrorState onRetry={() => void course.refetch()} />}
      </View>
    );
  }
  return course.data.external_url ? <OutsideCourse course={course.data} /> : <OurCourse course={course.data} />;
}

type Entry =
  | { kind: 'step'; item: CourseDetail['items'][number]; state: StepState; passed: boolean }
  | { kind: 'milestone'; key: string; label: string; xp: number; passed: boolean }
  | { kind: 'quiz'; chapter: Chapter; quiz: NonNullable<Chapter['quiz']>; passed: boolean };

/** One card on the page: a chapter (or, in a course without chapters, all the steps) and its rail. */
interface Group {
  chapter: Chapter | null;
  entries: Entry[];
}

const entryKey = (entry: Entry) => (entry.kind === 'step' ? entry.item.id : entry.kind === 'quiz' ? `quiz-${entry.quiz.id}` : entry.key);

/**
 * One of our courses, laid out like the paper page (owner, 14 Dec 2026: "match the research
 * tab's paper view"). First what it is, on one solid block washed in the course's area colour that
 * carries on from the header and stands on a ledge of that colour: the area, the title, the
 * description, and how far you got (with what it can still pay) on a crisp raised tile. Then one
 * raised card per chapter on the page (watch, work it through, try it, one concept at a time),
 * each headed by its band and holding its steps on a rail, ending on the chapter's quiz, with the
 * two XP moments (halfway and finish) where they happen. The course's exam is a card of its own
 * at the end (open at any time). The bar at the bottom holds one button: the next lesson, or, right
 * after a chapter whose quiz you haven't taken, that quiz first; once the course is done, the exam
 * and practice.
 */
function OurCourse({ course }: { course: CourseDetail }) {
  const t = useT();
  const colors = useColors();
  const xpOf = useRuleXp();
  const courseXp = useCourseXp();
  const area = useArea(course.field?.slug);
  const areaOf = useAreaPalette();
  const hero = area.block;
  const examPaint = useToneBlock('practice');
  // A chapter quiz skipped from the bar on this visit: the bar goes on to the next lesson instead.
  const [skippedQuiz, setSkippedQuiz] = useState<string | null>(null);
  const total = course.items.length;
  const reached = course.my_progress?.last_position ?? 0;
  const done = !!course.my_progress?.completed_at;
  const halfwayAfter = total >= 2 ? Math.ceil(total / 2) : 0;
  const next = done ? course.items[0] : course.items[Math.min(reached, total - 1)];
  const exam = course.exam;
  const examPassed = !!exam?.my_best?.passed;
  // A finished course leads into practice when its concepts have questions (an exam means they do).
  const practiceTopics = usePracticeTopics(undefined, done && !exam);
  const practisable =
    done && (!!exam || course.items.some((item) => item.topic && practiceTopics.data?.some((topic) => topic.slug === item.topic!.slug)));
  const open = (step: number) => {
    const item = course.items[step - 1];
    if (item) go.lesson(item.id, { id: course.id, step });
  };

  // The cards in order: each chapter's steps, with the bonuses placed after the step that earns
  // them and the chapter's quiz after its last step and bonuses.
  const { chapters, headed } = chaptersOf(course);
  const startsAt = new Map(headed ? chapters.map((chapter) => [chapter.first, chapter]) : []);
  const quizAfter = new Map(chapters.flatMap((chapter) => (chapter.quiz ? [[chapter.last, chapter] as const] : [])));
  // Just finished a chapter whose quiz you haven't taken: the bar offers the quiz before going on.
  const quizNext = !done && reached > 0 ? quizAfter.get(reached) : undefined;
  const pendingQuiz = quizNext?.quiz && !quizNext.quiz.my_best && quizNext.quiz.id !== skippedQuiz ? quizNext : undefined;
  const groups: Group[] = [];
  for (const item of course.items) {
    const chapter = startsAt.get(item.step);
    if (chapter || !groups.length) groups.push({ chapter: chapter ?? null, entries: [] });
    const entries = groups[groups.length - 1]!.entries;
    const passed = done || item.step <= reached;
    entries.push({ kind: 'step', item, passed, state: passed ? 'done' : item.step === reached + 1 ? 'current' : 'upcoming' });
    if (item.step === halfwayAfter && xpOf('course.halfway')) {
      entries.push({ kind: 'milestone', key: 'halfway', label: t('learn.halfway'), xp: xpOf('course.halfway'), passed: done || reached >= halfwayAfter });
    }
    if (item.step === total && xpOf('course.completed')) {
      entries.push({ kind: 'milestone', key: 'finish', label: t('learn.finishLine'), xp: xpOf('course.completed'), passed: done });
    }
    const ending = quizAfter.get(item.step);
    if (ending?.quiz) entries.push({ kind: 'quiz', chapter: ending, quiz: ending.quiz, passed: done || reached >= ending.last });
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader tint={{ bg: hero.face, fg: hero.text }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <JourneyHero field={course.field} title={course.title} description={course.description} paint={hero}>
          <PageScope>
            <CourseProgressTile done={done} reached={reached} total={total} upToXp={courseXp(total)} />
          </PageScope>
        </JourneyHero>

        <View style={styles.cards}>
          {groups.map((group, g) => {
            // A chapter's card in its concept's area colour; a course without chapters in its own.
            const paint = areaOf(group.chapter?.field ?? course.field?.slug).block;
            const last = group.entries.length - 1;
            // A segment of the rail is teal once the entry above it has been passed; the rail stops at the card's edge.
            const above = (k: number) => (k === 0 ? null : group.entries[k - 1]!.passed);
            const below = (k: number) => (k === last ? null : group.entries[k]!.passed);
            return (
              <LayerCard
                key={group.chapter ? `chapter-${group.chapter.n}` : 'steps'}
                paint={paint}
                order={g}
                {...(group.chapter
                  ? {
                      kicker: t('learn.chapterN', { n: group.chapter.n }),
                      title: group.chapter.name,
                      accessibilityLabel: t('learn.chapterLabel', { n: group.chapter.n, name: group.chapter.name }),
                      // Complete once its steps are done and its quiz (if it has one) is passed.
                      complete: (done || reached >= group.chapter.last) && (!group.chapter.quiz || !!group.chapter.quiz.my_best?.passed),
                    }
                  : {})}
              >
                {group.entries.map((entry, k) => (
                  <View key={entryKey(entry)}>
                    {entry.kind === 'step' ? (
                      <JourneyStep item={entry.item} state={entry.state} above={above(k)} below={below(k)} onPress={() => open(entry.item.step)} />
                    ) : entry.kind === 'quiz' ? (
                      <ChapterQuizStop
                        quiz={entry.quiz}
                        n={entry.chapter.n}
                        chapterDone={entry.passed}
                        above={above(k)}
                        below={below(k)}
                        onPress={() => go.exam(entry.quiz.id)}
                      />
                    ) : (
                      <MilestoneIndicator label={entry.label} xp={entry.xp} reached={entry.passed} above={above(k)} below={below(k)} />
                    )}
                  </View>
                ))}
              </LayerCard>
            );
          })}
          {exam ? (
            <LayerCard paint={examPaint} order={groups.length}>
              <ExamStop exam={exam} courseDone={done} onPress={() => go.exam(exam.id)} />
            </LayerCard>
          ) : null}
        </View>
      </ScrollView>
      {next ? (
        <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          {done ? (
            exam ? (
              // The exam leads until it is passed; then practice does, with the exam a tap away.
              examPassed ? (
                <>
                  <Button kind="practice" icon={Target} label={t('learn.practiseCourse')} style={styles.flex} onPress={() => go.practiceSession({ course: course.id })} />
                  <Button kind="secondary" icon={Exam} label={t('exam.retakeShort')} onPress={() => go.exam(exam.id)} />
                </>
              ) : (
                <>
                  <Button kind="practice" icon={Exam} label={exam.my_best ? t('exam.retake') : t('exam.take')} style={styles.flex} onPress={() => go.exam(exam.id)} />
                  <Button kind="secondary" icon={Target} label={t('learn.practiseShort')} onPress={() => go.practiceSession({ course: course.id })} />
                </>
              )
            ) : practisable ? (
              <>
                <Button kind="practice" icon={Target} label={t('learn.practiseCourse')} style={styles.flex} onPress={() => go.practiceSession({ course: course.id })} />
                <Button kind="secondary" label={t('learn.reviewShort')} onPress={() => open(next.step)} />
              </>
            ) : (
              <Button block kind="secondary" label={t('learn.reviewCourse')} style={styles.flex} onPress={() => open(next.step)} />
            )
          ) : pendingQuiz?.quiz ? (
            // The chapter you just finished has a quiz you haven't taken: it comes before the next lesson.
            <>
              <Button
                kind="practice"
                icon={Question}
                label={t('quiz.takeChapter', { n: pendingQuiz.n })}
                style={styles.flex}
                onPress={() => go.practiceSession({ quiz: pendingQuiz.quiz!.id })}
              />
              <Button
                kind="secondary"
                label={t('quiz.skip')}
                accessibilityHint={t('learn.nextLesson')}
                onPress={() => {
                  setSkippedQuiz(pendingQuiz.quiz!.id);
                  open(next.step);
                }}
              />
            </>
          ) : (
            // One button, like the paper's "Open paper": the step it opens is marked on its card above.
            <Button
              label={reached > 0 ? t('learn.continueLesson', { n: next.step }) : t('learn.startLesson', { n: next.step })}
              trailingIcon={ArrowRight}
              accessibilityHint={next.title}
              style={styles.flex}
              onPress={() => open(next.step)}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  progress: { marginTop: space.sm, padding: space.md, gap: space.sm, borderRadius: radius.md, borderWidth: 2, borderBottomWidth: 4 },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  doneLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  // The cards on the page, apart; each wrapper reserves its own back layer's offset.
  cards: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, gap: space.lg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});

/**
 * How far you got, on a crisp raised tile: the page's surface on a dark rim and ledge, like the
 * paper's "Before you read". A surface of the page (PageScope): white with an ink rim in light,
 * black with white words in dark, never a white tile on the dark page. Its own component so it reads
 * that scope.
 */
function CourseProgressTile({ done, reached, total, upToXp }: { done: boolean; reached: number; total: number; upToXp: number }) {
  const t = useT();
  const colors = useColors();
  const { scheme } = useTheme();
  return (
    <View style={[styles.progress, { backgroundColor: colors.surface, borderColor: scheme === 'dark' ? colors.bg : colors.text }]}>
      <View style={styles.status}>
        {done ? (
          <View style={styles.doneLine}>
            <Check size={16} weight="bold" color={colors.accent} />
            <AppText variant="label" weight="bold" tone="accent">
              {t('learn.courseDone')}
            </AppText>
          </View>
        ) : (
          <AppText variant="label" weight="bold">
            {t('learn.lessonsDone', { done: reached, total })}
          </AppText>
        )}
        {!done && upToXp ? (
          <AppText variant="label" weight="bold" style={{ color: colors.highlightText }}>
            {t('learn.upToXp', { n: upToXp })}
          </AppText>
        ) : null}
      </View>
      <ProgressBar value={done ? 1 : total ? reached / total : 0} height={8} />
    </View>
  );
}
