import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useTopics } from '@/api/learn';
import { tick } from '@/lib/haptics';
import { useArea, useAreaBlock } from '@/theme/area';
import { BlockScope, useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SectionLabel, SectionTitle } from '@/ui/Bits';
import { ChipRow, type ChipOption } from '@/ui/Chips';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ArrowLeft, ArrowRight, CheckCircle, Circle, Compass, FunnelSimple, MagnifyingGlass, X } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { Tap } from '@/ui/Tap';
import { EmptyState } from '@/ui/States';
import { AreaGlyph } from '../../fields';
import { FollowChip, LevelLegend, RxPaperCard, Shelf, useDomainName, useTopicNames } from '../components';
import { useRxCatalog } from '../data';
import { APPLICATIONS, DIFFICULTIES, DOMAINS, type Application, type Difficulty, type Domain, type RxPaper } from '../model';
import { rxGo } from '../nav';
import { explore, related } from '../recommend';
import { useRx } from '../store';
import { useRxT, type RxKey } from '../strings';

const ANY = 'any' as const;

/** A row of the list: a paper, or the head of the Completed section that ends it. */
type Row = { kind: 'paper'; paper: RxPaper } | { kind: 'completed' };
const COMPLETED_HEAD: Row = { kind: 'completed' };

/**
 * The papers in their order, then a Completed section with every paper already read (owner, 14 Dec
 * 2026: no "Completed" badge on a tile; finished papers gather at the end instead).
 */
function withCompletedLast(papers: RxPaper[]): Row[] {
  const open = papers.filter((p) => p.status !== 'completed');
  const done = papers.filter((p) => p.status === 'completed');
  const rows: Row[] = open.map((paper) => ({ kind: 'paper', paper }));
  if (done.length) rows.push(COMPLETED_HEAD, ...done.map((paper): Row => ({ kind: 'paper', paper })));
  return rows;
}

export interface ExploreHandle {
  scrollToTop: () => void;
}

interface ExploreProps {
  /** Bump to put the cursor in the search box with the keyboard up. */
  focusSignal?: number;
  /**
   * `inline` (V2): domain tiles and both filter rows on the page; a tile opens its domain in place.
   * `sheet` (V1, owner 12 Dec 2026): a filter button beside the search box opens the three filters
   * in a sheet. Domains there are multiple-choice; difficulty and "used for" are one each.
   */
  filterMode?: 'inline' | 'sheet';
  /**
   * What a tap on a paper opens. V2's paper page by default. V1 opens its own paper page (the
   * 11-part summary tree) for real papers (owner, 12 Dec 2026).
   */
  onOpenPaper?: (paper: RxPaper) => void;
}

/**
 * Explore: active exploration. One search box over the whole collection, domain tiles to browse
 * (a domain opens in place: its topics, each followable, and its papers), and difficulty and
 * application filters. Browsing a domain never requires following it. Shared by V2's Explore
 * section and V1's Papers sub-tab; the papers are a virtualised list under everything else.
 */
export const ExploreSection = forwardRef<ExploreHandle, ExploreProps>(function ExploreSection({ focusSignal = 0, filterMode = 'inline', onOpenPaper }, ref) {
  const t = useRxT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const topicName = useTopicNames();
  const domainName = useDomainName();
  const history = useRx((s) => s.history);
  const [q, setQ] = useState('');
  // Inline mode holds at most one (the domain opened in place); the filter sheet, any number.
  const [domains, setDomains] = useState<Domain[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty | typeof ANY>(ANY);
  const [application, setApplication] = useState<Application | typeof ANY>(ANY);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const listRef = useRef<FlashListRef<Row>>(null);

  useImperativeHandle(ref, () => ({ scrollToTop: () => listRef.current?.scrollToOffset({ offset: 0, animated: true }) }), []);

  // The header's search glyph lands here with the keyboard up.
  useEffect(() => {
    if (focusSignal > 0) input.current?.focus();
  }, [focusSignal]);

  const results = useMemo(
    () => explore(catalog.papers, { q, domains, difficulty: difficulty === ANY ? null : difficulty, application: application === ANY ? null : application }, topicName),
    [catalog.papers, q, domains, difficulty, application, topicName],
  );
  const rows = useMemo(() => withCompletedLast(results), [results]);
  const activeFilters = domains.length + (difficulty !== ANY ? 1 : 0) + (application !== ANY ? 1 : 0);
  const filtering = q.trim().length > 0 || activeFilters > 0;
  const sheet = filterMode === 'sheet';
  const domain = !sheet ? (domains[0] ?? null) : null;
  const nameOf = (slug: Domain) => domainName(slug, catalog.papers.find((p) => p.domain === slug)?.domainName);
  const countOf = (slug: Domain) => catalog.papers.filter((p) => p.domain === slug).length;
  const toggleDomain = (slug: Domain) => {
    tick();
    setDomains((list) => (list.includes(slug) ? list.filter((d) => d !== slug) : [...list, slug]));
  };
  const clearFilters = () => {
    setDomains([]);
    setDifficulty(ANY);
    setApplication(ANY);
  };

  // "Related to what you read": papers sharing topics with the last few you opened.
  const relatedToReading = useMemo(() => {
    const recent = history.slice(0, 3).map((h) => catalog.byKey.get(h.key)).filter(Boolean) as RxPaper[];
    const seen = new Set(history.map((h) => h.key));
    const out: RxPaper[] = [];
    for (const paper of recent) for (const r of related(paper, catalog.papers, 4)) if (!seen.has(r.key) && !out.includes(r)) out.push(r);
    return out.slice(0, 8);
  }, [history, catalog.byKey, catalog.papers]);

  const difficultyOptions: ChipOption<Difficulty | typeof ANY>[] = [{ value: ANY, label: t('rx.all') }, ...DIFFICULTIES.map((d) => ({ value: d, label: t(`rx.diff.${d}` as RxKey) }))];
  const applicationOptions: ChipOption<Application | typeof ANY>[] = [{ value: ANY, label: t('rx.all') }, ...APPLICATIONS.map((a) => ({ value: a, label: t(`rx.app.${a}` as RxKey) }))];

  const openKey = useCallback(
    (key: string) => {
      const paper = catalog.byKey.get(key);
      if (paper && onOpenPaper) onOpenPaper(paper);
      else rxGo.paper(key);
    },
    [catalog.byKey, onOpenPaper],
  );
  const renderItem = useCallback(
    ({ item }: { item: Row }) => (item.kind === 'paper' ? <RxPaperCard paper={item.paper} onOpen={openKey} /> : <CompletedHead />),
    [openKey],
  );

  const top = (
    <View>
      <View style={styles.searchRow}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <MagnifyingGlass size={18} color={colors.textSecondary} />
        <TextInput
          ref={input}
          value={q}
          onChangeText={setQ}
          placeholder={t('rx.searchPlaceholder')}
          placeholderTextColor={colors.textTertiary}
          returnKeyType="search"
          accessibilityLabel={t('rx.search')}
          style={[styles.input, { color: colors.text }]}
        />
        {q ? <IconButton icon={X} size={18} label={t('rx.clear')} onPress={() => setQ('')} /> : null}
      </View>
        {sheet ? <FilterButton count={activeFilters} onPress={() => setSheetOpen(true)} /> : null}
      </View>

      {sheet && activeFilters > 0 ? (
        <ActiveFilters
          items={[
            ...domains.map((d) => ({ key: d, label: nameOf(d), remove: () => toggleDomain(d) })),
            ...(difficulty !== ANY ? [{ key: 'difficulty', label: t(`rx.diff.${difficulty}` as RxKey), remove: () => setDifficulty(ANY) }] : []),
            ...(application !== ANY ? [{ key: 'application', label: t(`rx.app.${application}` as RxKey), remove: () => setApplication(ANY) }] : []),
          ]}
          onClear={clearFilters}
        />
      ) : null}

      {domain ? <DomainHead domain={domain} name={nameOf(domain)} onBack={() => setDomains([])} /> : null}

      {!sheet && !domain && !q.trim() ? (
        <>
          <SectionTitle icon={Compass} color={colors.accent} title={t('rx.browse')} />
          <View style={styles.grid}>
            {DOMAINS.map((slug) => (
              <DomainTile
                key={slug}
                slug={slug}
                name={nameOf(slug)}
                count={countOf(slug)}
                onPress={() => setDomains([slug])}
              />
            ))}
          </View>
        </>
      ) : null}

      {!sheet ? (
        <>
          <SectionLabel label={t('rx.difficulty')} />
          <ChipRow options={difficultyOptions} value={difficulty} onChange={setDifficulty} style={styles.chips} />
          <SectionLabel label={t('rx.applications')} />
          <ChipRow options={applicationOptions} value={application} onChange={setApplication} style={styles.chips} />
        </>
      ) : null}

      {!filtering && relatedToReading.length ? (
        <>
          <SectionTitle icon={ArrowRight} color={colors.accent} title={t('rx.relatedToReading')} />
          <Shelf>
            {relatedToReading.map((p) => (
              <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={openKey} />
            ))}
          </Shelf>
        </>
      ) : null}

      {/* The count, and once what the tiles' dots mean. */}
      <View style={styles.countRow}>
        <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
          {results.length === 1 ? t('rx.resultOne') : t('rx.results', { n: results.length })}
        </AppText>
        {results.length ? <LevelLegend /> : null}
      </View>

      {sheet ? (
        <BottomSheet
          visible={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={t('rx.filters')}
          footer={
            <View style={styles.sheetFooter}>
              <Button label={t('rx.reset')} kind="ghost" onPress={clearFilters} disabled={activeFilters === 0} />
              <Button
                label={results.length === 1 ? t('rx.showResultOne') : t('rx.showResults', { n: results.length })}
                onPress={() => setSheetOpen(false)}
                style={styles.flex}
              />
            </View>
          }
        >
          <SheetLabel label={t('rx.domain')} hint={t('rx.pickAny')} first />
          <View style={styles.sheetGrid}>
            {DOMAINS.map((slug) => (
              <DomainOption key={slug} slug={slug} name={nameOf(slug)} count={countOf(slug)} selected={domains.includes(slug)} onPress={() => toggleDomain(slug)} />
            ))}
          </View>
          <SheetLabel label={t('rx.difficulty')} hint={t('rx.pickOne')} />
          <ChipRow options={difficultyOptions} value={difficulty} onChange={setDifficulty} wrap style={styles.sheetChips} />
          <SheetLabel label={t('rx.applications')} hint={t('rx.pickOne')} />
          <ChipRow options={applicationOptions} value={application} onChange={setApplication} wrap style={styles.sheetChips} />
        </BottomSheet>
      ) : null}
    </View>
  );

  return (
    <FlashList
      ref={listRef}
      data={rows}
      renderItem={renderItem}
      keyExtractor={rowKey}
      getItemType={rowType}
      ListHeaderComponent={top}
      ListEmptyComponent={<EmptyState icon={MagnifyingGlass} message={t('rx.noResults')} />}
      ItemSeparatorComponent={Gap}
      ListFooterComponent={<View style={styles.end} />}
      refreshControl={
        <RefreshControl
          refreshing={catalog.isRefetching}
          onRefresh={() => {
            tick();
            void catalog.refetch();
          }}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
});

const rowKey = (row: Row) => (row.kind === 'paper' ? row.paper.key : 'completed');
const rowType = (row: Row) => row.kind;

/** The head of the Completed section, set off from the papers above by a rule. */
function CompletedHead() {
  const t = useRxT();
  const colors = useColors();
  return (
    <View style={styles.completedHead}>
      <View style={[styles.rule, { backgroundColor: colors.border }]} />
      <SectionTitle icon={CheckCircle} color={colors.accent} title={t('rx.status.completed')} />
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

function DomainTile(props: { slug: string; name: string; count: number; onPress: () => void }) {
  return (
    <BlockScope>
      <DomainTileBody {...props} />
    </BlockScope>
  );
}

function DomainTileBody({ slug, name, count, onPress }: { slug: string; name: string; count: number; onPress: () => void }) {
  const area = useArea(slug);
  const { face, edge } = useAreaBlock(slug);
  const t = useRxT();
  return (
    <RaisedTap onPress={onPress} face={face} edge={edge} style={styles.tile} accessibilityLabel={name}>
      <AreaGlyph slug={slug} size={24} weight="bold" color={area.ink} />
      <AppText variant="bodyStrong" numberOfLines={2}>
        {name}
      </AppText>
      <AppText variant="caption" tone="textSecondary">
        {t('rx.results', { n: count })}
      </AppText>
    </RaisedTap>
  );
}

/**
 * The filter button beside the search box (sheet mode): the search box's own white and hairline
 * while no filter is on; filled with ink, like a chosen chip, with the number on, once any is.
 */
function FilterButton({ count, onPress }: { count: number; onPress: () => void }) {
  const t = useRxT();
  const colors = useColors();
  const on = count > 0;
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={on ? t('rx.filtersOn', { n: count }) : t('rx.filters')}
      style={[styles.filterButton, { backgroundColor: on ? colors.inverse : colors.surface, borderColor: on ? colors.inverse : colors.border }]}
    >
      <FunnelSimple size={20} weight={on ? 'fill' : 'bold'} color={on ? colors.onInverse : colors.text} />
      {on ? (
        <AppText variant="label" weight="semibold" style={{ color: colors.onInverse }}>
          {count}
        </AppText>
      ) : null}
    </Tap>
  );
}

/** A filter group's name in the sheet, with how many may be chosen across from it. */
function SheetLabel({ label, hint, first }: { label: string; hint: string; first?: boolean }) {
  return (
    <View style={[styles.sheetLabel, first ? styles.sheetLabelFirst : null]}>
      <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
        {label}
      </AppText>
      <AppText variant="caption" tone="textTertiary">
        {hint}
      </AppText>
    </View>
  );
}

/** What is filtering the list, each removable on its own, and Clear all. */
function ActiveFilters({ items, onClear }: { items: { key: string; label: string; remove: () => void }[]; onClear: () => void }) {
  const t = useRxT();
  const colors = useColors();
  return (
    <View style={styles.active}>
      {items.map((item) => (
        <Tap
          key={item.key}
          onPress={item.remove}
          accessibilityRole="button"
          accessibilityLabel={t('rx.removeFilter', { name: item.label })}
          style={[styles.activeChip, { backgroundColor: colors.inverse }]}
        >
          <AppText variant="label" weight="semibold" numberOfLines={1} style={{ color: colors.onInverse }}>
            {item.label}
          </AppText>
          <X size={14} weight="bold" color={colors.onInverse} />
        </Tap>
      ))}
      <Tap onPress={onClear} hitSlop={8} accessibilityRole="button" style={styles.clearAll}>
        <AppText variant="label" tone="accent">
          {t('rx.clearAll')}
        </AppText>
      </Tap>
    </View>
  );
}

/**
 * A domain in the filter sheet, chosen alongside others: white with a hollow ring while off; washed
 * in the domain's colour on its own ledge, with a filled check, while on.
 */
function DomainOption(props: { slug: Domain; name: string; count: number; selected: boolean; onPress: () => void }) {
  // Only a chosen option is a coloured face; an unchosen one is a page surface (black in dark).
  if (!props.selected) return <DomainOptionBody {...props} />;
  return (
    <BlockScope>
      <DomainOptionBody {...props} />
    </BlockScope>
  );
}

function DomainOptionBody({ slug, name, count, selected, onPress }: { slug: Domain; name: string; count: number; selected: boolean; onPress: () => void }) {
  const t = useRxT();
  const colors = useColors();
  const area = useArea(slug);
  const { face, edge } = useAreaBlock(slug);
  return (
    <RaisedTap
      onPress={onPress}
      face={selected ? face : colors.surface}
      edge={selected ? edge : colors.edge}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={name}
      style={styles.option}
    >
      <AreaGlyph slug={slug} size={20} weight="bold" color={area.ink} />
      <View style={styles.flex}>
        <AppText variant="label" weight="semibold" numberOfLines={2}>
          {name}
        </AppText>
        <AppText variant="caption" tone="textSecondary">
          {t('rx.results', { n: count })}
        </AppText>
      </View>
      {selected ? <CheckCircle size={20} weight="fill" color={area.ink} /> : <Circle size={20} color={colors.textTertiary} />}
    </RaisedTap>
  );
}

/** A domain opened in place: back to all domains, its name, and its topics to follow. */
function DomainHead({ domain, name, onBack }: { domain: Domain; name: string; onBack: () => void }) {
  const t = useRxT();
  const area = useArea(domain);
  const topics = useTopics(domain);
  return (
    <View style={styles.domainHead}>
      <View style={styles.domainTitle}>
        <IconButton icon={ArrowLeft} label={t('rx.allDomains')} onPress={onBack} />
        <AreaGlyph slug={domain} size={22} weight="bold" color={area.ink} />
        <AppText variant="display" style={styles.flex} numberOfLines={2}>
          {name}
        </AppText>
      </View>
      <SectionLabel label={t('rx.topics')} />
      <View style={styles.topicWrap}>
        {(topics.data ?? []).map((topic) => (
          <FollowChip key={topic.slug} slug={topic.slug} name={topic.name} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  end: { height: space.x5 },
  searchRow: { flexDirection: 'row', gap: space.sm, marginHorizontal: layout.screenPadding, marginTop: space.md },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.md,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: layout.screenPadding },
  tile: { width: '47%', flexGrow: 1, padding: space.lg, gap: space.xs, minHeight: 112 },
  chips: { flexGrow: 0 },
  filterButton: { minWidth: 44, height: 44, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  active: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.md },
  activeChip: { height: 32, paddingHorizontal: space.md, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  clearAll: { height: 32, justifyContent: 'center', paddingHorizontal: space.xs },
  sheetLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, paddingTop: space.xxl, paddingBottom: space.sm },
  sheetLabelFirst: { paddingTop: space.xs },
  sheetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding },
  option: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, minHeight: 64 },
  sheetChips: { paddingHorizontal: layout.screenPadding },
  sheetFooter: { flexDirection: 'row', gap: space.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.md },
  completedHead: { marginTop: space.md },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: layout.screenPadding },
  gap: { height: space.md },
  domainHead: { paddingTop: space.sm },
  domainTitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: layout.screenPadding - 10 },
  topicWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPadding },
});
