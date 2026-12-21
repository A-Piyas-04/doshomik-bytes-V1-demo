import type { BriefSection, BriefSectionKey, PaperBrief } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import { useT, type MessageKey } from '@/i18n';
import { layout, space } from '@/theme/tokens';
import { BlockView } from './blocks';
import { Slab } from './parts';

/** Each section's title, shared with the Breakdown tab's slabs. */
export const SECTION_TITLE: Record<BriefSectionKey, MessageKey> = {
  problem: 'brief.problem',
  method: 'brief.method',
  data: 'brief.data',
  results: 'brief.results',
  limits: 'brief.limits',
};

/**
 * One of the five sections: a yellow slab whose band carries only the section's name (no number,
 * no subtitle; owner, 13 Dec 2026), then its blocks, all open: nothing to tap to read.
 */
export function BriefSectionView({ section, order, pdfUrl }: { section: BriefSection; order: number; pdfUrl: string | null }) {
  const t = useT();
  return (
    <Slab title={t(SECTION_TITLE[section.key])} order={order}>
      {section.blocks.map((block, index) => (
        <BlockView key={`${block.kind}-${index}`} block={block} pdfUrl={pdfUrl} />
      ))}
    </Slab>
  );
}

/** The Summary tab of a paper with a brief: the five sections one after another, rising in turn. */
export function BriefSummary({ brief, pdfUrl }: { brief: PaperBrief; pdfUrl: string | null }) {
  return (
    <View style={styles.list}>
      {brief.sections.map((section, index) => (
        <BriefSectionView key={section.key} section={section} order={index} pdfUrl={pdfUrl} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.lg, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
});
