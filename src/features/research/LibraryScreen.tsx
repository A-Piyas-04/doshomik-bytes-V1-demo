import { FlashList } from '@shopify/flash-list';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMyPapers, useToggleSave } from '@/api/research';
import type { PaperCard } from '@/api/types';
import { useT } from '@/i18n';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { ListFooter } from '@/ui/Bits';
import { BookmarkSimple } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { RowsSkeleton } from '@/ui/Skeleton';
import { EmptyState } from '@/ui/States';
import { PaperRow } from './PaperRow';
import { CardGap } from './ResearchHome';

/**
 * My research: the papers I saved. (The reading stats and the Read list went with the reading
 * tracker, 13 Dec 2026; the My trails tab went with trails, 14 Dec 2026.)
 */
export function LibraryScreen() {
  const t = useT();
  const colors = useColors();
  const saved = useMyPapers('saved');
  const toggleSave = useToggleSave();
  const onSave = useCallback((id: string, save: boolean) => toggleSave.mutate({ id, save }), [toggleSave]);
  const renderPaper = useCallback(({ item }: { item: PaperCard }) => <PaperRow paper={item} onOpen={go.paper} onToggleSave={onSave} />, [onSave]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={t('lib.title')} />
      <FlashList
        data={saved.items}
        renderItem={renderPaper}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={CardGap}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          saved.isPending ? (
            <RowsSkeleton rows={3} />
          ) : (
            <EmptyState icon={BookmarkSimple} message={t('lib.savedEmpty')} actionLabel={t('research.papers')} onAction={() => go.paperSearch()} />
          )
        }
        onEndReached={saved.loadMore}
        ListFooterComponent={<ListFooter loading={saved.isFetchingNextPage} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingTop: space.md },
});
