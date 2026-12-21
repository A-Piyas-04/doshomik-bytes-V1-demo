import { useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { go } from '@/shell/nav';
import type { RxPaper } from '../research-v2/model';
import { rxGo } from '../research-v2/nav';
import { ExploreSection, type ExploreHandle } from '../research-v2/sections/Explore';
import { ResearchHome, type ScrollableHandle } from './ResearchHome';
import { ResearchSearch } from './search/ResearchSearch';
import Animated from 'react-native-reanimated';
import { useShowMotion } from '@/ui/TabSwap';

type Pane = 'papers' | 'roadmaps';
const PANES: readonly Pane[] = ['papers', 'roadmaps'];

/** V1's paper page, with the 11 parts: every paper in the list is a library paper with an id. */
const openPaper = (paper: RxPaper) => (paper.apiId ? go.paper(paper.apiId) : rxGo.paper(paper.key));

/**
 * The Research tab (owner, 5 Dec 2026: Research moved from a sub-tab of Home into the bottom bar,
 * in Reels' old place). The title at the height of every other tab's header, paper search on the
 * right, then two sub-tabs (owner, 12 Dec 2026):
 *   - Papers: V2's Explore, the same component, with its filters behind a filter button
 *     (domains multiple-choice; difficulty and "used for" one each). Every paper is from the app's
 *     library and opens V1's own paper page, with its 11-part summary tree.
 *   - Roadmaps (ResearchHome): the fields as a row of tabs (FieldTabs), the selected field's name
 *     with the Library button, and its roadmap on a card below; swipe sideways to change field
 *     (demo, 21 Dec 2026: replaces the 3D hologram ring of 14 Dec).
 * Search opens in place (the icon widens into the field; see search/ResearchSearch). A pane mounts
 * the first time it is opened and then stays mounted while hidden, so it keeps its scroll and
 * filters, and slides in from the side of the tab you picked. Tapping the tab again scrolls the pane
 * in front to the top.
 */
export function ResearchTab({ leading }: { leading?: ReactNode } = {}) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [pane, setPane] = useState<Pane>('papers');
  const [opened, setOpened] = useState<Record<Pane, boolean>>({ papers: true, roadmaps: false });
  const papersRef = useRef<ExploreHandle>(null);
  const roadmapsRef = useRef<ScrollableHandle>(null);
  const paneRef = useRef(pane);
  useEffect(() => {
    paneRef.current = pane;
  }, [pane]);
  const proxy = useRef({ scrollToTop: () => (paneRef.current === 'papers' ? papersRef.current : roadmapsRef.current)?.scrollToTop() });
  useScrollToTop(proxy);

  const papersIn = useShowMotion<Pane>('papers', pane, PANES);
  const roadmapsIn = useShowMotion<Pane>('roadmaps', pane, PANES);

  const open = (next: Pane) => {
    setPane(next);
    setOpened((o) => (o[next] ? o : { ...o, [next]: true }));
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <ResearchSearch title={t('tab.research')} leading={leading}>
        <SegmentedTabs
          options={[
            { value: 'papers', label: t('research.papers') },
            { value: 'roadmaps', label: t('research.roadmaps') },
          ]}
          value={pane}
          onChange={open}
        />
        {opened.papers ? (
          <Animated.View style={[styles.flex, pane !== 'papers' && styles.hidden, papersIn]}>
            <ExploreSection ref={papersRef} filterMode="sheet" onOpenPaper={openPaper} />
          </Animated.View>
        ) : null}
        {opened.roadmaps ? (
          <Animated.View style={[styles.flex, pane !== 'roadmaps' && styles.hidden, roadmapsIn]}>
            <ResearchHome ref={roadmapsRef} active={pane === 'roadmaps'} />
          </Animated.View>
        ) : null}
      </ResearchSearch>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
});
