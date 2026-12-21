import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ApiError } from '@/api/client';
import { useCompleteLearnItem, useCourse, useLearnItem, usePracticeTopics, useSaveProgress } from '@/api/learn';
import type { LearnItem, LearnItemDetail } from '@/api/types';
import { useT } from '@/i18n';
import { hostOf, openExternal } from '@/lib/share';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { ArrowUpRight, Article, Check, Target, PlayCircle } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { HtmlLesson } from './HtmlLesson';
import { chaptersOf } from './journey';
import { KIND_LABEL } from './kinds';
import { EndMark, LessonHeader, LessonNavigation } from './LessonParts';
import { LessonVideo } from './LessonVideo';
import { EDGE } from '@/ui/Raised';

/** True when the URL is a file a player can stream (our HLS, or an mp4 link). */
const playable = (url: string) => /\.(m3u8|mp4|webm|mov)(\?|$)/i.test(url);

const PAGE_KINDS = new Set(['interactive', 'diagram', 'board']);
/** Interactive, diagram and board lessons are an HTML page. */
const isPage = (item: LearnItemDetail): item is LearnItemDetail & { html: string } => PAGE_KINDS.has(item.kind) && !!item.html;

/**
 * One lesson or note. Every kind starts with the same header (LessonHeader). An interactive or
 * diagram lesson puts its text first, as the instruction, then its page at full width. A board
 * (a worked example on paper) is its page alone: the sheet opens with its own question, so the
 * item's text, kept for lists and search, isn't repeated above it. A video or picture shows its
 * media with its text as a short caption under it; only a note (a text lesson outside courses)
 * reads as text in the lesson size, closed by a small end mark. At the bottom,
 * Mark as done (which pays XP the first time), or inside a course the lesson navigation. The
 * content fades in, so moving from step to step never jumps.
 *
 * Media framing: a video is a player, edge to edge like any phone player; a picture sits inside the
 * 16 dp margins with rounded corners and opens full screen; an interactive page is a full-width
 * band on the page colour (it has its own margins); a link to an outside video is a row inside the
 * margins. There are 20 dp between the header, the media and the text.
 */
export function LessonScreen({ id, courseId, step }: { id: string; courseId?: string; step?: number }) {
  const t = useT();
  const colors = useColors();
  const item = useLearnItem(id);
  const complete = useCompleteLearnItem();
  const course = useCourse(courseId ?? '', !!courseId);
  const progress = useSaveProgress(courseId ?? '');
  // Practise this concept, once the lesson is done (when its concept has questions).
  const practiceTopics = usePracticeTopics(undefined, !courseId);

  if (item.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader surface />
        <Pulse style={styles.skeleton}>
          <Bone width="30%" height={10} />
          <Bone width="80%" height={24} />
          <Bone width="100%" height={200} />
        </Pulse>
      </View>
    );
  }
  if (item.isError || !item.data) {
    const missing = item.error instanceof ApiError && item.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader surface />
        {missing ? <EmptyState icon={Article} message={t('post.unavailable')} /> : <ErrorState onRetry={() => void item.refetch()} />}
      </View>
    );
  }

  const data = item.data;
  const done = data.completed_by_me;
  const inCourse = !!courseId && !!step && !!course.data;
  const total = course.data?.items.length ?? 0;
  const practisable = !!data.topic && !!practiceTopics.data?.some((topic) => topic.slug === data.topic!.slug);
  // Crossing the end of a chapter for the first time, with its quiz never taken: Next goes into that
  // quiz, and its results lead back to the course (the quiz replaces this lesson). Revisiting a step
  // already passed, or a finished course, moves on as usual; the quiz stays on the rail.
  const reachedSoFar = course.data?.my_progress?.last_position ?? 0;
  const firstCrossing = inCourse && step! > reachedSoFar && !course.data!.my_progress?.completed_at;
  const quizHere = firstCrossing
    ? chaptersOf(course.data!).chapters.find((chapter) => chapter.last === step && chapter.quiz && !chapter.quiz.my_best)
    : undefined;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader surface title={inCourse ? course.data!.title : t(KIND_LABEL[data.kind] ?? 'learn.lesson')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Animated.View entering={FadeIn.duration(motion.screen)}>
          <LessonHeader item={data} position={inCourse ? { step: step!, total } : undefined} />
          {isPage(data) ? (
            <>
              {data.body && data.kind !== 'board' ? (
                <View style={styles.instruction}>
                  <AppText variant="body" weight="medium">
                    {data.body}
                  </AppText>
                </View>
              ) : null}
              <HtmlLesson html={data.html} title={data.title} />
            </>
          ) : (
            <>
              <Media item={data} />
              {data.body && data.kind === 'text' ? (
                <View style={styles.body}>
                  <AppText variant="lesson">{data.body}</AppText>
                  <EndMark />
                </View>
              ) : data.body ? (
                <View style={styles.caption}>
                  <AppText variant="body" tone="textSecondary">
                    {data.body}
                  </AppText>
                </View>
              ) : null}
            </>
          )}
        </Animated.View>
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {inCourse ? (
          <LessonNavigation
            step={step!}
            total={total}
            done={course.data!.my_progress?.last_position ?? 0}
            saving={progress.isPending}
            quizNext={quizHere ? t('quiz.chapterQuizN', { n: quizHere.n }) : undefined}
            onPrevious={() => {
              const prev = course.data!.items[step! - 2];
              if (prev) go.courseStep(prev.id, { id: courseId!, step: step! - 1 });
            }}
            onNext={() => {
              const next = course.data!.items[step!];
              const reached = course.data!.my_progress?.last_position ?? 0;
              const save = (after: () => void) => (step! > reached ? progress.mutate(step!, { onSuccess: after }) : after());
              if (quizHere?.quiz) save(() => go.practiceSession({ quiz: quizHere.quiz!.id }, true));
              else if (next) save(() => go.courseStep(next.id, { id: courseId!, step: step! + 1 }));
              else save(() => router.back());
            }}
          />
        ) : done ? (
          <View style={styles.doneBlock}>
            <View style={styles.doneRow}>
              <Check size={18} weight="bold" color={colors.accent} />
              <AppText variant="bodyStrong" tone="accent" style={styles.flex}>
                {t('learn.done')}
              </AppText>
              <Button label={t('learn.undo')} kind="ghost" size="sm" accessibilityLabel={t('learn.undoDone')} onPress={() => complete.mutate({ id, done: false })} />
            </View>
            {practisable && data.topic ? (
              <Button icon={Target} block label={t('learn.practiseConcept')} onPress={() => go.practiceSession({ topic: data.topic!.slug })} />
            ) : null}
          </View>
        ) : (
          <Button label={t('learn.markDone')} icon={Check} block onPress={() => complete.mutate({ id, done: true })} />
        )}
      </View>
    </View>
  );
}

function Media({ item }: { item: LearnItem }) {
  const t = useT();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const source = item.media?.url ?? item.media_url;
  if (!source) return null;

  if (item.kind === 'image') {
    const inner = Math.min(width, layout.maxTextWidth + layout.screenPadding * 2) - layout.screenPadding * 2;
    const aspect = item.media?.width && item.media.height ? item.media.width / item.media.height : 3 / 2;
    return (
      <Tap onPress={() => go.image(item.media?.full_url ?? source)} accessibilityLabel={item.title} style={styles.picture}>
        <Image
          source={{ uri: source }}
          style={[styles.pictureImage, { width: inner, height: Math.min(inner / aspect, inner * 1.25), backgroundColor: colors.bg, borderColor: colors.divider }]}
          contentFit="contain"
        />
      </Tap>
    );
  }
  if (item.kind === 'video' && playable(source)) {
    const aspect = item.media?.width && item.media.height ? item.media.width / item.media.height : 16 / 9;
    return <LessonVideo uri={source} poster={item.media?.thumbnail_url ?? null} aspect={aspect} />;
  }
  // An outside video page (YouTube, Coursera…): open it where it lives, from a raised panel.
  return (
    <View style={[styles.external, { borderColor: colors.edge, backgroundColor: colors.bg }]}>
      <PlayCircle size={32} color={colors.textSecondary} />
      <AppText variant="body" tone="textSecondary" style={styles.flex} numberOfLines={1}>
        {hostOf(source)}
      </AppText>
      <Button label={t('learn.watchOn', { site: hostOf(source) })} trailingIcon={ArrowUpRight} size="sm" onPress={() => void openExternal(source)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  skeleton: { padding: layout.screenPadding, gap: space.md },
  instruction: { paddingHorizontal: layout.screenPadding, paddingBottom: space.lg, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  body: { paddingHorizontal: layout.screenPadding, paddingTop: space.xl, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  caption: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
  picture: { paddingHorizontal: layout.screenPadding },
  pictureImage: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  external: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: layout.screenPadding,
    borderWidth: EDGE.side,
    borderBottomWidth: EDGE.bottom,
    borderRadius: radius.md,
    padding: space.md,
  },
  bar: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  doneBlock: { gap: space.sm },
});
