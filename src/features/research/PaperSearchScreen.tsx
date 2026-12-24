import { router } from 'expo-router';
import { StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAPER_SEARCH_MAX_CHARS } from '@doshomik/shared';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { IconButton } from '@/ui/IconButton';
import { CaretLeft, MagnifyingGlass, X } from '@/ui/icons';
import { noOutline } from '@/ui/noOutline';
import { headerBand } from '@/ui/ScreenHeader';
import { PaperSearchPanel } from './search/PaperSearchPanel';
import { usePaperSearchState } from './search/usePaperSearchState';

/**
 * Paper search as its own page, for the Library's search button: the same search and panel as the
 * Research header's in-place search (search/ResearchSearch), under a plain bar with a back button.
 */
export function PaperSearchScreen() {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const state = usePaperSearchState();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={headerBand(colors, insets.top)}>
        <View style={styles.bar}>
          <IconButton icon={CaretLeft} label={t('a11y.back')} onPress={() => router.back()} />
          <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MagnifyingGlass size={18} color={colors.textTertiary} />
            <TextInput
              autoFocus
              value={state.text}
              onChangeText={state.setText}
              onFocus={() => state.setEditing(true)}
              onSubmitEditing={() => state.commit(state.text)}
              submitBehavior="blurAndSubmit"
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              maxLength={PAPER_SEARCH_MAX_CHARS}
              placeholder={t('research.searchPlaceholder')}
              placeholderTextColor={colors.textTertiary}
              selectionColor={colors.accent}
              accessibilityLabel={t('research.searchPapers')}
              style={[noOutline, styles.input, { color: colors.text, fontFamily: fontFamily('sans', 'regular', hasBengali(state.text) ? 'bengali' : 'latin') }]}
            />
            {state.text ? <IconButton icon={X} size={18} tone="textSecondary" label={t('common.clear')} onPress={state.clear} /> : null}
          </View>
        </View>
      </View>
      <PaperSearchPanel state={state} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingRight: layout.screenPadding, paddingLeft: space.xs, height: layout.headerHeight },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 42, borderRadius: radius.full, borderWidth: 1, paddingLeft: space.md },
  input: { flex: 1, fontSize: 15, height: 42, paddingVertical: 0 },
});
