import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSuggest } from '@/api/learn';
import type { Suggestion2 } from '@/api/types';
import { useT } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { hasBengali } from '@/lib/script';
import { go } from '@/shell/nav';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { MagnifyingGlass, X } from '@/ui/icons';
import { noOutline } from '@/ui/noOutline';
import { Tap } from '@/ui/Tap';
import { Discover } from './Discover';
import { useDebounced } from './parts';
import { SearchHome, Suggestions } from './SearchHome';
import { SearchResultsView, type ResultTab } from './SearchResults';

/**
 * Explore: one search box for everything (concepts, papers, people, courses, lessons, posts) over
 * the discovery page. Tapping the box enters search, which stays until Cancel (or the back button):
 * with nothing typed it offers recent searches, the areas and a few concepts; while typing,
 * suggestions; once submitted, results. The X in the box only clears the text.
 */
export function ExploreScreen() {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const remember = usePrefs((s) => s.rememberSearch);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const [tab, setTab] = useState<ResultTab>('top');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const typed = text.trim();
  const debounced = useDebounced(typed, 250);
  const suggest = useSuggest(active && !submitted ? debounced : '');

  const submit = (value = text) => {
    const q = value.trim();
    if (!q) return;
    setText(q);
    setSubmitted(q);
    setTab('top');
    remember('recentSearches', q);
    Keyboard.dismiss();
  };
  const clear = () => {
    setText('');
    setSubmitted('');
    input.current?.focus();
  };
  const cancel = useCallback(() => {
    setText('');
    setSubmitted('');
    setTab('top');
    setActive(false);
    input.current?.blur();
    Keyboard.dismiss();
  }, []);
  const pick = (item: Suggestion2) => {
    remember('recentSearches', item.label);
    if (item.type === 'paper') go.paper(item.id);
    else if (item.type === 'course') go.course(item.id);
    else if (item.type === 'user') go.user(item.id);
    else go.topic(item.id);
  };

  // Android's back button leaves search before it leaves the tab.
  useFocusEffect(
    useCallback(() => {
      if (!active || Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        cancel();
        return true;
      });
      return () => sub.remove();
    }, [active, cancel]),
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* On the discovery page the area chips continue this band, so one rule closes both. */}
      <View style={[styles.searchBar, { backgroundColor: colors.surface, borderBottomColor: active ? colors.divider : 'transparent' }]}>
        <View style={[styles.field, { backgroundColor: colors.elevated, borderColor: focused ? colors.accent : 'transparent' }]}>
          <MagnifyingGlass size={18} weight="bold" color={colors.textSecondary} />
          <TextInput
            ref={input}
            value={text}
            onChangeText={(value) => {
              setText(value);
              if (submitted) setSubmitted('');
            }}
            onFocus={() => {
              setFocused(true);
              setActive(true);
            }}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => submit()}
            returnKeyType="search"
            placeholder={t('explore.search')}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.accent}
            accessibilityLabel={t('explore.search')}
            style={[noOutline, styles.input, { color: colors.text, fontFamily: fontFamily('sans', 'regular', hasBengali(text) ? 'bengali' : 'latin') }]}
          />
          {text ? <IconButton icon={X} size={18} label={t('common.clear')} onPress={clear} /> : null}
        </View>
        {active ? (
          <Tap onPress={cancel} hitSlop={8} style={styles.cancel}>
            <AppText variant="label" weight="semibold" tone="accent">
              {t('common.cancel')}
            </AppText>
          </Tap>
        ) : null}
      </View>

      {!active ? (
        <Discover />
      ) : submitted ? (
        <SearchResultsView
          q={submitted}
          tab={tab}
          onTab={setTab}
          onBrowse={() => {
            // Back to the search page with nothing typed, where the areas are listed.
            setText('');
            setSubmitted('');
          }}
        />
      ) : typed ? (
        <Suggestions q={typed} items={debounced.length >= 2 ? (suggest.data ?? []) : []} onPick={pick} onSearch={() => submit()} />
      ) : (
        <SearchHome
          onSearch={submit}
          onArea={(slug) => {
            cancel();
            router.setParams({ area: slug });
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  // 44 dp, the height of every control in the app's headers.
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 44, borderRadius: radius.sm, borderWidth: 1.5, paddingLeft: space.md },
  input: { flex: 1, fontSize: 15, height: 41, paddingVertical: 0 },
  cancel: { minHeight: 44, justifyContent: 'center' },
});
