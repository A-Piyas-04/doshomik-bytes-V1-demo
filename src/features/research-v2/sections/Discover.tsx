import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useInterests } from '@/api/research';
import { useLang } from '@/i18n';
import { tick } from '@/lib/haptics';
import { useArea, useAreaBlock } from '@/theme/area';
import { BlockScope, PageScope, useColors } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { SectionTitle } from '@/ui/Bits';
import { ChipRow } from '@/ui/Chips';
import { ArrowRight, BookOpen, Compass, Lightbulb, Path, Plant, Sparkle, Spiral, StarFour } from '@/ui/icons';
import { RaisedTap } from '@/ui/Raised';
import { EmptyState } from '@/ui/States';
import { DifficultyTag, DomainTag, headlineOf, RxPaperCard, Shelf, TrailCard, useTopicNames } from '../components';
import { useRxCatalog, useRxTrails, type RxCatalog } from '../data';
import type { RxPaper } from '../model';
import { rxGo } from '../nav';
import { discoverList, reasonFor, type DiscoverFilter, type Signals } from '../recommend';
import { useRx } from '../store';
import { useRxT } from '../strings';

/**
 * Discover: the landing page of V2, a magazine rather than a search box. A featured story, then
 * shelves (picked for you, beginner friendly, curious discoveries, classics, learning trails,
 * evolution timelines), then the feed for the chosen filter. Headlines lead; no abstracts.
 */
export function Discover({ onExplore }: { onExplore: () => void }) {
  const t = useRxT();
  const colors = useColors();
  const catalog = useRxCatalog();
  const trails = useRxTrails(catalog);
  const signals = useSignals(catalog);
  const topicName = useTopicNames();
  const [filter, setFilter] = useState<DiscoverFilter>('for-you');

  const feed = useMemo(() => discoverList(catalog.papers, filter, signals), [catalog.papers, filter, signals]);
  const forYou = useMemo(() => discoverList(catalog.papers, 'for-you', signals), [catalog.papers, signals]);
  const reading = catalog.papers.filter((p) => p.status === 'reading');
  const hero = feed[0];
  const reasonText = (paper: RxPaper) => {
    const r = reasonFor(paper, signals, topicName);
    if (!r) return null;
    return r.kind === 'topic' ? t('rx.because', { topic: r.topic }) : t('rx.becauseField');
  };

  const filters = [
    { value: 'for-you' as const, label: t('rx.f.forYou'), icon: Sparkle },
    { value: 'following' as const, label: t('rx.f.following'), icon: Compass },
    { value: 'beginner' as const, label: t('rx.f.beginner'), icon: Plant },
    { value: 'classic' as const, label: t('rx.f.classic'), icon: StarFour },
  ];

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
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
    >
      <ChipRow options={filters} value={filter} onChange={setFilter} style={styles.chips} />

      {catalog.apiError ? (
        <AppText variant="caption" tone="textSecondary" style={styles.offline}>
          {t('rx.offline')}
        </AppText>
      ) : null}

      {filter === 'following' && feed.length === 0 ? (
        <EmptyState icon={Compass} title={t('rx.followingEmptyTitle')} message={t('rx.followingEmpty')} actionLabel={t('rx.goExplore')} onAction={onExplore} />
      ) : (
        <>
          {hero ? <Hero paper={hero} reason={reasonText(hero)} /> : null}

          {filter === 'for-you' ? (
            <>
              {reading.length ? (
                <>
                  <SectionTitle icon={BookOpen} color={colors.accent} title={t('rx.continue')} />
                  <Shelf>
                    {reading.map((p) => (
                      <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
                    ))}
                  </Shelf>
                </>
              ) : null}
              <SectionTitle icon={Sparkle} color={colors.accent} title={t('rx.picked')} />
              <Shelf>
                {forYou.slice(1, 7).map((p) => (
                  <RxPaperCard key={p.key} paper={p} variant="rail" reason={reasonText(p)} onOpen={rxGo.paper} />
                ))}
              </Shelf>
              <SectionTitle icon={Plant} color={colors.accent} title={t('rx.startHere')} />
              <Shelf>
                {catalog.papers
                  .filter((p) => p.difficulty === 'beginner' && p.status !== 'completed')
                  .slice(0, 8)
                  .map((p) => (
                    <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
                  ))}
              </Shelf>
              <SectionTitle icon={Path} color={colors.accent} title={t('rx.featuredTrails')} />
              <Shelf>
                {trails.learning.slice(0, 6).map((trail) => (
                  <TrailCard key={trail.id} trail={trail} width={264} onOpen={rxGo.trail} />
                ))}
              </Shelf>
              <SectionTitle icon={Lightbulb} color={colors.highlightText} title={t('rx.curious')} />
              <Shelf>
                {catalog.papers
                  .filter((p) => p.curious)
                  .map((p) => (
                    <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
                  ))}
              </Shelf>
              <SectionTitle icon={Spiral} color={colors.highlightText} title={t('rx.featuredEvolution')} />
              <Shelf>
                {trails.evolution.map((trail) => (
                  <TrailCard key={trail.id} trail={trail} width={264} onOpen={rxGo.trail} />
                ))}
              </Shelf>
              <SectionTitle icon={StarFour} color={colors.highlightText} title={t('rx.classics')} />
              <Shelf>
                {discoverList(catalog.papers, 'classic', signals)
                  .slice(0, 8)
                  .map((p) => (
                    <RxPaperCard key={p.key} paper={p} variant="rail" onOpen={rxGo.paper} />
                  ))}
              </Shelf>
            </>
          ) : null}

          {feed.length > 1 ? (
            <>
              <SectionTitle icon={BookOpen} color={colors.text} title={t('rx.feed')} />
              <View style={styles.list}>
                {feed.slice(1).map((p) => (
                  <RxPaperCard key={p.key} paper={p} reason={filter === 'for-you' || filter === 'following' ? reasonText(p) : null} onOpen={rxGo.paper} />
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

/** The featured story: one washed block on its ledge, the headline large. */
function Hero(props: { paper: RxPaper; reason: string | null }) {
  return (
    <BlockScope>
      <HeroBody {...props} />
    </BlockScope>
  );
}

function HeroBody({ paper, reason }: { paper: RxPaper; reason: string | null }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const area = useArea(paper.domain);
  const { face, edge } = useAreaBlock(paper.domain);
  return (
    <View style={styles.heroWrap}>
      <RaisedTap onPress={() => rxGo.paper(paper.key)} face={face} edge={edge} style={styles.hero} accessibilityLabel={headlineOf(paper, lang)}>
        <AppText variant="meta" style={{ color: area.ink }}>
          {t('rx.featured')}
        </AppText>
        <AppText variant="display">{headlineOf(paper, lang)}</AppText>
        {paper.editorial ? (
          <AppText variant="body" tone="textSecondary" numberOfLines={3}>
            {paper.editorial.simple}
          </AppText>
        ) : null}
        {reason ? (
          <AppText variant="caption" weight="semibold" tone="accent">
            {reason}
          </AppText>
        ) : null}
        {/* Badges are page surfaces: solid in dark, not the light palette's washes (PageScope). */}
        <PageScope>
          <View style={styles.heroFoot}>
            <DomainTag slug={paper.domain} name={paper.domainName} />
            {paper.difficulty ? <DifficultyTag difficulty={paper.difficulty} /> : null}
          </View>
        </PageScope>
        <View style={styles.heroCta}>
          <AppText variant="label" weight="semibold">
            {t('rx.readStory')}
          </AppText>
          <ArrowRight size={16} weight="bold" color={colors.text} />
        </View>
      </RaisedTap>
    </View>
  );
}

/** What Discover ranks by: followed topics, the real field interests and how far you are. */
export function useSignals(catalog: RxCatalog): Signals {
  const follows = useRx((s) => s.follows);
  const interests = useInterests();
  const completedCount = catalog.papers.filter((p) => p.status === 'completed').length;
  const interestSlugs = useMemo(() => (interests.data ?? []).map((i) => i.slug), [interests.data]);
  return useMemo(() => ({ follows, interests: interestSlugs, completedCount }), [follows, interestSlugs, completedCount]);
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: space.x5 },
  chips: { flexGrow: 0, paddingTop: space.md, paddingBottom: space.sm },
  offline: { paddingHorizontal: layout.screenPadding, paddingBottom: space.sm },
  heroWrap: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm },
  hero: { padding: space.xl, gap: space.sm },
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap', marginTop: space.xs },
  heroCta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xs },
  list: { gap: space.md },
});
