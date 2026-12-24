import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useComments, useMe, type Thread } from '@/api/social';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { CaretRight, PaperPlaneTilt } from '@/ui/icons';
import { RowsSkeleton } from '@/ui/Skeleton';
import { Tap } from '@/ui/Tap';
import { CommentRow } from '../../social/CommentRow';
import { CommentsSheet } from '../../social/CommentsSheet';
import { useCommentMenu } from '../../social/CommentThread';
import { slabEntering } from './parts';

/** How many of the newest comments the summary shows before "See all". */
const PREVIEW = 3;
/** The section's own height changes (loading → rows, a row added or removed) glide instead of jumping. */
const GLIDE = LinearTransition.duration(240);

/**
 * The paper's discussion under its Summary: the same thread, data and rules as the discussion
 * screen. It is deliberately not a sixth brief card (owner, 13 Dec 2026: "it should be a totally
 * different thing… span the entire screen, like a comment section works"): a flat, full-width block
 * on the plain page surface, left-aligned in the app's own type, with no yellow, rim, back layer or
 * display font. The composer row and "See all" open the whole thread in a sheet that slides up over
 * the page, with the composer focused when you came to write. The newest comments show here with
 * Reply and the long-press menu (delete yours, report others'); rows fade in and out.
 */
export function DiscussionPanel({ paperId, bottomInset = 0 }: { paperId: string; /** Kept clear under the section: the floating tab bar's height. */ bottomInset?: number }) {
  const t = useT();
  const colors = useColors();
  const thread: Thread = { kind: 'papers', id: paperId };
  const comments = useComments(thread);
  const onLongPress = useCommentMenu(thread);
  const [sheet, setSheet] = useState<{ focus: boolean } | null>(null);
  const preview = comments.items.slice(0, PREVIEW);
  const total = comments.items.length;
  const countLabel = total ? (comments.hasNextPage ? `${total}+` : String(total)) : null;
  const open = (focus: boolean) => setSheet({ focus });

  return (
    <>
      <Animated.View entering={slabEntering(5)} style={[styles.section, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: space.lg + bottomInset }]}>
        <View style={styles.column}>
          <View style={styles.head}>
            <AppText variant="headline" accessibilityRole="header">
              {t('brief.discussion')}
            </AppText>
            {countLabel ? (
              <AppText variant="headline" tone="textTertiary">
                {countLabel}
              </AppText>
            ) : null}
          </View>

          <ComposerRow onPress={() => open(true)} />

          <Animated.View layout={GLIDE}>
            {comments.isPending ? (
              <Animated.View key="loading" exiting={FadeOut.duration(150)} style={styles.loading}>
                <RowsSkeleton rows={2} avatar />
              </Animated.View>
            ) : comments.isError ? (
              <Animated.View key="error" entering={FadeIn.duration(200)} style={styles.message}>
                <AppText variant="body" tone="textSecondary" style={styles.flex}>
                  {t('common.errorTitle')}
                </AppText>
                <Button label={t('common.retry')} kind="secondary" size="sm" onPress={() => void comments.refetch()} />
              </Animated.View>
            ) : preview.length === 0 ? (
              <Animated.View key="empty" entering={FadeIn.duration(200)} style={styles.message}>
                <AppText variant="body" tone="textSecondary">
                  {t('brief.discussionEmpty')}
                </AppText>
              </Animated.View>
            ) : (
              <View style={styles.rows}>
                {preview.map((comment, index) => (
                  <Animated.View key={comment.id} entering={FadeInDown.duration(240).delay(index * 60)} exiting={FadeOut.duration(160)} layout={GLIDE}>
                    <CommentRow comment={comment} onReply={() => open(true)} onLongPress={onLongPress} />
                  </Animated.View>
                ))}
              </View>
            )}

            {total > PREVIEW || comments.hasNextPage ? (
              <Animated.View entering={FadeIn.duration(200)}>
                <Tap onPress={() => open(false)} accessibilityRole="button" style={[styles.seeAll, { borderTopColor: colors.border }]}>
                  <AppText variant="bodyStrong" style={styles.flex}>
                    {t('brief.seeAllComments', { n: countLabel ?? '' })}
                  </AppText>
                  <CaretRight size={16} color={colors.textSecondary} weight="bold" />
                </Tap>
              </Animated.View>
            ) : null}
          </Animated.View>
        </View>
      </Animated.View>

      <CommentsSheet thread={sheet ? thread : null} focus={sheet?.focus} title={t('brief.discussion')} count={total} onClose={() => setSheet(null)} />
    </>
  );
}

/** The composer row: your avatar and a soft pill that opens the thread with the keyboard up. */
function ComposerRow({ onPress }: { onPress: () => void }) {
  const t = useT();
  const colors = useColors();
  const me = useMe();
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={t('brief.composer')} accessibilityHint={t('brief.composerHint')} style={styles.composer}>
      <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={32} />
      <View style={[styles.field, { backgroundColor: colors.elevated }]}>
        <AppText variant="body" tone="textSecondary" numberOfLines={1} style={styles.flex}>
          {t('brief.composer')}
        </AppText>
        <PaperPlaneTilt size={18} color={colors.textSecondary} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Full bleed: the page surface from edge to edge, down to the bottom bar.
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.lg },
  column: { width: '100%', maxWidth: layout.maxTextWidth, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, paddingHorizontal: layout.screenPadding, marginBottom: space.md },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingBottom: space.sm },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 42, borderRadius: radius.full, paddingHorizontal: space.lg },
  message: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md },
  loading: { paddingHorizontal: layout.screenPadding, paddingVertical: space.sm },
  rows: { paddingTop: space.xs },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    marginTop: space.sm,
    marginHorizontal: layout.screenPadding,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
