import { StyleSheet, View } from 'react-native';
import type { Thread } from '@/api/social';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { KeyboardView } from '@/ui/Keyboard';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { CommentThread } from './CommentThread';

/**
 * A comment thread as a pushed screen (post comments from the feed, a paper's discussion). Reels
 * open the same thread in a sheet over the playing video instead (CommentsSheet).
 */
export function CommentsScreen({ thread, focus }: { thread: Thread; focus?: boolean }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader surface title={thread.kind === 'papers' ? t('paper.tabDiscussion') : t('comments.title')} />
      {/* The tab bar under this screen already pads for the bottom safe area. */}
      <KeyboardView>
        <CommentThread thread={thread} focus={focus} bottomInset={0} />
      </KeyboardView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
