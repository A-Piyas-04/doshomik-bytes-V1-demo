import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/theme';
import { SegmentedTabs } from '@/ui/SegmentedTabs';
import { ResearchSearch } from '../research/search/ResearchSearch';
import { Discover } from './sections/Discover';
import { ExploreSection } from './sections/Explore';
import { LibrarySection } from './sections/Library';
import { TrailsSection } from './sections/Trails';
import { useRxT } from './strings';

type Section = 'discover' | 'explore' | 'trails' | 'library';

/**
 * Research V2 (experimental): the same header as V1 (switcher, title, search that opens in place)
 * over four internal sections. The bottom tab bar is untouched. A section mounts the first time it is opened and then
 * stays mounted while hidden, so its scroll position and filters survive switching.
 */
export function ResearchV2({ leading }: { leading?: ReactNode }) {
  const t = useRxT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<Section>('discover');
  const [opened, setOpened] = useState<Record<Section, boolean>>({ discover: true, explore: false, trails: false, library: false });

  const open = (next: Section) => {
    setSection(next);
    setOpened((o) => (o[next] ? o : { ...o, [next]: true }));
  };

  const pane = (name: Section, node: ReactNode) => (opened[name] ? <View style={[styles.flex, section !== name && styles.hidden]}>{node}</View> : null);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <ResearchSearch title={t('rx.title')} leading={leading}>
        <SegmentedTabs
          options={[
            { value: 'discover', label: t('rx.sec.discover') },
            { value: 'explore', label: t('rx.sec.explore') },
            { value: 'trails', label: t('rx.sec.trails') },
            { value: 'library', label: t('rx.sec.library') },
          ]}
          value={section}
          onChange={open}
        />
        {pane('discover', <Discover onExplore={() => open('explore')} />)}
        {pane('explore', <ExploreSection focusSignal={0} />)}
        {pane('trails', <TrailsSection />)}
        {pane('library', <LibrarySection onExplore={() => open('explore')} />)}
      </ResearchSearch>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
});
