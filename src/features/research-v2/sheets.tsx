import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { CheckCircle, Circle, Plus } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { TextField } from '@/ui/TextField';
import { toast } from '@/ui/Toast';
import { useRxActions } from './data';
import type { RxPaper } from './model';
import { useRx } from './store';
import { useRxT } from './strings';

const NOTE_LIMIT = 400;
const NAME_LIMIT = 40;

/** Name a new collection; optionally with a first paper in it. */
export function NewCollectionSheet({ visible, onClose, firstKey, onCreated }: { visible: boolean; onClose: () => void; firstKey?: string; onCreated?: (id: string) => void }) {
  const t = useRxT();
  const create = useRx((s) => s.createCollection);
  const [name, setName] = useState('');
  // A fresh name field each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setName('');
  }
  const submit = () => {
    if (!name.trim()) return;
    tick();
    const id = create(name, firstKey);
    toast(t('rx.collectionCreated', { name: name.trim() }));
    onCreated?.(id);
    onClose();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rx.newCollection')} footer={<Button label={t('rx.create')} onPress={submit} disabled={!name.trim()} block />}>
      <View style={styles.pad}>
        <TextField label={t('rx.collectionName')} placeholder={t('rx.collectionNamePlaceholder')} value={name} onChangeText={setName} maxLength={NAME_LIMIT} autoFocus onSubmitEditing={submit} returnKeyType="done" />
      </View>
    </BottomSheet>
  );
}

/** Add a paper to collections (or take it out), or start a new collection with it. */
export function CollectionSheet({ paper, visible, onClose }: { paper: RxPaper; visible: boolean; onClose: () => void }) {
  const t = useRxT();
  const colors = useColors();
  const collections = useRx((s) => s.collections);
  const toggle = useRx((s) => s.toggleInCollection);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <BottomSheet visible={visible && !creating} onClose={onClose} title={t('rx.addToCollection')}>
        {collections.map((c) => {
          const inIt = c.keys.includes(paper.key);
          return (
            <Tap
              key={c.id}
              feedback="fill"
              onPress={() => {
                tick();
                toggle(c.id, paper.key);
                toast(t(inIt ? 'rx.removedFrom' : 'rx.addedTo', { name: c.name }));
              }}
              style={styles.row}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: inIt }}
            >
              {inIt ? <CheckCircle size={22} weight="fill" color={colors.accent} /> : <Circle size={22} color={colors.textTertiary} />}
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{c.name}</AppText>
                <AppText variant="caption" tone="textSecondary">
                  {c.keys.length === 1 ? t('rx.collectionOne') : t('rx.collectionCount', { n: c.keys.length })}
                </AppText>
              </View>
            </Tap>
          );
        })}
        <Tap feedback="fill" onPress={() => setCreating(true)} style={styles.row} accessibilityRole="button">
          <Plus size={22} weight="bold" color={colors.accent} />
          <AppText variant="bodyStrong" tone="accent">
            {t('rx.newCollection')}
          </AppText>
        </Tap>
      </BottomSheet>
      <NewCollectionSheet visible={visible && creating} firstKey={paper.key} onClose={() => setCreating(false)} />
    </>
  );
}

/** Write or edit the private note on a paper. */
export function NoteSheet({ paper, visible, onClose }: { paper: RxPaper; visible: boolean; onClose: () => void }) {
  const t = useRxT();
  const appT = useT();
  const saved = useRx((s) => s.notes[paper.key]?.text ?? '');
  const actions = useRxActions();
  const [text, setText] = useState(saved);
  // Start from the saved note each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setText(saved);
  }
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={saved ? t('rx.editNote') : t('rx.addNote')}
      subtitle={t('rx.noteHint')}
      footer={
        <Button
          label={appT('common.save')}
          onPress={() => {
            actions.saveNote(paper, text);
            onClose();
          }}
          disabled={text.trim() === saved.trim()}
          block
        />
      }
    >
      <View style={styles.pad}>
        <TextField value={text} onChangeText={setText} placeholder={t('rx.notePlaceholder')} multiline maxLength={NOTE_LIMIT} counter autoFocus style={styles.note} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: layout.screenPadding },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, minHeight: 56, paddingVertical: space.sm },
  note: { minHeight: 120, textAlignVertical: 'top' },
});
