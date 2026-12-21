import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { PaperFigure } from '@/api/types';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { openExternal } from '@/lib/share';
import { ArrowUpRight } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/** Tall figures (an architecture diagram) are capped, so the text under them stays in view. */
const MAX_HEIGHT = 420;

/**
 * One figure from the paper: the image as the paper printed it (when the app may show it; else a
 * link to its page in the paper), on white with a hairline (figures
 * are drawn for white paper, so they keep it in the dark theme too), then its label, the caption
 * and what it shows. A tap opens the zoom viewer.
 */
export function FigureView({ figure, onOpen }: { figure: PaperFigure; onOpen: (url: string) => void }) {
  const t = useT();
  const colors = useColors();
  const url = figure.url ?? figure.thumbnail_url;
  const ratio = figure.width && figure.height ? figure.width / figure.height : 4 / 3;
  return (
    <View style={styles.figure}>
      {url ? (
        <Tap
          onPress={() => onOpen(figure.full_url ?? url)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${figure.label}. ${figure.caption}`}
          accessibilityHint={t('part.zoomHint')}
          style={[styles.frame, { borderColor: colors.border }]}
        >
          <Image source={{ uri: url }} style={[styles.image, { aspectRatio: ratio }]} contentFit="contain" transition={120} />
        </Tap>
      ) : null}
      <View style={styles.text}>
        <AppText variant="meta" tone="textTertiary">
          {figure.page ? t('part.figurePage', { label: figure.label, page: figure.page }) : figure.label}
        </AppText>
        <AppText variant="bodyStrong">{figure.caption}</AppText>
        {figure.explanation ? <AppText variant="reading">{figure.explanation}</AppText> : null}
        {!url && figure.source_url ? (
          <Tap
            onPress={() => void openExternal(figure.source_url!)}
            accessibilityRole="link"
            accessibilityHint={t('common.opensOutside')}
            style={styles.source}
          >
            <AppText variant="label" weight="semibold" tone="text">
              {t('part.seeInPaper')}
            </AppText>
            <ArrowUpRight size={12} color={colors.text} weight="bold" />
          </Tap>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { gap: space.md },
  // Always white: the figure's own background.
  frame: { backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center' },
  image: { width: '100%', maxHeight: MAX_HEIGHT },
  text: { gap: space.xs },
  source: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 36, alignSelf: 'flex-start' },
});
