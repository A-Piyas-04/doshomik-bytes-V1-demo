import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { LAYER_CARD, type ColorBlock } from '@/theme/areaColors';
import { useColors, useDisplayFamily, useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Check } from './icons';

/**
 * THE layered card (owner, 14 Dec 2026), the one component behind every such card in the app: a
 * course's chapters and its exam, a concept's lessons and exams, a roadmap. Built like the paper
 * brief's section cards: a heading band in the colour's solid face, then the rows on the card's
 * body, inside a rim and ledge in the colour's deep edge, with the full colour offset behind it.
 * Any number of rows: the card grows with its children.
 *
 * Every colour and size comes from areaColors.ts: `paint` is a block from there
 * (`useArea(slug).block`, or `useToneBlock('practice')` for an exam), and the body colour and the
 * layer sizes are its `LAYER_CARD`. Change the look there, not here.
 *
 * The band is either a `title` (with an optional `kicker`, "CHAPTER 2", and a check when
 * `complete`) or any `band` content (a roadmap's progress); leave both out for no band. The rows can
 * read the card's colours with useCardPaint (a lesson's number marker). Cards rise in one after
 * another (`order`).
 */
type LayerCardProps = {
  paint: ColorBlock;
  order?: number;
  title?: string;
  kicker?: string;
  complete?: boolean;
  /** The band's spoken label, when it should say more than the title. */
  accessibilityLabel?: string;
  /** A band holding content instead of a title, laid out by the caller. */
  band?: ReactNode;
  children?: ReactNode;
};

const CardPaint = createContext<ColorBlock | null>(null);

/** The colours of the layered card around this row. */
export function useCardPaint(): ColorBlock {
  const paint = useContext(CardPaint);
  if (!paint) throw new Error('useCardPaint must be used inside a LayerCard');
  return paint;
}

export function LayerCard({ paint, order = 0, title, kicker, complete = false, accessibilityLabel, band, children }: LayerCardProps) {
  const { scheme, colors } = useTheme();
  return (
    <CardPaint.Provider value={paint}>
      <Animated.View entering={FadeInDown.duration(280).delay(Math.min(order, 6) * 60)} style={styles.wrap}>
        <View style={[styles.back, { backgroundColor: paint.back, borderColor: paint.edge }]} />
        <View style={[styles.front, { backgroundColor: LAYER_CARD.body[scheme], borderColor: paint.edge }, colors.cardShadow ? { boxShadow: colors.cardShadow } : null]}>
          {title ? (
            <TitleBand paint={paint} title={title} kicker={kicker} complete={complete} accessibilityLabel={accessibilityLabel} />
          ) : band ? (
            <View style={[styles.band, styles.bandPlain, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}>{band}</View>
          ) : null}
          {children}
        </View>
      </Animated.View>
    </CardPaint.Provider>
  );
}

/**
 * The band with a title: an optional kicker in small mono caps, then the title centred in the
 * display face with a hard emboss, like the paper brief's section titles; a teal check in the corner
 * when `complete`.
 */
function TitleBand({ paint, title, kicker, complete, accessibilityLabel }: { paint: ColorBlock; title: string; kicker?: string; complete: boolean; accessibilityLabel?: string }) {
  const t = useT();
  const colors = useColors();
  const displayFamily = useDisplayFamily();
  const bengali = hasBengali(title);
  return (
    <View
      style={[styles.band, { backgroundColor: paint.face, borderBottomColor: paint.edge }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${accessibilityLabel ?? title}${complete ? `, ${t('learn.done')}` : ''}`}
    >
      {kicker ? (
        <AppText variant="meta" align="center" style={{ color: paint.soft }}>
          {kicker}
        </AppText>
      ) : null}
      <AppText
        variant="title"
        align="center"
        style={[bengali ? styles.titleBn : styles.title, { color: paint.text, fontFamily: displayFamily(bengali ? 'bengali' : 'latin'), textShadowColor: paint.emboss }]}
      >
        {title}
      </AppText>
      {complete ? (
        <View style={[styles.check, { backgroundColor: colors.accent }]}>
          <Check size={13} weight="bold" color={colors.onAccent} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The wrapper reserves the back layer's offset, so nothing overflows the column.
  wrap: { paddingRight: LAYER_CARD.back, paddingBottom: LAYER_CARD.back },
  back: { position: 'absolute', top: LAYER_CARD.back, left: LAYER_CARD.back, right: 0, bottom: 0, borderRadius: LAYER_CARD.radius, borderWidth: LAYER_CARD.rim },
  front: { borderRadius: LAYER_CARD.radius, borderWidth: LAYER_CARD.rim, borderBottomWidth: LAYER_CARD.ledge, overflow: 'hidden', paddingBottom: space.xs },
  band: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.x4, paddingTop: space.md + 2, paddingBottom: space.md + 2, borderBottomWidth: LAYER_CARD.bandRule, marginBottom: space.xs },
  // A band that holds content, not a title: full width, its content laid out by the caller.
  bandPlain: { alignItems: 'stretch', paddingHorizontal: space.lg },
  title: { fontSize: 16, lineHeight: 22, letterSpacing: 0.4, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  titleBn: { fontSize: 22, lineHeight: 32, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  check: { position: 'absolute', top: space.md, right: space.md, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
