import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { memo, useCallback, useMemo, useRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useCourses, usePracticeTopics, useTopics } from '@/api/learn';
import { useFields, usePapers, useToggleSave } from '@/api/research';
import { useExplore } from '@/api/social';
import type { Post, Topic } from '@/api/types';
import { countKey, useLang, useT } from '@/i18n';
import { tick } from '@/lib/haptics';
import { go } from '@/shell/nav';
import { useArea, useAreaBlock } from '@/theme/area';
import { BlockScope, PageScope, useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ListFooter } from '@/ui/Bits';
import { ArrowRight, MapTrifold, MagnifyingGlass, Target, type IconComponent } from '@/ui/icons';
import { block, EDGE, RaisedTap } from '@/ui/Raised';
import { GridSkeleton } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { ColorCap } from '@/ui/ColorCap';
import { ALL, AreaGlyph, FieldChips, fieldName } from '../fields';
import { PaperRow } from '../research/PaperRow';
import { ExploreHead, pickForDay, RAIL_GAP, RailSkeleton, SectionError } from './parts';
import { PostTile } from './PostTile';

const GAP = 2;
const PAPER_WIDTH = 286;
const CONCEPT_WIDTH = 220;
const CONCEPT_HEIGHT = 176;

type BlockKind = 'row' | 'bigLeft' | 'bigRight';
interface Block {
  key: string;
  kind: BlockKind;
  posts: Post[];
}
const PATTERN: BlockKind[] = ['bigLeft', 'row', 'bigRight', 'row'];

/**
 * The posts as a mosaic: blocks of three, every other block led by one big tile (a reel first,
 * then an image, then the first post), alternating sides. Pages are 30 posts, so a new page never
 * reshuffles the blocks already on screen.
 */
function toBlocks(posts: Post[]): Block[] {
  const blocks: Block[] = [];
  for (let i = 0, n = 0; i < posts.length; i += 3, n += 1) {
    const chunk = posts.slice(i, i + 3);
    const kind = chunk.length < 3 ? 'row' : PATTERN[n % PATTERN.length]!;
    if (kind !== 'row') {
      const reel = chunk.findIndex((p) => p.type === 'reel');
      const image = chunk.findIndex((p) => p.type === 'image');
      const lead = reel >= 0 ? reel : image >= 0 ? image : 0;
      chunk.unshift(chunk.splice(lead, 1)[0]!);
    }
    blocks.push({ key: chunk.map((p) => p.id).join(':'), kind, posts: chunk });
  }
  return blocks;
}

/**
 * The discovery page, following the chosen area (the URL carries it, so the feed's area circles can
 * link here with one). Top to bottom: the area chips; the chosen area's own block (what it is, how
 * much there is, its roadmap and practice); concepts to explore; trending papers; then the
 * community mosaic. Every section has its own loading shape and its own Retry. Courses live in
 * Learn, not here (the owner removed the course panel on 5 Dec 2026).
 */
export function Discover() {
  const t = useT();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ area?: string }>();
  const area = params.area || ALL;
  const field = area === ALL ? undefined : area;
  const setArea = useCallback((value: string) => router.setParams({ area: value === ALL ? '' : value }), []);
  const explore = useExplore(field);
  const blocks = useMemo(() => toBlocks(explore.items), [explore.items]);
  const small = (Math.min(width, 720) - GAP * 2) / 3;
  const list = useRef(null);
  useScrollToTop(list);

  const renderItem = useCallback(({ item }: { item: Block }) => <MosaicBlock block={item} small={small} />, [small]);
  return (
    <FlashList
      ref={list}
      data={blocks}
      renderItem={renderItem}
      keyExtractor={(item) => item.key}
      getItemType={(item) => item.kind}
      ListHeaderComponent={
        <View>
          {/* The chips close the white band under the search box, which stands on the ledge like any sheet. */}
          <View style={[styles.chipBand, { backgroundColor: colors.surface, borderBottomColor: colors.edge }]}>
            <FieldChips value={area} onChange={setArea} style={styles.chips} />
          </View>
          {field ? <AreaSpotlight slug={field} /> : null}
          <ConceptRail field={field} />
          <TrendingPapers field={field} />
          <ExploreHead title={t('explore.fromPeople')} />
        </View>
      }
      ItemSeparatorComponent={GridGap}
      ListEmptyComponent={
        explore.isPending ? (
          <GridSkeleton rows={3} />
        ) : explore.isError ? (
          <ErrorState onRetry={() => void explore.refetch()} />
        ) : field ? (
          <EmptyState icon={MagnifyingGlass} title={t('explore.emptyTitle')} message={t('explore.emptyArea')} actionLabel={t('explore.showAll')} onAction={() => setArea(ALL)} />
        ) : (
          <EmptyState icon={MagnifyingGlass} title={t('explore.emptyTitle')} message={t('explore.emptyAll')} />
        )
      }
      onEndReached={explore.loadMore}
      onEndReachedThreshold={1.5}
      ListFooterComponent={<ListFooter loading={explore.isFetchingNextPage} />}
      refreshControl={
        <RefreshControl
          refreshing={explore.isRefetching && !explore.isFetchingNextPage}
          onRefresh={() => {
            tick();
            void explore.refetch();
          }}
          tintColor={colors.accent}
        />
      }
      contentContainerStyle={styles.gridContent}
    />
  );
}

function MosaicBlock({ block, small }: { block: Block; small: number }) {
  const big = small * 2 + GAP;
  const [a, b, c] = block.posts;
  if (block.kind === 'row' || !a || !b || !c) {
    return (
      <View style={styles.mosaicRow}>
        {block.posts.map((post) => (
          <PostTile key={post.id} post={post} size={small} />
        ))}
      </View>
    );
  }
  const stack = (
    <View style={styles.stack}>
      <PostTile post={b} size={small} />
      <PostTile post={c} size={small} />
    </View>
  );
  return (
    <View style={styles.mosaicRow}>
      {block.kind === 'bigRight' ? stack : null}
      <PostTile post={a} size={big} />
      {block.kind === 'bigLeft' ? stack : null}
    </View>
  );
}

function GridGap() {
  return <View style={{ height: GAP }} />;
}

/**
 * A chosen area, in its colour: "Learning area", its name and what it is, how much there is to
 * learn ("14 concepts · 6 courses"), and the two ways in, as raised buttons: its roadmap, and
 * practice on it. The area's glyph sits large and faint in the corner, as its mark. The block is
 * the area's solid colour block on a ledge of its deep shade, the same in both themes (BlockScope);
 * its two buttons are surfaces of the page, black in dark (PageScope).
 */
function AreaSpotlight({ slug }: { slug: string }) {
  return (
    <BlockScope>
      <AreaSpotlightBody slug={slug} />
    </BlockScope>
  );
}

function AreaSpotlightBody({ slug }: { slug: string }) {
  const t = useT();
  const lang = useLang();
  const fields = useFields();
  const topics = useTopics(slug);
  const courses = useCourses(slug);
  const paint = useAreaBlock(slug);
  const info = fields.data?.find((f) => f.slug === slug);
  if (!info) return null;
  const conceptCount = topics.data?.length;
  const courseCount = courses.isPending ? undefined : courses.items.length;
  const counts = [
    conceptCount ? t(countKey(conceptCount, 'explore.conceptOne', 'explore.conceptCount'), { n: conceptCount }) : null,
    courseCount ? t(countKey(courseCount, 'explore.courseOne', 'explore.courseCount'), { n: courses.hasNextPage ? `${courseCount}+` : courseCount }) : null,
  ].filter(Boolean);
  return (
    <View style={[styles.spotlight, block(paint.face, paint.edge)]}>
      <AreaGlyph slug={slug} size={120} weight="fill" color={paint.back} style={styles.spotGlyph} />
      <AppText variant="label" weight="semibold" style={{ color: paint.ink }}>
        {t('explore.learningArea')}
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {fieldName(info, lang)}
      </AppText>
      {info.description ? (
        <AppText variant="body" numberOfLines={3} style={[styles.spotText, { color: paint.soft }]}>
          {info.description}
        </AppText>
      ) : null}
      {counts.length ? (
        <AppText variant="label" weight="semibold" style={styles.spotText}>
          {counts.join(' · ')}
        </AppText>
      ) : null}
      <View style={styles.spotActions}>
        <PageScope>
          <SpotAction icon={MapTrifold} label={t('explore.roadmap')} slug={slug} onPress={() => go.roadmaps(slug)} />
          <SpotAction icon={Target} label={t('explore.practiseArea')} slug={slug} onPress={() => go.practiceSession({ field: slug })} />
        </PageScope>
      </View>
    </View>
  );
}

/** A way in from the spotlight: a raised button in the page's own theme (black in dark), the area's ink on it. */
function SpotAction({ icon: Icon, label, slug, onPress }: { icon: IconComponent; label: string; slug: string; onPress: () => void }) {
  const ink = useArea(slug).ink;
  return (
    <RaisedTap onPress={onPress} style={styles.spotAction} accessibilityLabel={label}>
      <Icon size={16} weight="bold" color={ink} />
      <AppText variant="label" weight="semibold" tone="text">
        {label}
      </AppText>
    </RaisedTap>
  );
}

/**
 * Concepts to explore: eight concepts on raised cards, a different eight each day (in the chosen
 * area, or across all). A card is the concept's area, its name, what it is, and where a tap goes:
 * "Practise it" when it has questions, else "Open concept". A solid cap of its area's colour runs
 * across its top, as on Learn's concept sheets.
 */
function ConceptRail({ field }: { field?: string }) {
  const t = useT();
  const topics = useTopics(field);
  const practice = usePracticeTopics();
  const picks = useMemo(() => pickForDay((topics.data ?? []).filter((topic) => topic.summary), 8, field ?? ''), [topics.data, field]);
  const practisable = useMemo(() => new Set((practice.data ?? []).map((topic) => topic.slug)), [practice.data]);
  if (topics.isSuccess && !picks.length) return null;
  return (
    <View>
      <ExploreHead title={t('explore.concepts')} />
      {topics.isPending ? (
        <RailSkeleton width={CONCEPT_WIDTH} height={CONCEPT_HEIGHT} />
      ) : topics.isError ? (
        <SectionError onRetry={() => void topics.refetch()} />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
          {picks.map((topic) => (
            <ConceptCard key={topic.slug} topic={topic} practisable={practisable.has(topic.slug)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const ConceptCard = memo(function ConceptCard({ topic, practisable }: { topic: Topic; practisable: boolean }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const area = useArea(topic.field?.slug);
  return (
    <RaisedTap onPress={() => go.topic(topic.slug)} style={styles.concept} accessibilityLabel={`${topic.name}. ${topic.summary ?? ''}`}>
      {topic.field ? <ColorCap color={area.solid} /> : null}
      {topic.field ? (
        <View style={styles.conceptArea}>
          <AreaGlyph slug={topic.field.slug} size={16} weight="duotone" color={area.ink} />
          <AppText variant="caption" weight="semibold" numberOfLines={1} style={[styles.shrink, { color: area.ink }]}>
            {fieldName(topic.field, lang)}
          </AppText>
        </View>
      ) : null}
      <AppText variant="bodyStrong" numberOfLines={2}>
        {topic.name}
      </AppText>
      <AppText variant="caption" tone="textSecondary" numberOfLines={3} style={styles.flex}>
        {topic.summary}
      </AppText>
      <View style={styles.conceptFoot}>
        <AppText variant="label" weight="semibold" tone="accent">
          {practisable ? t('explore.conceptPractise') : t('explore.conceptOpen')}
        </AppText>
        <ArrowRight size={14} weight="bold" color={colors.accent} />
      </View>
    </RaisedTap>
  );
});

/** Trending papers, as raised cards on a rail; "See all" opens the Research tab. */
function TrendingPapers({ field }: { field?: string }) {
  const t = useT();
  const papers = usePapers({ field, sort: 'trend' });
  const toggleSave = useToggleSave();
  const onSave = useCallback((id: string, save: boolean) => toggleSave.mutate({ id, save }), [toggleSave]);
  if (papers.isSuccess && !papers.items.length) return null;
  return (
    <View>
      <ExploreHead title={t('explore.trendingPapers')} action={t('common.seeAll')} onAction={go.research} />
      {papers.isPending ? (
        <RailSkeleton width={PAPER_WIDTH} height={212} />
      ) : papers.isError ? (
        <SectionError onRetry={() => void papers.refetch()} />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
          {papers.items.slice(0, 8).map((paper) => (
            <PaperRow key={paper.id} paper={paper} width={PAPER_WIDTH} raised onOpen={go.paper} onToggleSave={onSave} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  chipBand: { borderBottomWidth: EDGE.bottom },
  chips: { flexGrow: 0, paddingTop: space.xxs, paddingBottom: space.md },
  gridContent: { paddingBottom: space.x4 },
  spotlight: { marginHorizontal: layout.screenPadding, marginTop: space.lg, borderRadius: radius.lg, padding: space.lg, gap: space.xs, overflow: 'hidden', minHeight: 168 },
  // Solid, in the colour's full strength (light) or deep shade (dark): no see-through ornament.
  spotGlyph: { position: 'absolute', right: -18, bottom: -22 },
  // Clear of the solid glyph in the corner.
  spotText: { maxWidth: '72%' },
  spotActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  spotAction: { flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xxs, minHeight: 44, paddingHorizontal: space.md },
  rail: { paddingHorizontal: layout.screenPadding, gap: RAIL_GAP, paddingBottom: space.xxs },
  concept: { width: CONCEPT_WIDTH, height: CONCEPT_HEIGHT, padding: space.lg, gap: space.xs + space.xxs, overflow: 'hidden' },
  conceptArea: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  conceptFoot: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  mosaicRow: { flexDirection: 'row', gap: GAP },
  stack: { gap: GAP },
});
