import { paperBrief } from '@doshomik/shared/papers';
import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTopics } from '@/api/learn';
import { usePaper } from '@/api/research';
import { useLang } from '@/i18n';
import { useArea, useAreaBlock, useLevelDot, usePaperTileAura, useToneBlock } from '@/theme/area';
import { BlockScope, PageScope, useColors, usePageColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Bits';
import { Chip } from '@/ui/Chips';
import { IconButton } from '@/ui/IconButton';
import { BookmarkSimple, Check, CheckCircle, Flame, Path, Plant, Play, Plus, Spiral, Tree, type IconComponent } from '@/ui/icons';
import { EDGE, RaisedTap } from '@/ui/Raised';
import { ProgressBar } from '@/ui/ProgressBar';
import { Tap } from '@/ui/Tap';
import { areaAbbreviation, fieldName } from '../fields';
import { explainerOf, sectionVideosOf } from '../research/brief/section-videos';
import { summaryMinutes } from '../research/read-time';
import { useRxActions } from './data';
import type { Difficulty, RxPaper, RxTrail } from './model';
import { useRx } from './store';
import { useRxT, type RxKey } from './strings';
import { toast } from '@/ui/Toast';
import { tick } from '@/lib/haptics';

// ---------- Small helpers ----------

const DIFF: Record<Difficulty, { key: RxKey; icon: IconComponent; tone: 'accent' | 'highlight' | 'neutral' }> = {
  beginner: { key: 'rx.diff.beginner', icon: Plant, tone: 'accent' },
  intermediate: { key: 'rx.diff.intermediate', icon: Tree, tone: 'highlight' },
  advanced: { key: 'rx.diff.advanced', icon: Flame, tone: 'neutral' },
};

export function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  const t = useRxT();
  const d = DIFF[difficulty];
  return <Tag label={t(d.key)} tone={d.tone} icon={d.icon} />;
}

/**
 * An area's badge: its short label in its colour, no glyph (owner, 14 Dec 2026: "just ML"). `small`
 * on a paper tile, so the label sits well under the headline ("as big as the title… looks so bad").
 */
export function DomainTag({ slug, name, size }: { slug: string; name: string | null; size?: 'regular' | 'small' }) {
  const lang = useLang();
  const area = useArea(slug);
  return <Tag label={areaAbbreviation({ slug, name: name ?? slug }, lang)} color={area} size={size} />;
}

/**
 * A paper's level as a small dot, no words: green beginner, yellow intermediate, red advanced
 * (colours in theme/areaColors.ts). Screen readers hear the level.
 */
export function LevelDot({ difficulty }: { difficulty: Difficulty }) {
  const t = useRxT();
  const dot = useLevelDot(difficulty);
  return <View accessible accessibilityLabel={t(DIFF[difficulty].key)} style={[styles.dot, { backgroundColor: dot.fill, borderColor: dot.ring }]} />;
}

/** What the dots mean, once, above a list of tiles: each dot with its level's name. */
export function LevelLegend() {
  const t = useRxT();
  return (
    <View style={styles.legend} accessible={false}>
      {DIFFICULTY_ORDER.map((level) => (
        <View key={level} style={styles.legendItem}>
          <LevelDot difficulty={level} />
          <AppText variant="caption" tone="textSecondary">
            {t(DIFF[level].key)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const DIFFICULTY_ORDER: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

/** The headline in the reader's language (Bangla when written), else the original title. */
export function headlineOf(paper: RxPaper, lang: 'en' | 'bn'): string {
  const h = paper.editorial?.headline;
  if (!h) return paper.title;
  return (lang === 'bn' && h.bn) || h.en;
}

/** Real topic names by slug (the Learn topics), with a readable fallback. */
export function useTopicNames() {
  const topics = useTopics();
  return useMemo(() => {
    const map = new Map((topics.data ?? []).map((tp) => [tp.slug, tp.name]));
    return (slug: string) => map.get(slug) ?? slug.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }, [topics.data]);
}

export function StatusTag({ status }: { status: RxPaper['status'] }) {
  const t = useRxT();
  if (status === 'none') return null;
  return <Tag label={t(status === 'completed' ? 'rx.status.completed' : 'rx.status.reading')} tone="accent" icon={status === 'completed' ? CheckCircle : undefined} />;
}

// ---------- Paper tile ----------

interface CardProps {
  paper: RxPaper;
  onOpen: (key: string) => void;
  /** `rail`: fixed width for horizontal shelves; `card`: a full-width list tile. */
  variant?: 'card' | 'rail';
  reason?: string | null;
  style?: StyleProp<ViewStyle>;
}

/**
 * A paper as a compact tile (owner, 14 Dec 2026: tiles, not tall boxes, so more papers fit on a
 * screen). The headline first, in the serif, semibold and a size down, a face no other text on the
 * page uses; under it one quiet line: its area as a short label (ML, DL, CV, Transformers, LLM), the
 * year and how long our summary takes to read (24 Dec 2026). A paper with a video shows its poster,
 * small, with a play mark; one without has no empty frame, just more room for the headline. On the
 * right its level as a muted dot over the bookmark. No original title or reading badge: finished
 * papers gather in their own Completed section at the end of the list (ExploreSection). No border in the area's
 * colour either: every tile wears the same edge (areaColors.ts `PAPER_TILE`: solid ink in light,
 * warm beige in dark) on the app's raised edge and press (1.5 dp rim, 3 dp ledge).
 */
export const RxPaperCard = memo(function RxPaperCard({ paper, onOpen, variant = 'card', reason, style }: CardProps) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const aura = usePaperTileAura();
  const actions = useRxActions();
  const [pressed, setPressed] = useState(false);
  const rail = variant === 'rail';
  const headline = headlineOf(paper, lang);
  const video = usePaperVideo(paper);
  const minutes = paper.apiId ? summaryMinutes(paper.apiId) : null;
  const facts = [paper.year ? String(paper.year) : null, minutes ? t('rx.minRead', { n: minutes }) : null].filter(Boolean);
  const spoken = [headline, fieldName({ slug: paper.domain, name: paper.domainName ?? paper.domain }, lang), paper.difficulty ? t(DIFF[paper.difficulty].key) : null, ...facts, video ? t('rx.hasVideo') : null];

  return (
    <View
      style={[
        styles.tile,
        rail ? styles.rail : styles.full,
        { backgroundColor: colors.surface, borderColor: aura.rim, borderBottomColor: aura.ledge, boxShadow: aura.glow ?? undefined },
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      <Tap
        feedback="none"
        onPress={() => onOpen(paper.key)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityLabel={spoken.filter(Boolean).join(', ')}
        style={styles.tileBody}
      >
        <View style={styles.tileText}>
        {reason ? (
          <AppText variant="caption" tone="accent" weight="semibold" numberOfLines={1}>
            {reason}
          </AppText>
        ) : null}
        <AppText variant="paperTile" numberOfLines={rail ? 2 : 3} style={rail ? styles.railTitle : null}>
          {headline}
        </AppText>
        <View style={styles.tileMeta}>
          <DomainTag slug={paper.domain} name={paper.domainName} size="small" />
          <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
            {facts.join(' · ')}
          </AppText>
          {video && !video.poster ? <Play size={11} weight="fill" color={colors.textSecondary} /> : null}
        </View>
        </View>
        {video?.poster ? <VideoThumb uri={video.poster} /> : null}
      </Tap>
      {/* The level dot sits over the bookmark (owner, 14 Dec 2026). */}
      <View style={styles.side}>
        {paper.difficulty ? <LevelDot difficulty={paper.difficulty} /> : null}
        <IconButton
          icon={BookmarkSimple}
          weight={paper.saved ? 'fill' : 'regular'}
          color={paper.saved ? colors.accent : colors.textSecondary}
          size={22}
          label={paper.saved ? t('rx.unsave') : t('rx.save')}
          selected={paper.saved}
          onPress={() => actions.toggleSave(paper)}
        />
      </View>
    </View>
  );
});

/**
 * A paper's video, for its tile: the poster of the overview, else of its first section video. Only a paper
 * told in five sections can play one (its page has the Video tab), so only those ask for it, and
 * the answer is the paper page's own query, ready when the tile is opened.
 */
function usePaperVideo(paper: RxPaper): { poster: string | null } | null {
  const lang = useLang();
  const id = paper.apiId ?? '';
  const detail = usePaper(id, !!paperBrief(id)).data;
  if (!detail) return null;
  const video = explainerOf(detail, lang) ?? Object.values(sectionVideosOf(detail, lang))[0];
  return video?.url ? { poster: video.thumbnail_url } : null;
}

/** The poster, cropped to a small upright frame, with a play mark in its corner. */
function VideoThumb({ uri }: { uri: string }) {
  const colors = useColors();
  return (
    <View style={[styles.thumb, { borderColor: colors.border, backgroundColor: colors.elevated }]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} />
      <View style={styles.thumbPlay}>
        <Play size={10} weight="fill" color="#FFFFFF" />
      </View>
    </View>
  );
}

/** A horizontal shelf of rail cards. */
export function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
      {children}
    </ScrollView>
  );
}

// ---------- Topic follow chip ----------

export function FollowChip({ slug, name }: { slug: string; name: string }) {
  const t = useRxT();
  const following = useRx((s) => s.follows.includes(slug));
  const toggle = useRx((s) => s.toggleFollow);
  return (
    <Chip
      label={name}
      icon={following ? Check : Plus}
      selected={following}
      onPress={() => {
        tick();
        toggle(slug);
        toast(t(following ? 'rx.unfollowed' : 'rx.followed', { topic: name }));
      }}
    />
  );
}

// ---------- Trail card ----------

/**
 * A trail as a washed tile on its ledge (like V1's reading-path tiles): its kind, title, size and
 * time, and progress once started. Evolution trails show their years as a strip.
 */
export function TrailCard(props: { trail: RxTrail; onOpen: (id: string) => void; width?: number }) {
  return (
    <BlockScope>
      <TrailCardBody {...props} />
    </BlockScope>
  );
}

function TrailCardBody({ trail, onOpen, width }: { trail: RxTrail; onOpen: (id: string) => void; width?: number }) {
  const t = useRxT();
  const lang = useLang();
  const colors = useColors();
  const page = usePageColors();
  const areaBlock = useAreaBlock(String(trail.domain));
  const evolutionBlock = useToneBlock('highlight');
  const { face, edge } = trail.kind === 'evolution' ? evolutionBlock : areaBlock;
  const title = trailTitle(trail, lang, t);
  const years = trail.kind === 'evolution' ? trail.steps.map((s) => s.year ?? s.item?.year).filter(Boolean) : [];

  return (
    <RaisedTap onPress={() => onOpen(trail.id)} face={face} edge={edge} style={[styles.trail, width ? { width } : null]} accessibilityLabel={title}>
      {/* Badges are page surfaces: solid in dark, not the light palette's washes (PageScope). */}
      <PageScope>
        <View style={styles.tags}>
          <Tag label={t(trail.kind === 'evolution' ? 'rx.kind.evolution' : 'rx.kind.learning')} tone={trail.kind === 'evolution' ? 'highlight' : 'accent'} icon={trail.kind === 'evolution' ? Spiral : Path} />
          {trail.source === 'roadmap' ? <Tag label={t('rx.fromTeam')} /> : <DifficultyTag difficulty={trail.difficulty} />}
        </View>
      </PageScope>
      <AppText variant="title" numberOfLines={2}>
        {title}
      </AppText>
      {years.length ? (
        <AppText variant="mono" tone="textSecondary" numberOfLines={1} style={styles.years}>
          {years.join(' → ')}
        </AppText>
      ) : null}
      <AppText variant="caption" tone="textSecondary">
        {t('rx.trailMeta', { n: trail.total })}
      </AppText>
      {trail.started || trail.done > 0 ? (
        <View style={styles.trailProgress}>
          <ProgressBar value={trail.total ? trail.done / trail.total : 0} color={colors.accent} track={page.surface} height={6} />
          <AppText variant="caption" weight="semibold" tone="accent">
            {trail.completed ? t('rx.trailDone') : t('rx.trailProgress', { done: trail.done, total: trail.total })}
          </AppText>
        </View>
      ) : null}
    </RaisedTap>
  );
}

export function trailTitle(trail: Pick<RxTrail, 'title' | 'source'>, lang: 'en' | 'bn', t: ReturnType<typeof useRxT>): string {
  if (trail.source === 'roadmap') return t('rx.roadmapTitle', { field: trail.title.en });
  return (lang === 'bn' && trail.title.bn) || trail.title.en;
}

/** "Machine learning fundamentals" for a domain slug, in the reader's language where known. */
export function useDomainName() {
  const lang = useLang();
  return (slug: string, name?: string | null) => fieldName({ slug, name: name ?? slug }, lang);
}

const styles = StyleSheet.create({
  // A tile: one row, the words on the left, the level dot over the bookmark on the right.
  tile: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom },
  full: { marginHorizontal: layout.screenPadding },
  rail: { width: 264 },
  pressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed },
  tileBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingVertical: space.md },
  tileText: { flex: 1, gap: space.xs + 2 },
  shrink: { flexShrink: 1 },
  thumb: { width: 46, height: 60, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  thumbPlay: { position: 'absolute', right: 3, bottom: 3, width: 18, height: 18, borderRadius: radius.xs, backgroundColor: 'rgba(8, 9, 12, 0.78)', alignItems: 'center', justifyContent: 'center' },
  tileMeta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Two lines, so tiles on a shelf line up whatever their headline's length.
  railTitle: { minHeight: 40 },
  side: { alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center', paddingTop: space.md, marginRight: space.xxs },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  shelf: { paddingHorizontal: layout.screenPadding, gap: space.md, paddingBottom: space.xs },
  trail: { padding: space.lg, gap: space.sm, borderRadius: radius.md },
  years: { fontSize: 12 },
  trailProgress: { gap: space.xs, marginTop: space.xs },
});
