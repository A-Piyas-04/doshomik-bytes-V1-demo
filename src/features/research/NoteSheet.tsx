import { PAPER_NOTE_MAX_LENGTH } from '@doshomik/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSaveNote } from '@/api/research';
import { useT } from '@/i18n';
import { layout, space } from '@/theme/tokens';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';

/**
 * Your private note on a paper, from the paper's options menu. It was part of the reading tracker's
 * sheet; the tracker (Mark read, the three reading steps) was removed (owner, 13 Dec 2026) and the
 * note kept, since V2's paper page edits the same note.
 */
export function NoteSheet({ paperId, saved, visible, onClose }: { paperId: string; saved: string | null; visible: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('reading.note')}>
      <NoteEditor paperId={paperId} saved={saved} />
    </BottomSheet>
  );
}

/** Mounted with the sheet, so it starts from what is saved. */
function NoteEditor({ paperId, saved }: { paperId: string; saved: string | null }) {
  const t = useT();
  const saveNote = useSaveNote(paperId);
  const [note, setNote] = useState(saved ?? '');
  const noteChanged = (note.trim() || null) !== saved;
  return (
    <View style={styles.note}>
      <TextField
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={PAPER_NOTE_MAX_LENGTH}
        counter
        placeholder={t('reading.notePlaceholder')}
        hint={t('reading.noteHint')}
        accessibilityLabel={t('reading.note')}
      />
      <Button
        label={t('reading.saveNote')}
        kind="secondary"
        disabled={!noteChanged}
        loading={saveNote.isPending}
        onPress={() => saveNote.mutate(note.trim() || null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: layout.screenPadding, gap: space.md },
});
