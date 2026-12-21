import { Fragment } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { CardContent } from '@/api/types';
import { useT } from '@/i18n';
import type { AreaColor } from '@/theme/areaColors';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Sheet, SheetGap } from '@/ui/Raised';
import { ColorCap } from '@/ui/ColorCap';
import { SectionBody } from './SectionBody';
import { PART_COUNT, PARTS, partNumber } from './sections';

interface PartsListProps {
  card: CardContent;
  area: AreaColor;
  onOpenFigure: (url: string) => void;
  /** Each part's position in the parent, to jump to it. */
  onPartLayout?: (index: number, event: LayoutChangeEvent) => void;
}

/**
 * All 11 parts one after another, each its own sheet: a head under a solid cap of the area's colour with the
 * part's number, title and guide, then the part itself. Sheets are laid on the page with a gap, so
 * no two parts run together.
 */
export function PartsList({ card, area, onOpenFigure, onPartLayout }: PartsListProps) {
  const t = useT();
  return (
    <View>
      {PARTS.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 ? <SheetGap /> : null}
          <View onLayout={onPartLayout ? (event) => onPartLayout(index, event) : undefined}>
            <Sheet>
              <View style={styles.head} accessible accessibilityRole="header" accessibilityLabel={`${t('part.position', { n: part.n, total: PART_COUNT })}, ${t(part.title)}`}>
                <ColorCap color={area.solid} />
                <AppText variant="mono" style={[styles.numeral, { color: area.ink }]}>
                  {partNumber(part.n)}
                </AppText>
                <View style={styles.headText}>
                  <AppText variant="headline">{t(part.title)}</AppText>
                  <AppText variant="caption" tone="textSecondary">
                    {t(part.guide)}
                  </AppText>
                </View>
              </View>
              <View style={styles.body}>
                <SectionBody part={part} card={card} area={area} onOpenFigure={onOpenFigure} />
              </View>
            </Sheet>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: layout.screenPadding,
    paddingTop: space.xl,
    paddingBottom: space.lg,
    overflow: 'hidden',
  },
  numeral: { fontSize: 26, lineHeight: 30, minWidth: 40 },
  headText: { flex: 1, gap: space.xxs },
  body: { paddingHorizontal: layout.screenPadding, paddingBottom: space.xxl, maxWidth: layout.maxTextWidth + layout.screenPadding * 2 },
});
