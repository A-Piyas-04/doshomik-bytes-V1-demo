import { ScrollView, StyleSheet, View } from 'react-native';
import { useKnowTopic, useLearnFirst } from '@/api/research';
import type { Prerequisite } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { Article, CheckCircle, Circle, Exam, FilmSlate, PlayCircle, Sparkle, type IconComponent } from '@/ui/icons';
import { ProgressBar } from '@/ui/ProgressBar';
import { Sheet } from '@/ui/Raised';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { usePaperDetail } from './library';

const LINK_ICON: Record<string, IconComponent> = { lesson: PlayCircle, note: Article, quiz: Exam, reel: FilmSlate };

/**
 * Before you read: what to learn before opening a paper. One headline says what to do ("Learn 2 ideas
 * first" or "You're ready to read"); below it, the concepts the paper builds on. The next undone
 * concept carries the screen's one primary button, a verb-first action ("Read note · 1 min"), so the
 * eye always lands on the next step. Done concepts fold down to their name and a quiet re-open link.
 * No footer: the "Skip and open paper" / "Open paper" bar was removed (owner, 13 Dec 2026); the
 * paper page's own bottom bar opens the paper.
 * Done is computed by the server; "I already know this" counts too. Coming back after a lesson
 * refreshes the list.
 */
export function LearnFirstScreen({ id }: { id: string }) {
  const t = useT();
  const colors = useColors();
  const paper = usePaperDetail(id);
  const data = useLearnFirst(id);
  const know = useKnowTopic();
  const lf = data.data;
  const ready = !!lf && lf.total > 0 && lf.ready === lf.total;

  const body = () => {
    if (data.isPending) return <RowsSkeleton rows={4} />;
    if (data.isError || !lf) return <ErrorState onRetry={() => void data.refetch()} />;
    if (lf.total === 0) {
      return (
        <AppText variant="body" tone="textSecondary" style={styles.pad}>
          {t('lf.empty')}
        </AppText>
      );
    }
    const left = lf.total - lf.ready;
    const nextSlug = lf.topics.find((topic) => !topic.done)?.slug;
    return (
      <>
        <View style={styles.intro}>
          <AppText variant="headline">{ready ? t('lf.headReady') : left === 1 ? t('lf.headOne') : t('lf.headMany', { n: left })}</AppText>
          <AppText variant="body" tone="textSecondary">
            {ready ? t('lf.subReady') : left === 1 ? t('lf.subTodo') : t('lf.subTodoMany')}
          </AppText>
          {lf.total > 1 ? (
            <View style={styles.progress}>
              <ProgressBar value={lf.ready / lf.total} style={styles.flex} />
              <AppText variant="label" tone="textSecondary">
                {t('lf.progress', { ready: lf.ready, total: lf.total })}
              </AppText>
            </View>
          ) : null}
        </View>
        <Sheet>
          {lf.topics.map((topic, index) => (
            <View key={topic.slug}>
              {index > 0 ? <Divider inset={layout.screenPadding + 34} /> : null}
              <ConceptRow topic={topic} isNext={topic.slug === nextSlug} onKnow={(known) => know.mutate({ slug: topic.slug, known })} />
            </View>
          ))}
        </Sheet>
        {lf.ai_suggested ? (
          <View style={styles.aiNote}>
            <Sparkle size={14} color={colors.textTertiary} />
            <AppText variant="caption" tone="textTertiary" style={styles.flex}>
              {t('lf.aiNote')}
            </AppText>
          </View>
        ) : null}
      </>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('lf.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {paper.data ? (
          <AppText variant="paperRow" tone="textSecondary" numberOfLines={2} style={styles.paper}>
            {paper.data.title}
          </AppText>
        ) : null}
        {body()}
      </ScrollView>
    </View>
  );
}

function ConceptRow({ topic, isNext, onKnow }: { topic: Prerequisite; isNext: boolean; onKnow: (known: boolean) => void }) {
  const t = useT();
  const colors = useColors();
  const link = topic.link;
  const LinkIcon = link ? LINK_ICON[link.kind] : undefined;
  const linkLabel = link
    ? link.kind === 'lesson'
      ? t('lf.lesson', { n: link.minutes ?? 1 })
      : link.kind === 'note'
        ? t('lf.note', { n: link.minutes ?? 1 })
        : link.kind === 'quiz'
          ? t('lf.quiz', { n: link.question_count ?? 0 })
          : t('lf.reel', { n: link.seconds ?? 0 })
    : null;
  const openLink = () => {
    if (!link) return;
    if (link.kind === 'lesson' || link.kind === 'note') go.lesson(link.id);
    else if (link.kind === 'quiz') go.exam(link.id);
    else go.reel(link.id);
  };

  // Done: fold down to the name and a "Done" mark; tapping the row opens its lesson again.
  if (topic.done) {
    const row = (
      <View style={[styles.concept, styles.conceptDone]}>
        <CheckCircle size={22} weight="fill" color={colors.accent} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong" tone="textSecondary">
            {topic.label}
          </AppText>
          {topic.known ? (
            <Tap onPress={() => onKnow(false)} hitSlop={8} style={styles.know}>
              <AppText variant="label" tone="textTertiary">
                {`${t('lf.known')} · `}
                <AppText variant="label" tone="accent">
                  {t('lf.undo')}
                </AppText>
              </AppText>
            </Tap>
          ) : null}
        </View>
        <AppText variant="label" tone="accent">
          {t('lf.done')}
        </AppText>
      </View>
    );
    return link && linkLabel ? (
      <Tap onPress={openLink} accessibilityRole="button" accessibilityLabel={`${linkLabel}: ${link.title ?? topic.label}`}>
        {row}
      </Tap>
    ) : (
      row
    );
  }

  return (
    <View style={styles.concept}>
      <View style={styles.state}>
        <Circle size={22} weight={isNext ? 'bold' : 'regular'} color={isNext ? colors.accent : colors.textTertiary} />
      </View>
      <View style={[styles.flex, styles.conceptBody]}>
        <AppText variant="lead">{topic.label}</AppText>
        {topic.why ? (
          <AppText variant="body" tone="textSecondary">
            {topic.why}
          </AppText>
        ) : null}
        {link && linkLabel ? (
          <Button
            label={linkLabel}
            icon={LinkIcon}
            kind={isNext ? 'primary' : 'secondary'}
            size="sm"
            onPress={openLink}
            accessibilityLabel={`${linkLabel}: ${link.title ?? topic.label}`}
            style={styles.action}
          />
        ) : (
          <AppText variant="caption" tone="textTertiary">
            {topic.summary ? `${topic.summary} · ${t('lf.noLink')}` : t('lf.noLink')}
          </AppText>
        )}
        <Tap onPress={() => onKnow(true)} hitSlop={8} style={styles.know}>
          <AppText variant="label" tone="textSecondary">
            {t('lf.know')}
          </AppText>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: space.x4 },
  pad: { padding: layout.screenPadding },
  paper: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg },
  intro: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, paddingBottom: space.xl, gap: space.sm },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
  concept: { flexDirection: 'row', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
  conceptDone: { alignItems: 'center', paddingVertical: space.md },
  conceptBody: { gap: space.xs },
  state: { paddingTop: 1 },
  action: { alignSelf: 'flex-start', marginTop: space.sm },
  know: { alignSelf: 'flex-start', paddingVertical: space.sm },
  aiNote: { flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingHorizontal: layout.screenPadding, paddingTop: space.lg },
});
