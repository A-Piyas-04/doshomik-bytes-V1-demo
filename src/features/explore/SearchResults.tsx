import { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSearch } from '@/api/learn';
import { useToggleSave } from '@/api/research';
import type { SearchResults as Results, SearchType } from '@/api/types';
import { useT, type MessageKey } from '@/i18n';
import { hostOf } from '@/lib/share';
import { go } from '@/shell/nav';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Divider } from '@/ui/Bits';
import { ArrowUpRight, CaretRight, MagnifyingGlass } from '@/ui/icons';
import { EDGE, Raised } from '@/ui/Raised';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { Bone, Pulse } from '@/ui/Skeleton';
import { EmptyState, ErrorState } from '@/ui/States';
import { Tap } from '@/ui/Tap';
import { AreaMark, AreaName, LessonRow, ROW_TEXT_INSET } from '../learn/rows';
import { PaperRow } from '../research/PaperRow';
import { ExploreHead } from './parts';
import { PostTile } from './PostTile';

export type ResultTab = 'top' | 'papers' | 'learn' | 'people' | 'posts';

const GAP = 2;
const AVATAR = 40;
const PERSON_INSET = layout.screenPadding + AVATAR + space.md;

/** The order of the kinds on Top: the compact rows first, so one screen shows the range; then the tall paper cards and the posts. */
const ORDER: SearchType[] = ['topics', 'papers', 'users', 'courses', 'learn_items', 'posts'];
/** How many of each kind Top shows before "See all": three, two of the tall paper cards, two rows of posts. */
const TOP_LIMIT: Partial<Record<SearchType, number>> = { papers: 2, posts: 6 };
const TAB_OF: Record<SearchType, ResultTab> = { papers: 'papers', users: 'people', posts: 'posts', topics: 'learn', learn_items: 'learn', courses: 'learn' };
const HEAD: Record<SearchType, MessageKey> = {
  topics: 'explore.topics',
  papers: 'explore.papers',
  users: 'explore.people',
  courses: 'explore.courses',
  learn_items: 'explore.lessons',
  posts: 'explore.posts',
};

/**
 * Search results, under tabs: Top shows a few of each kind with "See all" into that kind's tab; the
 * other tabs show one kind (Learn: concepts, courses and lessons) in full. Nothing found says what
 * to try and offers a way out: back to browsing areas.
 */
export function SearchResultsView({ q, tab, onTab, onBrowse }: { q: string; tab: ResultTab; onTab: (tab: ResultTab) => void; onBrowse: () => void }) {
  const t = useT();
  const options = useMemo(
    () => [
      { value: 'top' as const, label: t('explore.tabTop') },
      { value: 'papers' as const, label: t('explore.tabPapers') },
      { value: 'learn' as const, label: t('explore.tabLearn') },
      { value: 'people' as const, label: t('explore.tabPeople') },
      { value: 'posts' as const, label: t('explore.tabPosts') },
    ],
    [t],
  );
  return (
    <View style={styles.flex}>
      <SegmentedTabs options={options} value={tab} onChange={onTab} stretch={false} />
      {tab === 'top' ? <TopResults q={q} onTab={onTab} onBrowse={onBrowse} /> : null}
      {tab === 'papers' ? <TypedResults q={q} types={['papers']} onBrowse={onBrowse} /> : null}
      {tab === 'learn' ? <TypedResults q={q} types={['topics', 'courses', 'learn_items']} onBrowse={onBrowse} /> : null}
      {tab === 'people' ? <TypedResults q={q} types={['users']} onBrowse={onBrowse} /> : null}
      {tab === 'posts' ? <TypedResults q={q} types={['posts']} onBrowse={onBrowse} /> : null}
    </View>
  );
}

function TopResults({ q, onTab, onBrowse }: { q: string; onTab: (tab: ResultTab) => void; onBrowse: () => void }) {
  const search = useSearch(q);
  if (search.isPending) return <ResultsSkeleton />;
  if (search.isError) return <ErrorState onRetry={() => void search.refetch()} />;
  const results = search.data ?? {};
  if (!ORDER.some((type) => results[type]?.length)) return <NoResults q={q} onBrowse={onBrowse} />;
  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <ResultSections results={results} types={ORDER} top onSeeAll={onTab} />
    </ScrollView>
  );
}

function TypedResults({ q, types, onBrowse }: { q: string; types: SearchType[]; onBrowse: () => void }) {
  const a = useSearch(q, types[0]);
  const b = useSearch(types[1] ? q : '', types[1]);
  const c = useSearch(types[2] ? q : '', types[2]);
  const queries = [a, b, c].slice(0, types.length);
  if (queries.some((x) => x.isPending)) return <ResultsSkeleton />;
  if (queries.some((x) => x.isError)) return <ErrorState onRetry={() => queries.forEach((x) => void x.refetch())} />;
  const merged: Results = Object.assign({}, ...queries.map((x) => x.data ?? {}));
  if (!types.some((type) => merged[type]?.length)) return <NoResults q={q} onBrowse={onBrowse} />;
  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <ResultSections results={merged} types={types} />
    </ScrollView>
  );
}

function NoResults({ q, onBrowse }: { q: string; onBrowse: () => void }) {
  const t = useT();
  return (
    <EmptyState
      icon={MagnifyingGlass}
      title={t('explore.noResultsTitle', { q })}
      message={t('explore.noResultsBody')}
      actionLabel={t('explore.browseAction')}
      onAction={onBrowse}
    />
  );
}

/** Each kind under its own head; on Top, cut to a few with "See all" when there are more. */
function ResultSections({ results, types, top, onSeeAll }: { results: Results; types: SearchType[]; top?: boolean; onSeeAll?: (tab: ResultTab) => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const toggleSave = useToggleSave();
  const onSave = useCallback((id: string, save: boolean) => toggleSave.mutate({ id, save }), [toggleSave]);
  const tile = (Math.min(width, 720) - GAP * 2) / 3;

  return types.map((type) => {
    const all = results[type] ?? [];
    if (!all.length) return null;
    const limit = top ? (TOP_LIMIT[type] ?? 3) : all.length;
    const more = top && onSeeAll && all.length > limit;
    const head = <ExploreHead title={t(HEAD[type])} action={more ? t('common.seeAll') : undefined} onAction={more ? () => onSeeAll(TAB_OF[type]) : undefined} />;
    switch (type) {
      case 'papers':
        return (
          <View key={type}>
            {head}
            <View style={styles.cards}>
              {results.papers!.slice(0, limit).map((paper) => (
                <PaperRow key={paper.id} paper={paper} raised onOpen={go.paper} onToggleSave={onSave} />
              ))}
            </View>
          </View>
        );
      case 'posts':
        return (
          <View key={type}>
            {head}
            <View style={styles.tiles}>
              {results.posts!.slice(0, limit).map((post) => (
                <PostTile key={post.id} post={post} size={tile} />
              ))}
            </View>
          </View>
        );
      case 'topics':
        return (
          <Panel key={type} head={head} inset={ROW_TEXT_INSET}>
            {results.topics!.slice(0, limit).map((topic) => (
              <ResultRow
                key={topic.slug}
                area={topic.field?.slug}
                title={topic.name}
                detail={topic.summary}
                onPress={() => go.topic(topic.slug)}
              />
            ))}
          </Panel>
        );
      case 'courses':
        return (
          <Panel key={type} head={head} inset={ROW_TEXT_INSET}>
            {results.courses!.slice(0, limit).map((course) => (
              <ResultRow
                key={course.id}
                area={course.field?.slug}
                title={course.title}
                serif
                detail={course.description}
                host={course.external_url ? hostOf(course.external_url) : null}
                onPress={() => go.course(course.id)}
              />
            ))}
          </Panel>
        );
      case 'learn_items':
        return (
          <Panel key={type} head={head} inset={ROW_TEXT_INSET}>
            {results.learn_items!.slice(0, limit).map((item) => (
              <LessonRow key={item.id} item={{ ...item, duration_seconds: null }} />
            ))}
          </Panel>
        );
      case 'users':
        return (
          <Panel key={type} head={head} inset={PERSON_INSET}>
            {results.users!.slice(0, limit).map((user) => (
              <PersonRow key={user.id} id={user.id} username={user.username} name={user.display_name} avatar={user.avatar_url} />
            ))}
          </Panel>
        );
    }
  });
}

/** A head, then its rows in one raised panel, divided under the text. */
function Panel({ head, inset, children }: { head: React.ReactNode; inset: number; children: React.ReactNode[] }) {
  return (
    <View>
      {head}
      <Raised style={styles.panel}>
        {children.map((child, index) => (
          <View key={index}>
            {index > 0 ? <Divider inset={inset} /> : null}
            {child}
          </View>
        ))}
      </Raised>
    </View>
  );
}

/**
 * A concept or course found: its area's glyph, bare, in the area's colour; the name (a course's in
 * serif, as everywhere); the area's name; then two lines on what it is, and for a course run
 * elsewhere, the site it runs on.
 */
function ResultRow({ area, title, serif, detail, host, onPress }: { area: string | undefined; title: string; serif?: boolean; detail: string | null; host?: string | null; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" onPress={onPress} style={styles.row} accessibilityLabel={title}>
      <AreaMark slug={area} />
      <View style={styles.text}>
        <AppText variant={serif ? 'paperRow' : 'bodyStrong'} numberOfLines={2}>
          {title}
        </AppText>
        <AreaName slug={area} />
        {detail ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
            {detail}
          </AppText>
        ) : null}
        {host ? (
          <View style={styles.host}>
            <AppText variant="caption" tone="textSecondary" numberOfLines={1} style={styles.shrink}>
              {host}
            </AppText>
            <ArrowUpRight size={12} weight="bold" color={colors.textSecondary} />
          </View>
        ) : null}
      </View>
      <CaretRight size={16} color={colors.textTertiary} style={styles.chevron} />
    </Tap>
  );
}

function PersonRow({ id, username, name, avatar }: { id: string; username: string; name: string | null; avatar: string | null }) {
  const colors = useColors();
  return (
    <Tap feedback="fill" onPress={() => go.user(id)} style={styles.person} accessibilityLabel={name ? `${username}, ${name}` : username}>
      <Avatar url={avatar} name={name ?? username} size={AVATAR} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {username}
        </AppText>
        {name ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={1}>
            {name}
          </AppText>
        ) : null}
      </View>
      <CaretRight size={16} color={colors.textTertiary} />
    </Tap>
  );
}

/** Results loading: a head and a raised panel of rows, the shape of what lands. */
function ResultsSkeleton() {
  const colors = useColors();
  return (
    <Pulse>
      <View style={styles.skeletonHead}>
        <Bone width={112} height={18} />
      </View>
      <View style={[styles.panel, styles.skeletonPanel, { borderColor: colors.elevated }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.row}>
            <Bone width={24} height={24} />
            <View style={styles.text}>
              <Bone width="70%" height={16} />
              <Bone width={88} height={12} />
              <Bone width="92%" height={12} />
            </View>
          </View>
        ))}
      </View>
    </Pulse>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  scroll: { paddingBottom: space.x5 },
  cards: { gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  panel: { marginHorizontal: layout.screenPadding, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.lg },
  text: { flex: 1, gap: space.xs },
  host: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  chevron: { alignSelf: 'center' },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 64 },
  skeletonHead: { paddingHorizontal: layout.screenPadding, paddingTop: space.x3 + space.md, paddingBottom: space.lg },
  skeletonPanel: { borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom, borderRadius: radius.md },
});
