import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAddComment, useComments, useDeleteComment, useMe, type Thread } from '@/api/social';
import type { Comment } from '@/api/types';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';
import { confirm, showActions } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { ListFooter } from '@/ui/Bits';
import { IconButton } from '@/ui/IconButton';
import { ChatsCircle, Flag, PaperPlaneTilt, Trash, X } from '@/ui/icons';
import { noOutline } from '@/ui/noOutline';
import { EDGE } from '@/ui/Raised';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { CommentRow } from './CommentRow';
import { reportFlow } from './menus';

/** The composer's field and its controls share one height, so a one-line field sits centred on them. */
const FIELD = 40;

/**
 * A comment thread: post comments or a paper's discussion (one table, one list). Top-level
 * comments oldest first, replies under their parent, the composer pinned under the list. Long-press
 * a comment to delete yours or report someone else's. The parent supplies the keyboard handling
 * and the frame: the comments screen, or the sheet over a reel.
 */
export function CommentThread({ thread, focus, bottomInset }: { thread: Thread; focus?: boolean; bottomInset: number }) {
  const t = useT();
  const comments = useComments(thread);
  const onLongPress = useCommentMenu(thread);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const onReply = useCallback((comment: Comment) => {
    setReplyTo(comment);
    input.current?.focus();
  }, []);
  const renderItem = useCallback(({ item }: { item: Comment }) => <CommentRow comment={item} onReply={onReply} onLongPress={onLongPress} />, [onReply, onLongPress]);

  return (
    <>
      <FlashList
        data={comments.items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        ListEmptyComponent={
          comments.isPending ? (
            <RowsSkeleton rows={3} avatar />
          ) : comments.isError ? (
            <ErrorState onRetry={() => void comments.refetch()} />
          ) : thread.kind === 'papers' ? (
            <EmptyState icon={ChatsCircle} message={t('paper.discussionEmpty')} />
          ) : (
            <EmptyState icon={ChatsCircle} title={t('comments.emptyTitle')} message={t('comments.emptyBody')} />
          )
        }
        onEndReached={comments.loadMore}
        ListFooterComponent={<ListFooter loading={comments.isFetchingNextPage} />}
      />
      <Composer thread={thread} focus={focus} bottomInset={bottomInset} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} inputRef={input} />
    </>
  );
}

/**
 * Long-press on a comment: delete it when it is yours, report it when it is someone else's. The
 * thread screen and the paper summary's discussion preview share it.
 */
export function useCommentMenu(thread: Thread) {
  const t = useT();
  const me = useMe();
  const remove = useDeleteComment(thread);
  return useCallback(
    (comment: Comment) => {
      const mine = comment.author?.id === me.data?.id;
      showActions({
        actions: mine
          ? [
              {
                label: t('common.delete'),
                icon: Trash,
                destructive: true,
                onPress: async () => {
                  if (await confirm({ title: t('comments.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true })) remove.mutate(comment);
                },
              },
            ]
          : [{ label: t('common.report'), icon: Flag, destructive: true, onPress: () => reportFlow('comment', comment.id) }],
      });
    },
    [me.data?.id, remove, t],
  );
}

interface ComposerProps {
  thread: Thread;
  focus?: boolean;
  bottomInset: number;
  replyTo: Comment | null;
  onCancelReply: () => void;
  inputRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
}

/**
 * Your avatar, then one rounded field with Post inside it at the right. The avatar and Post are
 * centred on the first line and stay on the last one as the field grows. Post fills with the
 * accent once there is something to send, raised on a deeper teal ledge like every filled button.
 * The composer is a bottom bar: white, with the `border` hairline on top.
 */
function Composer({ thread, focus, bottomInset, replyTo, onCancelReply, inputRef }: ComposerProps) {
  const t = useT();
  const colors = useColors();
  const me = useMe();
  const add = useAddComment(thread);
  const [text, setText] = useState('');
  const ready = text.trim().length > 0 && !add.isPending;

  const send = () => {
    const body = text.trim();
    if (!body) return;
    add.mutate(
      { body, parentId: replyTo?.id },
      {
        onSuccess: () => {
          setText('');
          onCancelReply();
        },
      },
    );
  };

  return (
    <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.surface, paddingBottom: Math.max(bottomInset, space.sm) }]}>
      {replyTo ? (
        <View style={styles.replying}>
          <AppText variant="caption" tone="textSecondary" style={styles.flex}>
            {t('comments.replyPlaceholder', { name: replyTo.author?.username ?? '' })}
          </AppText>
          <IconButton icon={X} size={16} tone="textSecondary" label={t('comments.cancelReply')} onPress={onCancelReply} />
        </View>
      ) : null}
      <View style={styles.inputRow}>
        <View style={styles.slot}>
          <Avatar url={me.data?.avatar_url} name={me.data?.display_name ?? me.data?.username ?? '?'} size={32} />
        </View>
        <View style={[styles.field, { backgroundColor: colors.bg }]}>
          <TextInput
            ref={inputRef}
            autoFocus={focus}
            value={text}
            onChangeText={setText}
            multiline
            // A web textarea starts two rows tall; the phone starts at one line and grows.
            rows={Platform.OS === 'web' ? 1 : undefined}
            maxLength={2000}
            placeholder={replyTo ? t('comments.replyPlaceholder', { name: replyTo.author?.username ?? '' }) : t('comments.placeholder')}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.accent}
            accessibilityLabel={t('comments.placeholder')}
            style={[noOutline, styles.input, { color: colors.text, fontFamily: fontFamily('sans', 'regular', hasBengali(text) ? 'bengali' : 'latin') }]}
          />
          <SendButton ready={ready} onPress={send} label={t('comments.send')} />
        </View>
      </View>
    </View>
  );
}

function SendButton({ ready, onPress, label }: { ready: boolean; onPress: () => void; label: string }) {
  const colors = useColors();
  const on = useSharedValue(ready ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(ready ? 1 : 0, { duration: motion.state }));
  }, [ready, on]);
  const fill = useAnimatedStyle(() => ({ opacity: on.get(), transform: [{ scale: 0.8 + on.get() * 0.2 }] }));
  return (
    <Tap onPress={onPress} disabled={!ready} accessibilityLabel={label} accessibilityState={{ disabled: !ready }} hitSlop={6} style={styles.send}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.sendFill, { backgroundColor: colors.accent, borderBottomColor: colors.accentEdge }, fill]} />
      {/* In a View, so on web the glyph stacks above the positioned fill; lifted to the face's middle, above the ledge. */}
      <View style={styles.sendGlyph}>
        <PaperPlaneTilt size={18} weight="fill" color={ready ? colors.onAccent : colors.textTertiary} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: space.sm },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, paddingHorizontal: layout.screenPadding, gap: space.xs },
  replying: { flexDirection: 'row', alignItems: 'center', marginLeft: 32 + space.sm, marginRight: -space.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  slot: { height: FIELD, justifyContent: 'center' },
  field: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: FIELD, borderRadius: radius.md, paddingLeft: space.md, paddingRight: space.xs },
  input: { flex: 1, maxHeight: 120, paddingTop: 10, paddingBottom: 10, paddingRight: space.sm, fontSize: 15, lineHeight: 20 },
  send: { width: 32, height: 32, marginBottom: (FIELD - 32) / 2, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, overflow: 'hidden' },
  sendFill: { borderRadius: radius.sm, borderBottomWidth: EDGE.bottom },
  sendGlyph: { marginBottom: EDGE.bottom - 1 },
});
