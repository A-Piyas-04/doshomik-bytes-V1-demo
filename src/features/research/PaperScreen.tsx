import { BRIEF_SECTION_ORDER, paperBrief, type BriefSectionKey } from '@doshomik/shared/papers';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedRef, useAnimatedScrollHandler, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useLearnFirst, useToggleSave } from '@/api/research';
import { useComments } from '@/api/social';
import { compactNumber, useLang, useT } from '@/i18n';
import type { Lang } from '@/lib/prefs';
import { copyLink, openExternal, shareLink } from '@/lib/share';
import { BlockScope, PageScope, useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { showActions } from '@/ui/ActionSheet';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ArrowSquareOut, ArrowUpRight, BookmarkSimple, Code, DotsThree, FilePdf, FileText, LinkGlyph, PaperPlaneTilt, Notebook } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { go } from '@/shell/nav';
import { useTabBarOnScroll } from '@/shell/tabBarScroll';
import { HeroAreaPill } from '../fields';
import { useArea, type ColorBlock } from '@/theme/area';
import { BLOCK } from '@/ui/Raised';
import { BriefHero, BriefTabs } from './brief/BriefHeader';
import { BriefSummary, SUMMARY_GAP } from './brief/BriefSummary';
import { DiscussionPanel } from './brief/DiscussionPanel';
import { explainerOf, sectionVideosOf } from './brief/section-videos';
import { SectionProgress } from './brief/SectionProgress';
import { useTabSwap } from './brief/useTabSwap';
import { VideoTab } from './brief/VideoTab';
import { KeyConceptsLink } from './KeyConceptsLink';
import { usePaperDetail } from './library';
import { pickCard } from './paper-text';
import { DiscussionTab, SummaryTab } from './PaperSections';
import { NoteSheet } from './NoteSheet';
import { Reveal, SmoothHeight } from '@/ui/Reveal';

type Tab = 'video' | 'summary' | 'discussion';

// Demo only (owner, 21 Dec 2026): no Connections tab on any paper.
const BRIEF_TABS: readonly Tab[] = ['video', 'summary'];
const CARD_TABS: readonly Tab[] = ['summary', 'discussion'];

/** The space above a brief tab's content. */
const PAGE_TOP = space.lg;

/**
 * The paper: one scrolling page in layers. First what it is (meta, title, authors) on a block
 * washed in the paper's area colour, which carries on from the header and ends on a 4 dp ledge of
 * the same colour, deeper (owner, 5 Dec 2026: blocks read as raised, no shadow). At its
 * end, "Key concepts": the optional way to the ideas the paper builds on. Below, three in-page tabs keep
 * the rest out of the way: Summary (the paper in 11 parts, on a tree that grows with this page's scroll)
 * and Discussion; the reading itself stays calm on the white page. Open paper is an icon in the header, always
 * there, and a full-width button at the end of the summary (24 Dec 2026: it was a pinned bottom bar),
 * and the app's tab bar slides away as you read down (shell/tabBarScroll). (The reading tracker that sat beside it, Mark read and its three steps, was
 * removed on 13 Dec 2026; the private note moved to the options menu.)
 *
 * A paper with a brief (the five-section summary, `@doshomik/shared/papers` briefs) opens on Video
 * instead, with Video | Summary (demo only: no Connections tab): Video is one overview of the paper, and the Summary
 * is the main takeaway and the five sections, all open, with the discussion at the end. Five thin
 * segments under the tabs show the section you are in, and a section with a short video has a play
 * button that opens it on a page of its own (brief/BreakdownViewer). Every other paper keeps the tabs and the tree above. On every paper the tab
 * content slides out and in on each change (§27.1; all papers since 14 Dec 2026). §27.
 */
export function PaperScreen({ id }: { id: string }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const paper = usePaperDetail(id);
  const learnFirst = useLearnFirst(id);
  const area = useArea(paper.data?.field.slug);
  const hero = area.block;
  const discussion = useComments({ kind: 'papers', id });
  const toggleSave = useToggleSave();
  const brief = paperBrief(id);
  const swap = useTabSwap<Tab>(brief ? 'video' : 'summary', brief ? BRIEF_TABS : CARD_TABS, true);
  const tab = swap.tab;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // The header block's height, which is also where the tabs pin.
  const [tabsY, setTabsY] = useState(0);
  const [partHeights, setPartHeights] = useState<Partial<Record<BriefSectionKey | 'takeaway', number>>>({});
  const [cardLang, setCardLang] = useState<Lang | null>(null);
  const [showAllAuthors, setShowAllAuthors] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [titleInHeader, setTitleInHeader] = useState(false);
  const [viewportH, setViewportH] = useState(0);
  const scrollY = useSharedValue(0);
  const maxScroll = useSharedValue(0);
  const titleShown = useSharedValue(false);
  const trackTabBar = useTabBarOnScroll();
  // The floating tab bar covers this much of the page's end.
  const barSpace = layout.tabBarHeight + insets.bottom;

  // Where each section starts, added up from heights: a block's height is reported whenever it
  // changes, but on web its position isn't.
  const starts = useSharedValue<number[]>([]);
  const onPartHeight = useCallback((key: BriefSectionKey | 'takeaway', height: number) => setPartHeights((all) => (all[key] === height ? all : { ...all, [key]: height })), []);
  useEffect(() => {
    let y = tabsY + PAGE_TOP + (partHeights.takeaway ?? 0) + SUMMARY_GAP;
    starts.set(
      BRIEF_SECTION_ORDER.map((key) => {
        const top = y;
        y += (partHeights[key] ?? 0) + SUMMARY_GAP;
        return top;
      }),
    );
  }, [tabsY, partHeights, starts]);

  const data = paper.data;
  const picked = useMemo(() => (data ? pickCard(data, cardLang ?? lang) : null), [data, cardLang, lang]);
  const tabs = useMemo(() => {
    if (brief) {
      return [
        { value: 'video' as const, label: t('paper.tabVideo') },
        { value: 'summary' as const, label: t('paper.tabSummary') },
      ];
    }
    const count = discussion.items.length;
    const discussionLabel = count && !discussion.hasNextPage ? t('paper.tabDiscussionCount', { n: count }) : t('paper.tabDiscussion');
    return [
      { value: 'summary' as const, label: t('paper.tabSummary') },
      { value: 'discussion' as const, label: discussionLabel },
    ];
  }, [brief, discussion.items.length, discussion.hasNextPage, t]);

  // On the UI thread: the summary's tree grows with scrollY; the header title flips only when it crosses.
  const onScroll = useAnimatedScrollHandler((event) => {
    const max = event.contentSize.height - event.layoutMeasurement.height;
    scrollY.value = event.contentOffset.y;
    maxScroll.value = max;
    trackTabBar(event.contentOffset.y, max);
    const past = event.contentOffset.y > 72;
    if (past !== titleShown.value) {
      titleShown.value = past;
      runOnJS(setTitleInHeader)(past);
    }
  });

  if (paper.isPending) return <PaperSkeleton />;
  if (paper.isError || !data) {
    const missing = paper.error instanceof ApiError && paper.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.surface }]}>
        <ScreenHeader compact />
        {missing ? <EmptyState icon={FileText} message={t('post.unavailable')} /> : <ErrorState onRetry={() => void paper.refetch()} />}
      </View>
    );
  }

  const card = picked?.card ?? null;
  const both = !!data.cards.en && !!data.cards.bn;
  const readSummary = () => {
    swap.change('summary');
    if (scrollY.get() > tabsY) scrollRef.current?.scrollTo({ y: tabsY, animated: !reduced });
  };
  const jumpTo = (index: number) => scrollRef.current?.scrollTo({ y: Math.max(0, (starts.get()[index] ?? 0) - space.sm), animated: !reduced });
  const openPaper = () => void openExternal(data.links.open_url);
  const openButton = <Button label={t('paper.openPaper')} trailingIcon={ArrowUpRight} block onPress={openPaper} accessibilityHint={t('common.opensOutside')} />;

  const openMenu = () =>
    showActions({
      actions: [
        { label: t('reading.note'), icon: Notebook, onPress: () => setNoteOpen(true) },
        // A brief's header has no link row: the PDF and code live here (§31).
        ...(brief && data.links.pdf_url ? [{ label: t('paper.pdf'), icon: FilePdf, onPress: () => void openExternal(data.links.pdf_url!) }] : []),
        ...(brief && data.links.code_url ? [{ label: t('paper.code'), icon: Code, onPress: () => void openExternal(data.links.code_url!) }] : []),
        { label: t('common.share'), icon: PaperPlaneTilt, onPress: () => void shareLink(data.share_url, data.title) },
        { label: t('common.copyLink'), icon: LinkGlyph, onPress: () => void copyLink(data.share_url) },
      ],
    });

  const links = [
    { label: t('paper.abstractPage'), url: data.links.open_url },
    data.links.pdf_url ? { label: t('paper.pdf'), url: data.links.pdf_url } : null,
    data.links.code_url ? { label: t('paper.code'), url: data.links.code_url } : null,
  ].filter((link): link is { label: string; url: string } => !!link);

  const metrics = [
    data.citation_count ? t('research.citations', { n: compactNumber(data.citation_count) }) : null,
    data.hf_upvotes ? t('research.upvotes', { n: compactNumber(data.hf_upvotes) }) : null,
    data.arxiv_id ? `arXiv ${data.arxiv_id}` : null,
  ].filter(Boolean);

  const hasConcepts = !!learnFirst.data && learnFirst.data.total > 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader
        compact
        tint={{ bg: hero.face, fg: hero.text }}
        title={titleInHeader ? data.title : ''}
        right={
          <>
            <IconButton icon={ArrowSquareOut} color={hero.text} label={t('paper.openPaper')} onPress={openPaper} />
            <IconButton
              icon={BookmarkSimple}
              weight={data.saved_by_me ? 'fill' : 'regular'}
              color={data.saved_by_me ? colors.accent : hero.text}
              label={data.saved_by_me ? t('research.unsave') : t('research.save')}
              selected={data.saved_by_me}
              onPress={() => toggleSave.mutate({ id, save: !data.saved_by_me })}
            />
            <IconButton icon={DotsThree} weight="bold" color={hero.text} label={t('paper.options')} onPress={openMenu} />
          </>
        }
      />
      <Animated.ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onLayout={(event) => setViewportH(event.nativeEvent.layout.height)}
        contentContainerStyle={styles.content}
      >
        <View onLayout={(event) => setTabsY(event.nativeEvent.layout.height)}>
        {brief ? (
          <BriefHero
            paper={data}
            paint={hero}
            learnFirst={learnFirst.data}
            onLearnFirst={() => go.learnFirst(id)}
          />
        ) : (
        <BlockScope>
          <PaperHero data={data} paint={hero} metrics={metrics} links={links} showAllAuthors={showAllAuthors} onToggleAuthors={() => setShowAllAuthors((v) => !v)} onKeyConcepts={hasConcepts ? () => go.learnFirst(id) : undefined} />
        </BlockScope>
        )}
        </View>

        <View style={{ backgroundColor: colors.surface }}>
          {brief ? (
            <View style={[styles.tabs, { borderBottomColor: colors.divider }]}>
              <BriefTabs options={tabs} value={swap.selected} onChange={swap.change} />
              <Reveal open={swap.selected === 'summary'}>
                <SectionProgress scrollY={scrollY} maxScroll={maxScroll} starts={starts} onJump={jumpTo} />
              </Reveal>
            </View>
          ) : (
            <SegmentedTabs options={tabs} value={swap.selected} onChange={swap.change} />
          )}
        </View>

        {brief ? (
          // The page colour stays put while the content slides over it.
          <View style={[styles.briefBody, { backgroundColor: tab === 'video' ? colors.bg : undefined, paddingBottom: tab === 'summary' ? 0 : barSpace }]}>
            <Animated.View style={swap.style}>
              {tab === 'video' ? (
                <View style={styles.briefPage}>
                  <VideoTab video={brief.video} explainer={explainerOf(data, lang)} onReadSummary={readSummary} />
                </View>
              ) : null}
              {tab === 'summary' ? (
                <>
                  <View style={[styles.briefPage, { backgroundColor: colors.bg }]}>
                    <BriefSummary brief={brief} pdfUrl={data.links.pdf_url} videos={sectionVideosOf(data, lang)} onWatch={(section) => go.paperBreakdown(id, section)} onHeight={onPartHeight} />
                    <View style={styles.openEnd}>{openButton}</View>
                  </View>
                  {/* Not a sixth card: a full-width comment section on the plain surface. */}
                  <DiscussionPanel paperId={id} bottomInset={barSpace} />
                </>
              ) : null}
            </Animated.View>
          </View>
        ) : null}
        {!brief ? (
        <Animated.View style={[swap.style, { paddingBottom: barSpace }]}>
        {tab === 'summary' ? (
          <SummaryTab
            footer={<View style={styles.openRow}>{openButton}</View>}
            paper={data}
            card={card}
            cardLang={
              picked
                ? {
                    lang: picked.lang,
                    both,
                    onChange: setCardLang,
                    note: !both && picked.lang !== lang ? t(picked.lang === 'en' ? 'paper.onlyEnglish' : 'paper.onlyBangla') : null,
                  }
                : undefined
            }
            scroll={viewportH ? { y: scrollY, viewportH } : undefined}
          />
        ) : null}
        {tab === 'discussion' ? <DiscussionTab paperId={id} /> : null}
        </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <NoteSheet paperId={id} saved={data.my_reading?.note ?? null} visible={noteOpen} onClose={() => setNoteOpen(false)} />
    </View>
  );
}


/**
 * The head of a paper without a brief: one solid block in the area's colour. The block and the ink on
 * it are the same in both themes (it is drawn inside BlockScope, so its colours here are the light
 * palette's, §40); the area pill and the New badge are surfaces of the page, black and solid in dark
 * (PageScope, §41).
 */
function PaperHero({
  data,
  paint,
  metrics,
  links,
  showAllAuthors,
  onToggleAuthors,
  onKeyConcepts,
}: {
  data: NonNullable<ReturnType<typeof usePaperDetail>['data']>;
  paint: ColorBlock;
  metrics: (string | null)[];
  links: { label: string; url: string }[];
  showAllAuthors: boolean;
  onToggleAuthors: () => void;
  onKeyConcepts?: () => void;
}) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={[styles.hero, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}>
      <View style={styles.metaLine}>
        <HeroAreaPill field={data.field} />
        <AppText variant="meta" style={{ color: paint.soft }}>
          {String(data.venue ?? data.year ?? '')}
        </AppText>
        <PageScope>
          {data.is_new ? <Tag label={t('common.new')} tone="highlight" /> : data.is_trending ? <Tag label={t('common.trending')} tone="highlight" /> : null}
        </PageScope>
      </View>
      <AppText variant="paperTitle" accessibilityRole="header">
        {data.title}
      </AppText>
      {data.authors ? (
        <Tap feedback="none" onPress={onToggleAuthors} accessibilityState={{ expanded: showAllAuthors }}>
          <SmoothHeight>
            <AppText variant="caption" numberOfLines={showAllAuthors ? undefined : 2} style={{ color: paint.soft }}>
              {data.authors}
            </AppText>
          </SmoothHeight>
        </Tap>
      ) : null}
      {metrics.length ? (
        <AppText variant="caption" style={{ color: paint.soft }}>
          {metrics.join(' · ')}
        </AppText>
      ) : null}
      <View style={styles.links}>
        {links.map((link, index) => (
          <Tap key={link.label} onPress={() => void openExternal(link.url)} style={styles.link} accessibilityRole="link" accessibilityHint={t('common.opensOutside')}>
            {index > 0 ? (
              <AppText variant="label" style={{ color: paint.soft }}>
                {'·  '}
              </AppText>
            ) : null}
            <AppText variant="label" weight="semibold" tone="text">
              {link.label}
            </AppText>
            <ArrowUpRight size={12} color={colors.text} weight="bold" />
          </Tap>
        ))}
      </View>
      {onKeyConcepts ? <KeyConceptsLink onPress={onKeyConcepts} soft={paint.soft} /> : null}
    </View>
  );
}

function PaperSkeleton() {
  const colors = useColors();
  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <ScreenHeader compact />
      <Pulse style={styles.skeleton}>
        <Bone width="45%" height={10} />
        <Bone width="95%" height={26} />
        <Bone width="70%" height={26} />
        <Bone width="60%" height={12} />
        <Bone width="100%" height={18} style={styles.skeletonGap} />
        <Bone width="85%" height={18} />
        <Bone width="100%" height={64} style={styles.skeletonGap} />
      </Pulse>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Flush with the tinted header above, so only the ledge underneath: the block stands on it.
  hero: { paddingHorizontal: layout.screenPadding, paddingTop: space.xs, paddingBottom: space.md, gap: space.sm, borderBottomWidth: BLOCK.bottom },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 36, paddingRight: space.sm },
  // At least the screen's height, so a short tab's page colour runs to the bottom.
  content: { flexGrow: 1 },
  tabs: { borderBottomWidth: StyleSheet.hairlineWidth },
  briefBody: { flexGrow: 1 },
  briefPage: { paddingHorizontal: layout.screenPadding, paddingTop: PAGE_TOP, paddingBottom: space.xl },
  openEnd: { width: '100%', maxWidth: layout.maxTextWidth, alignSelf: 'center', marginTop: SUMMARY_GAP },
  openRow: { paddingHorizontal: layout.screenPadding, paddingTop: space.lg },
  skeleton: { padding: layout.screenPadding, gap: space.md },
  skeletonGap: { marginTop: space.lg },
});
