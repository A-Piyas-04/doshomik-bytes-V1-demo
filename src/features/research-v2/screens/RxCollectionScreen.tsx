import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { confirm, showActions } from '@/ui/ActionSheet';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { Books, DotsThree, MinusCircle, PencilSimple, Trash } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { EmptyState } from '@/ui/States';
import { TextField } from '@/ui/TextField';
import { toast } from '@/ui/Toast';
import { RxPaperCard } from '../components';
import { useRxCatalog } from '../data';
import { rxGo } from '../nav';
import { useRx } from '../store';
import { useRxT } from '../strings';

/** One personal collection: its papers, each removable; rename or delete from the menu. */
export function RxCollectionScreen({ id }: { id: string }) {
  const t = useRxT();
  const appT = useT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const collection = useRx((s) => s.collections.find((c) => c.id === id));
  const toggle = useRx((s) => s.toggleInCollection);
  const rename = useRx((s) => s.renameCollection);
  const remove = useRx((s) => s.deleteCollection);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(collection?.name ?? '');
  const [wasRenaming, setWasRenaming] = useState(renaming);
  if (renaming !== wasRenaming) {
    setWasRenaming(renaming);
    if (renaming) setName(collection?.name ?? '');
  }

  if (!collection) {
    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScreenHeader />
        <EmptyState icon={Books} message={t('rx.collectionEmpty')} />
      </View>
    );
  }

  const papers = collection.keys.map((k) => catalog.byKey.get(k)).filter((p): p is NonNullable<typeof p> => !!p);
  const menu = () =>
    showActions({
      title: collection.name,
      actions: [
        { label: t('rx.renameCollection'), icon: PencilSimple, onPress: () => setRenaming(true) },
        {
          label: t('rx.deleteCollection'),
          icon: Trash,
          destructive: true,
          onPress: async () => {
            const ok = await confirm({ title: t('rx.deleteCollectionConfirm', { name: collection.name }), confirmLabel: appT('common.delete'), destructive: true });
            if (ok) {
              remove(collection.id);
              router.back();
            }
          },
        },
      ],
    });

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title={collection.name} right={<IconButton icon={DotsThree} weight="bold" label={t('rx.options')} onPress={menu} />} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {papers.length ? (
          papers.map((p) => (
            <View key={p.key} style={styles.item}>
              <RxPaperCard paper={p} onOpen={rxGo.paper} />
              <Button
                label={t('rx.removeFromCollection')}
                kind="ghost"
                size="sm"
                icon={MinusCircle}
                onPress={() => {
                  toggle(collection.id, p.key);
                  toast(t('rx.removedFrom', { name: collection.name }));
                }}
                style={styles.remove}
              />
            </View>
          ))
        ) : (
          <EmptyState icon={Books} message={t('rx.collectionEmpty')} />
        )}
      </ScrollView>
      <BottomSheet
        visible={renaming}
        onClose={() => setRenaming(false)}
        title={t('rx.renameCollection')}
        footer={
          <Button
            label={appT('common.save')}
            disabled={!name.trim()}
            onPress={() => {
              rename(collection.id, name);
              setRenaming(false);
            }}
            block
          />
        }
      >
        <View style={styles.pad}>
          <TextField label={t('rx.collectionName')} value={name} onChangeText={setName} maxLength={40} autoFocus />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingTop: space.md, paddingBottom: space.x5, gap: space.sm },
  item: { gap: space.xs },
  remove: { alignSelf: 'flex-start', marginLeft: layout.screenPadding - space.sm },
  pad: { paddingHorizontal: layout.screenPadding },
});
