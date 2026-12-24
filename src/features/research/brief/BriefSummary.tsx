import { BRIEF_SECTION_ORDER, type BriefSection, type BriefSectionKey, type PaperBrief } from '@doshomik/shared/papers';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, minTouch, radius, space } from '@/theme/tokens';
import { Play } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { BlockView } from './blocks';
import { Rule, Slab, Sources } from './parts';
import { SECTION_TITLE, type SectionVideos } from './section-videos';
import { Takeaway } from './Takeaway';

/** The gap between the summary's cards; the reading progress adds it up too (PaperScreen). */
export const SUMMARY_GAP = space.lg;

/**
 * One of the five sections: a yellow slab whose band carries only the section's name (no number,
 * no subtitle; owner, 13 Dec 2026), then its blocks, all open: nothing to tap to read. When the
 * section has a video, a small play button at the band's right end opens it. The
 * blocks sit straight on the card's face with a hairline between them (no boxes inside the box),
 * then the sources and any figure credit.
 */
export function BriefSectionView({ section, order, pdfUrl, onWatch }: { section: BriefSection; order: number; pdfUrl: string | null; onWatch?: () => void }) {
  const t = useT();
  const title = t(SECTION_TITLE[section.key]);
  return (
    <Slab title={title} align="left" order={order} action={onWatch ? <WatchButton label={t('brief.watchSection', { title })} onPress={onWatch} /> : undefined}>
      {section.blocks.map((block, index) => (
        <Fragment key={`${block.kind}-${index}`}>
          {index > 0 ? <Rule /> : null}
          <BlockView block={block} pdfUrl={pdfUrl} />
        </Fragment>
      ))}
      {section.sources ? <Sources sources={section.sources} credit={section.credit} pdfUrl={pdfUrl} /> : null}
    </Slab>
  );
}

/** An ink square with the play mark in the band's yellow: 28 dp to see, 44 dp to touch. */
function WatchButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={styles.watch}>
      <View style={[styles.watchFace, { backgroundColor: colors.text }]}>
        <Play size={14} weight="fill" color={colors.briefBand} />
      </View>
    </Tap>
  );
}

interface BriefSummaryProps {
  brief: PaperBrief;
  pdfUrl: string | null;
  videos: SectionVideos;
  onWatch: (section: BriefSectionKey) => void;
  /** Each block's height as it is laid out, for the reading progress. */
  onHeight: (key: BriefSectionKey | 'takeaway', height: number) => void;
}

/** The Summary tab of a paper with a brief: the main takeaway, then the five sections in the shared order, rising in turn. */
export function BriefSummary({ brief, pdfUrl, videos, onWatch, onHeight }: BriefSummaryProps) {
  const sections = BRIEF_SECTION_ORDER.flatMap((key) => brief.sections.find((section) => section.key === key) ?? []);
  return (
    <View style={styles.list}>
      <View onLayout={(event) => onHeight('takeaway', event.nativeEvent.layout.height)}>
        <Takeaway takeaway={brief.takeaway} pdfUrl={pdfUrl} />
      </View>
      {sections.map((section, index) => (
        <View key={section.key} onLayout={(event) => onHeight(section.key, event.nativeEvent.layout.height)}>
          <BriefSectionView section={section} order={index + 1} pdfUrl={pdfUrl} onWatch={videos[section.key]?.url ? () => onWatch(section.key) : undefined} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SUMMARY_GAP, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  watch: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  watchFace: { width: 28, height: 28, borderRadius: radius.xs + 2, alignItems: 'center', justifyContent: 'center' },
});
