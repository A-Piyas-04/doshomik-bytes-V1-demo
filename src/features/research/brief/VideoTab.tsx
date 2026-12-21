import type { BriefVideo } from '@doshomik/shared/papers';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { MediaView } from '@/api/types';
import { LessonVideo } from '@/features/learn/LessonVideo';
import { useT } from '@/i18n';
import { displayFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { FilmSlate } from '@/ui/icons';
import { PartLabel, Slab } from './parts';

/**
 * The Video tab of a brief paper: one yellow slab like the summary's sections, then one way on to
 * the Summary.
 *
 * When the paper's card has an explainer video (served by the API, §2.23 of the Prototype 2
 * notes), the slab holds the player: the poster first, then the lesson player's own controls,
 * tinted yellow like the rest of the brief. The video is the point, so that slab is the thin one
 * (owner, 21 Dec 2026: the 3D stays visible but shallow) with a narrow margin round the player. Until then, it says the video is coming, how long it
 * will be and what it will cover, with nothing that looks like a video you could start.
 */
export function VideoTab({ video, explainer, onReadSummary }: { video: BriefVideo; explainer: MediaView | null; onReadSummary: () => void }) {
  const t = useT();
  const playable = explainer?.url ? { ...explainer, url: explainer.url } : null;
  return (
    <View style={styles.wrap}>
      <Slab title={t('brief.videoHeading')} depth={playable ? 'thin' : 'deep'} bodyStyle={playable ? styles.playerBody : undefined}>
        {playable ? (
          <Player media={playable} />
        ) : (
          <>
            <ComingSoon minutes={video.minutes} />
            <View style={styles.covers}>
              <PartLabel>{t('brief.videoCovers')}</PartLabel>
              {video.beats.map((beat, index) => (
                <View key={beat} style={styles.beat}>
                  <AppText variant="bodyStrong" style={[styles.beatNumber, { fontFamily: displayFamily('latin') }]}>
                    {index + 1}
                  </AppText>
                  <AppText variant="reading" style={styles.flex}>
                    {beat}
                  </AppText>
                </View>
              ))}
            </View>
          </>
        )}
      </Slab>
      <Animated.View entering={FadeInDown.duration(280).delay(120)}>
        <Button label={t('brief.readSummary')} kind="secondary" block onPress={onReadSummary} />
      </Animated.View>
    </View>
  );
}

/**
 * The explainer, framed in the card's ink rim. Its own component so it reads the card's palette:
 * inside the white dark-theme card too, the play button is brief yellow with ink on it, not teal.
 */
function Player({ media }: { media: MediaView & { url: string } }) {
  const colors = useColors();
  const aspect = media.width && media.height ? media.width / media.height : 9 / 16;
  return (
    <View style={[styles.frame, { borderColor: colors.briefRim }]}>
      <LessonVideo uri={media.url} poster={media.thumbnail_url} aspect={aspect} tint={{ fill: colors.briefDeep, on: colors.onPractice }} />
    </View>
  );
}

/** "Coming soon · 1–2 min". Its own component so the glyph takes the card's ink (white card in dark). */
function ComingSoon({ minutes }: { minutes: BriefVideo['minutes'] }) {
  const t = useT();
  const colors = useColors();
  return (
    <View style={styles.status} accessible accessibilityLabel={t('brief.comingSoon', minutes)}>
      <FilmSlate size={24} color={colors.text} weight="bold" />
      <AppText variant="lead" style={styles.flex}>
        {t('brief.comingSoon', minutes)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: space.lg, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
  // A narrow margin round the player, so the frame takes little of the video's width.
  playerBody: { paddingHorizontal: space.sm, paddingTop: space.sm, paddingBottom: space.sm },
  frame: { borderWidth: 1.5, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: '#000' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  covers: { gap: space.sm },
  beat: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  beatNumber: { width: 16, fontSize: 15, lineHeight: 23 },
});
