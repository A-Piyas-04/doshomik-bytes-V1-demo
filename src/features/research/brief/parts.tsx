import type { BriefSource } from '@doshomik/shared/papers';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { openExternal } from '@/lib/share';
import { hasBengali } from '@/lib/script';
import { displayFamily } from '@/theme/fonts';
import { ThemeScope, useColors, useTheme } from '@/theme/theme';
import { briefInsideDark, minTouch, radius, space } from '@/theme/tokens';
import type { Palette } from '@/theme/tokens';
import type { TypeName } from '@/theme/typography';
import { AppText } from '@/ui/AppText';
import { ArrowUpRight } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/**
 * The brief's depth (owner, 13 Dec 2026: "way more stronger 3D effect on the section cards"): a
 * card is two solid layers. The front is the pale yellow face with a 2 dp rim and a 6 dp ledge; the
 * back is a deeper yellow slab with the same rim, offset 7 dp right and down, casting the one soft
 * shadow. The wrapper reserves the offset, so nothing overflows the column.
 */
const BACK = 7;
const RIM = 2;
const LEDGE = 6;

/**
 * The thin depth (owner, 21 Dec 2026), for a slab whose content is the point, the Video tab's
 * player: the same two layers, rim, ledge and shadow, still clearly 3D, but shallow, so the frame
 * takes little of the video's width.
 */
const THIN_BACK = 3;
const THIN_RIM = 1.5;
const THIN_LEDGE = 3;

/** How each slab enters: up and in, one after another (`order` staggers them 60 ms apart). */
export function slabEntering(order: number) {
  return FadeInDown.duration(280).delay(Math.min(order, 6) * 60);
}

/**
 * A brief card: the heading band (centred display title, no number, no subtitle) over the face,
 * then the content. In the dark theme the face is solid white and everything inside is drawn in
 * the light palette, so text stays ink on white; only the rim, ledge and back layer are dark-theme
 * yellows. `action` sits at the band's right end (a section's
 * play button). `depth="thin"`
 * keeps the 3D but shallow (the Video tab's player).
 */
export function Slab({
  title,
  action,
  children,
  order = 0,
  bodyStyle,
  depth = 'deep',
}: {
  title: string;
  /** A 44 dp control at the band's right end. The title stays centred and keeps clear of it. */
  action?: ReactNode;
  children: ReactNode;
  order?: number;
  bodyStyle?: StyleProp<ViewStyle>;
  depth?: 'deep' | 'thin';
}) {
  const thin = depth === 'thin';
  const { scheme, colors } = useTheme();
  // In the dark theme the card is solid white with ink text, edged in solid yellow (owner, 13 Dec 2026).
  const inside = scheme === 'dark' ? briefInsideDark : colors;
  const content = (
    <>
      <View style={[styles.band, thin ? styles.bandThin : null, action ? styles.bandAction : null, { backgroundColor: inside.briefBand, borderBottomColor: inside.briefRim }]}>
        <SlabTitle>{title}</SlabTitle>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
      <View style={[styles.body, bodyStyle]}>{children}</View>
    </>
  );
  return (
    <Animated.View entering={slabEntering(order)} style={thin ? styles.wrapThin : styles.wrap}>
      <View
        style={[
          thin ? styles.backThin : styles.back,
          { backgroundColor: colors.briefBack, borderColor: colors.briefRim, boxShadow: thin ? `0px 4px 10px ${colors.briefShadow}` : `0px 10px 22px ${colors.briefShadow}` },
        ]}
      />
      <View style={[thin ? styles.frontThin : styles.front, { backgroundColor: inside.briefFace, borderColor: colors.briefRim }]}>
        {scheme === 'dark' ? (
          <ThemeScope scheme="light" colors={briefInsideDark}>
            {content}
          </ThemeScope>
        ) : (
          content
        )}
      </View>
    </Animated.View>
  );
}

/**
 * A section title: the display face (Unbounded; Galada for Bangla), centred, ink on the yellow
 * band in both themes, with a hard emboss under the letters so the title itself stands up off the
 * band. Size and face do the work, not caps or colour.
 */
export function SlabTitle({ children }: { children: string }) {
  const colors = useColors();
  const bengali = hasBengali(children);
  return (
    <AppText
      variant="title"
      tone="onPractice"
      align="center"
      accessibilityRole="header"
      style={[
        bengali ? styles.titleBn : styles.title,
        { fontFamily: displayFamily(bengali ? 'bengali' : 'latin'), textShadowColor: colors.briefEmboss },
      ]}
    >
      {children}
    </AppText>
  );
}

/**
 * Text with `**key terms**` set in bold. Everything else keeps the variant and tone, so a bold run
 * stands out by weight, never by a new colour.
 */
export function RichText({ text, variant = 'reading', tone = 'text' }: { text: string; variant?: TypeName; tone?: keyof Palette }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  if (parts.length === 1) {
    return (
      <AppText variant={variant} tone={tone}>
        {text}
      </AppText>
    );
  }
  return (
    <AppText variant={variant} tone={tone}>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <AppText key={index} variant={variant} weight="bold" tone={tone}>
            {part}
          </AppText>
        ) : (
          part
        ),
      )}
    </AppText>
  );
}

/** A part's label inside a section ("Problem", "Research questions", "Data source"): small caps in ink. */
export function PartLabel({ children }: { children: string }) {
  return (
    <AppText variant="meta" tone="text" style={styles.label} accessibilityRole="header">
      {children}
    </AppText>
  );
}

/**
 * Where a redrawn chart comes from, as a small link to that page of the paper's PDF: "Fig. 2 · p. 3 ↗".
 * It sits in the corner of its figure, so it never adds a line of its own.
 */
export function SourceChip({ source, pdfUrl }: { source: BriefSource; pdfUrl: string | null }) {
  const t = useT();
  const colors = useColors();
  const label = source.page ? t('brief.source', { label: source.label, page: source.page }) : source.label;
  if (!pdfUrl) {
    return (
      <AppText variant="caption" tone="textSecondary" style={styles.sourceText}>
        {label}
      </AppText>
    );
  }
  const url = source.page ? `${pdfUrl}#page=${source.page}` : pdfUrl;
  return (
    <Tap
      onPress={() => void openExternal(url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={t('brief.openOriginalHint')}
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      style={styles.source}
    >
      <AppText variant="caption" weight="semibold" tone="textSecondary" style={styles.sourceText}>
        {label}
      </AppText>
      <ArrowUpRight size={11} color={colors.textSecondary} weight="bold" />
    </Tap>
  );
}

/**
 * A sunken panel inside a card for a figure: the lightest yellow, its thick edge on top in the
 * deeper yellow, so it reads as pressed into the face. Only figures go in it, never prose.
 */
export function Well({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.well, { backgroundColor: colors.briefWell, borderColor: colors.briefDeep, borderTopColor: colors.briefBack }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  wrap: { paddingRight: BACK, paddingBottom: BACK },
  back: { position: 'absolute', top: BACK, left: BACK, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: RIM },
  front: { borderRadius: radius.md, borderWidth: RIM, borderBottomWidth: LEDGE, overflow: 'hidden' },
  wrapThin: { paddingRight: THIN_BACK, paddingBottom: THIN_BACK },
  backThin: { position: 'absolute', top: THIN_BACK, left: THIN_BACK, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: THIN_RIM },
  frontThin: { borderRadius: radius.md, borderWidth: THIN_RIM, borderBottomWidth: THIN_LEDGE, overflow: 'hidden' },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md + 2,
    paddingBottom: space.md + 2,
    borderBottomWidth: RIM,
  },
  // Room for the action on both sides, so the title is still centred on the card.
  bandAction: { paddingHorizontal: minTouch - space.xs },
  action: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
  // The thin slab's band: a thinner rule and a little less height, so the video gets the room.
  bandThin: { paddingTop: space.md, paddingBottom: space.md, borderBottomWidth: THIN_RIM },
  title: { fontSize: 17, lineHeight: 24, letterSpacing: 0.5, flexShrink: 1, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  titleBn: { fontSize: 24, lineHeight: 34, flexShrink: 1, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  body: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg + 2, gap: space.lg },
  label: { fontSize: 12, lineHeight: 16, letterSpacing: 1 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 20 },
  sourceText: { fontSize: 11, lineHeight: 14 },
  well: { borderRadius: radius.sm, borderWidth: 1.5, borderTopWidth: 3, padding: space.md, gap: space.md },
});
