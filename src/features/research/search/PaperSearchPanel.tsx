import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { cubicBezier, Easing, FadeIn, FadeOut, ReduceMotion, useReducedMotion, withTiming, type EntryExitAnimationFunction } from 'react-native-reanimated';
import { usePaperSearch, usePaperSuggest, useToggleSave } from '@/api/research';
import type { PaperSearchHit, PaperSuggestions, SearchQueryInfo } from '@/api/types';
import { useLang, useT } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { go } from '@/shell/nav';
import { useArea } from '@/theme/area';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Divider, ListFooter, SectionLabel } from '@/ui/Bits';
import { IconButton } from '@/ui/IconButton';
import { ArrowUpLeft, ClockCounterClockwise, MagnifyingGlass } from '@/ui/icons';
import { KeyboardView } from '@/ui/Keyboard';
import { EDGE } from '@/ui/Raised';
import { EmptyState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { ALL, AreaGlyph, FieldChips, fieldName } from '../../fields';
import { PaperCardsSkeleton, PaperRow } from '../PaperRow';
import { CardGap } from '../ResearchHome';
import type { PaperSearchState } from './usePaperSearchState';

// Switching what the panel shows (start ↔ suggestions ↔ results) cross-fades: the new view rises
// 6 dp into place as the old one fades, under 200 ms, so nothing jumps. Keystrokes inside a view
// change rows without animation: they happen too often to animate.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const SWAP_MS = 180;
const SWAP_IN: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 6 }] },
    animations: {
      opacity: withTiming(1, { duration: SWAP_MS, easing: EASE_OUT }),
      transform: [{ translateY: withTiming(0, { duration: SWAP_MS, easing: EASE_OUT }) }],
    },
  };
};
// Reduced motion keeps the cross-fade (it explains the change) and drops the rise.
const SWAP_IN_REDUCED = FadeIn.duration(140).reduceMotion(ReduceMotion.Never);
const SWAP_OUT = FadeOut.duration(120).reduceMotion(ReduceMotion.Never);
const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

const MAX_RECENT = 8;
const MAX_RELATED_CHIPS = 8;

/**
 * What sits under the search field: the area chips, then one of three views. Before typing,
 * recent searches; while typing, suggestions (the text as typed, completed phrases, a corrected
 * spelling, matching papers); after searching, the results with what the search understood.
 */
export function PaperSearchPanel({ state }: { state: PaperSearchState }) {
  const reduced = useReducedMotion();
  const swapIn = reduced ? SWAP_IN_REDUCED : SWAP_IN;
  return (
    <KeyboardView>
      <FieldChips value={state.field} onChange={state.setField} style={styles.chips} />
      <View style={styles.flex}>
        {state.view === 'start' ? (
          <Animated.View key="start" entering={swapIn} exiting={SWAP_OUT} style={StyleSheet.absoluteFill}>
            <StartView state={state} />
          </Animated.View>
        ) : null}
        {state.view === 'suggest' ? (
          <Animated.View key="suggest" entering={swapIn} exiting={SWAP_OUT} style={StyleSheet.absoluteFill}>
            <SuggestView state={state} />
          </Animated.View>
        ) : null}
        {state.view === 'results' && state.committed ? (
          <Animated.View key="results" entering={swapIn} exiting={SWAP_OUT} style={StyleSheet.absoluteFill}>
            <ResultsView state={state} />
          </Animated.View>
        ) : null}
      </View>
    </KeyboardView>
  );
}

// ---------- Before typing ----------

function StartView({ state }: { state: PaperSearchState }) {
  const t = useT();
  const colors = useColors();
  const recent = usePrefs((s) => s.recentPaperSearches);
  const forget = usePrefs((s) => s.forgetSearches);
  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll}>
      <AppText variant="body" tone="textSecondary" style={styles.hint}>
        {t('paperSearch.hint')}
      </AppText>
      {recent.length ? (
        <>
          <SectionLabel label={t('research.recent')} action={t('common.clear')} onAction={() => forget('recentPaperSearches')} />
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
            {recent.slice(0, MAX_RECENT).map((item, i) => (
              <View key={item}>
                {i > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                <QueryRow icon="recent" text={item} onSearch={() => state.commit(item)} onFill={() => state.setText(`${item} `)} />
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

// ---------- While typing ----------

/** Lower case, single spaces, no leading space: how a typed text and a completion are compared. */
const comparable = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trimStart();

function SuggestView({ state }: { state: PaperSearchState }) {
  const t = useT();
  const colors = useColors();
  const suggest = usePaperSuggest(state.typed, state.field === ALL ? undefined : state.field);
  const data: PaperSuggestions | undefined = suggest.data;
  const typedNow = comparable(state.text);

  // The answer may be for a few keystrokes ago: keep only completions that still continue what is
  // in the field now, so the list follows the typing instantly, and drop one equal to it.
  const rows = useMemo(() => {
    if (!data) return [];
    return data.completions.filter((c) => c.kind === 'correction' || (comparable(c.text).startsWith(typedNow.trimEnd()) && comparable(c.text) !== typedNow.trim()));
  }, [data, typedNow]);
  const typedText = state.text.trim();

  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.scroll}>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
        {/* What is typed comes first and never moves: searching it is one tap away while suggestions load. */}
        <QueryRow icon="search" text={typedText} strong onSearch={() => state.commit(typedText)} />
        {rows.map((row) => (
          <View key={`${row.kind}:${row.text}`}>
            <Divider inset={ROW_TEXT_INSET} />
            {row.kind === 'correction' ? (
              <CorrectionRow text={row.text} onSearch={() => state.commit(row.text)} />
            ) : (
              <QueryRow icon="search" text={row.text} typed={typedNow} onSearch={() => state.commit(row.text)} onFill={() => state.setText(`${row.text} `)} />
            )}
          </View>
        ))}
      </View>
      {data?.papers.length ? (
        <>
          <SectionLabel label={t('research.papers')} />
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
            {data.papers.map((paper, i) => (
              <View key={paper.id}>
                {i > 0 ? <Divider inset={ROW_TEXT_INSET} /> : null}
                <PaperHitRow paper={paper} onOpen={() => go.paper(paper.id)} />
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const ROW_ICON = 18;
const ROW_TEXT_INSET = space.lg + ROW_ICON + space.md;

/**
 * A query to run: a recent search, the text as typed, or a completion. Tapping searches it; the
 * arrow puts it in the field to keep typing. A completion shows what it adds in bold.
 */
function QueryRow({
  icon,
  text,
  typed,
  strong,
  onSearch,
  onFill,
}: {
  icon: 'search' | 'recent';
  text: string;
  typed?: string;
  strong?: boolean;
  onSearch: () => void;
  onFill?: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const Icon = icon === 'recent' ? ClockCounterClockwise : MagnifyingGlass;
  const lower = comparable(text);
  const head = typed && lower.startsWith(typed) ? text.slice(0, typed.length) : null;
  return (
    <View style={styles.rowWrap}>
      <Tap feedback="fill" onPress={onSearch} accessibilityLabel={text} style={[styles.row, onFill ? styles.rowWithFill : null]}>
        <Icon size={ROW_ICON} color={colors.textTertiary} />
        <AppText variant={strong ? 'bodyStrong' : 'body'} numberOfLines={2} style={styles.rowText}>
          {head !== null ? (
            <>
              <AppText variant="body" tone="textSecondary">
                {head}
              </AppText>
              <AppText variant="bodyStrong">{text.slice(head.length)}</AppText>
            </>
          ) : (
            text
          )}
        </AppText>
      </Tap>
      {onFill ? <IconButton icon={ArrowUpLeft} size={18} tone="textTertiary" label={t('paperSearch.fill', { q: text })} onPress={onFill} style={styles.fill} /> : null}
    </View>
  );
}

/** "Did you mean … ?" while typing: the query with its typos fixed. */
function CorrectionRow({ text, onSearch }: { text: string; onSearch: () => void }) {
  const t = useT();
  const colors = useColors();
  return (
    <Tap feedback="fill" onPress={onSearch} accessibilityLabel={t('paperSearch.didYouMean', { q: text })} style={styles.row}>
      <MagnifyingGlass size={ROW_ICON} color={colors.accent} />
      <Template template={t('paperSearch.didYouMean')} q={text} style={styles.rowText} />
    </Tap>
  );
}

/** A paper whose title matches what is typed: its area's glyph and colour, the title, the area. */
function PaperHitRow({ paper, onOpen }: { paper: PaperSuggestions['papers'][number]; onOpen: () => void }) {
  const lang = useLang();
  const area = useArea(paper.field.slug);
  return (
    <Tap feedback="fill" onPress={onOpen} accessibilityLabel={paper.title} style={styles.row}>
      <AreaGlyph slug={paper.field.slug} size={ROW_ICON} color={area.solid} weight="fill" />
      <View style={styles.rowText}>
        <AppText variant="paperRow" numberOfLines={2}>
          {paper.title}
        </AppText>
        <AppText variant="caption" tone="textTertiary" numberOfLines={1}>
          {fieldName(paper.field, lang)}
        </AppText>
      </View>
    </Tap>
  );
}

// ---------- Results ----------

function ResultsView({ state }: { state: PaperSearchState }) {
  const t = useT();
  const committed = state.committed!;
  const search = usePaperSearch({ q: committed.q, field: state.field === ALL ? undefined : state.field, exact: committed.exact || undefined });
  const toggleSave = useToggleSave();
  const onSave = useCallback((id: string, save: boolean) => toggleSave.mutate({ id, save }), [toggleSave]);
  const list = useRef<FlashListRef<PaperSearchHit>>(null);
  const renderItem = useCallback(({ item }: { item: PaperSearchHit }) => <ResultRow hit={item} onSave={onSave} />, [onSave]);

  // A new search starts at the top.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [committed, state.field]);

  // While the next search loads, the last one's results stay, dimmed: no blank flash in between.
  const stale = search.isPlaceholderData;
  return (
    <Animated.View style={[styles.flex, { opacity: stale ? 0.45 : 1, transitionProperty: 'opacity', transitionDuration: 160, transitionTimingFunction: CSS_EASE_OUT }]}>
      <FlashList
        ref={list}
        data={search.items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={CardGap}
        ListHeaderComponent={search.query ? <Understood query={search.query} onSearch={state.commit} /> : null}
        ListEmptyComponent={
          search.isPending ? (
            <PaperCardsSkeleton count={3} />
          ) : (
            <EmptyState icon={MagnifyingGlass} title={t('paperSearch.noResults', { q: `“${committed.q}”` })} message={t('paperSearch.noResultsHint')} />
          )
        }
        onEndReached={search.loadMore}
        ListFooterComponent={<ListFooter loading={search.isFetchingNextPage} />}
        contentContainerStyle={styles.results}
      />
    </Animated.View>
  );
}

const ResultRow = memo(function ResultRow({ hit, onSave }: { hit: PaperSearchHit; onSave: (id: string, save: boolean) => void }) {
  const t = useT();
  return (
    <PaperRow
      paper={hit}
      highlight={hit.match.highlight}
      note={hit.match.kind === 'meaning' ? t('paperSearch.matchMeaning') : null}
      onOpen={go.paper}
      onToggleSave={onSave}
    />
  );
});

/**
 * What the search understood, above the results: a corrected spelling (with the way back to what
 * was typed), a likelier spelling to try, and the related words it also looked for, each a chip
 * that searches it.
 */
function Understood({ query, onSearch }: { query: SearchQueryInfo; onSearch: (q: string, exact?: boolean) => void }) {
  const t = useT();
  const colors = useColors();
  const related = query.related.filter((r) => r.source !== 'family').slice(0, MAX_RELATED_CHIPS);
  if (!query.corrected && !query.did_you_mean && !related.length) return <View style={styles.understoodGap} />;
  return (
    <View style={styles.understood}>
      {query.corrected ? (
        <View style={styles.notice}>
          <Template template={t('paperSearch.showingFor')} q={query.corrected} />
          <Tap onPress={() => onSearch(query.original, true)} accessibilityRole="link" hitSlop={8}>
            <Template template={t('paperSearch.searchInstead')} q={query.original} tone="accent" />
          </Tap>
        </View>
      ) : null}
      {query.did_you_mean ? (
        <Tap onPress={() => onSearch(query.did_you_mean!)} accessibilityRole="link" hitSlop={8} style={styles.notice}>
          <Template template={t('paperSearch.didYouMean')} q={query.did_you_mean} tone="accent" />
        </Tap>
      ) : null}
      {related.length ? (
        <View style={styles.related}>
          <AppText variant="meta" tone="textTertiary">
            {t('paperSearch.alsoSearched')}
          </AppText>
          <View style={styles.chips2}>
            {related.map((r) => (
              <Tap
                key={r.term}
                onPress={() => onSearch(r.term)}
                accessibilityLabel={r.term}
                style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <AppText variant="label" tone="textSecondary" numberOfLines={1}>
                  {r.term}
                </AppText>
              </Tap>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A message with `{q}` in it, the query part in bold: "Showing results for **shipping**". */
function Template({ template, q, tone = 'text', style }: { template: string; q: string; tone?: 'text' | 'accent'; style?: StyleProp<TextStyle> }) {
  const [before, after = ''] = template.split('{q}');
  return (
    <AppText variant="body" tone={tone === 'accent' ? 'accent' : 'textSecondary'} style={style}>
      {before}
      <AppText variant="bodyStrong" tone={tone === 'accent' ? 'accent' : 'text'}>
        {q}
      </AppText>
      {after}
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexGrow: 0, paddingTop: space.xs, paddingBottom: space.sm },
  scroll: { paddingBottom: space.x4, gap: space.xs },
  hint: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm, paddingBottom: space.md },
  // The rows sit on one white sheet with the raised edge, as Research's other lists.
  group: { marginHorizontal: layout.screenPadding, borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, overflow: 'hidden' },
  rowWrap: { position: 'relative' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingVertical: space.sm, paddingLeft: space.lg, paddingRight: space.lg },
  rowWithFill: { paddingRight: 48 },
  rowText: { flex: 1 },
  fill: { position: 'absolute', right: space.xs, top: 4 },
  results: { paddingTop: space.xs, paddingBottom: space.x4 },
  understoodGap: { height: space.xs },
  understood: { paddingHorizontal: layout.screenPadding, paddingBottom: space.md, gap: space.md },
  notice: { gap: space.xxs },
  related: { gap: space.sm },
  chips2: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { height: 32, paddingHorizontal: space.md, borderRadius: radius.full, borderWidth: 1, justifyContent: 'center', maxWidth: '100%' },
});
