import type { BriefTakeaway } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useT } from '@/i18n';
import { ThemeScope, useColors, useFigureFace, useTheme } from '@/theme/theme';
import { briefInsideDark, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { PartLabel, RichText, slabEntering, SourceChip } from './parts';

/**
 * The paper's one finding to remember, before the five sections: a large figure and one line. The
 * deeper brief yellow, whole, with no heading band, sets it apart from the section cards without a
 * new colour. In dark it keeps the same yellow face with ink on it, like the cards' bands.
 */
export function Takeaway(props: { takeaway: BriefTakeaway; pdfUrl: string | null }) {
  const { scheme } = useTheme();
  // Light and RD draw the card in their own palette; dark borrows light's ink inside it.
  if (scheme !== 'dark') return <TakeawayBody {...props} />;
  return (
    <ThemeScope scheme="light" colors={briefInsideDark}>
      <TakeawayBody {...props} />
    </ThemeScope>
  );
}

function TakeawayBody({ takeaway, pdfUrl }: { takeaway: BriefTakeaway; pdfUrl: string | null }) {
  const t = useT();
  const colors = useColors();
  const figure = useFigureFace();
  return (
    <Animated.View entering={slabEntering(0)} style={[styles.card, { backgroundColor: colors.briefBand, borderColor: colors.briefRim }]}>
      <View style={styles.head}>
        <PartLabel>{t('brief.takeaway')}</PartLabel>
        <SourceChip source={takeaway.source} pdfUrl={pdfUrl} />
      </View>
      <AppText variant="display" style={[styles.figure, figure]}>
        {takeaway.figure}
      </AppText>
      {/* The page's one line of RD emphasis (blue Newsreader italic); plain in light and dark. */}
      <RichText text={takeaway.text} emphasis />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderBottomWidth: 5, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  figure: { fontSize: 25, lineHeight: 33 },
});
