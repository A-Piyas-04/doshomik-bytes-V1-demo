import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors, useTheme } from '@/theme/theme';
import { readableOn } from '@/theme/area';
import { layout, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { ArrowRight, CaretRight, type IconComponent } from './icons';
import { Tap } from './Tap';
import { EDGE } from '@/ui/Raised';

/** A hairline between list rows, inset to the text column. */
export function Divider({ inset = layout.screenPadding, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginLeft: inset }, style]} />;
}

/** A section label: mono, small, with an optional action on the right ("See all"). */
export function SectionLabel({ label, action, onAction, style }: { label: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <AppText variant="meta" tone="textTertiary" accessibilityRole="header">
        {label}
      </AppText>
      {action && onAction ? (
        <Tap onPress={onAction} hitSlop={12}>
          <AppText variant="label" tone="accent">
            {action}
          </AppText>
        </Tap>
      ) : null}
    </View>
  );
}

/**
 * A bold section head for discovery surfaces (Learn, Explore): a coloured glyph, the title, and an
 * arrow when the whole head opens the full list.
 */
export function SectionTitle({ icon: Icon, color, title, onPress }: { icon: IconComponent; color: string; title: string; onPress?: () => void }) {
  const colors = useColors();
  const body = (
    <>
      <Icon size={18} weight="fill" color={color} />
      <AppText variant="title" accessibilityRole="header" style={styles.flex}>
        {title}
      </AppText>
      {onPress ? <ArrowRight size={16} weight="bold" color={colors.textTertiary} /> : null}
    </>
  );
  return onPress ? (
    <Tap feedback="none" onPress={onPress} style={styles.sectionTitle}>
      {body}
    </Tap>
  ) : (
    <View style={styles.sectionTitle}>{body}</View>
  );
}

interface NavRowProps {
  title: string;
  subtitle?: string;
  icon?: IconComponent;
  onPress: () => void;
  trailing?: ReactNode;
  /** Draw the chevron (navigation) — off for rows that act in place. */
  chevron?: boolean;
  accessibilityHint?: string;
}

/**
 * A tappable row: icon, title, one line of explanation, chevron. Used for doors to other screens.
 * The icon is a bare 22 dp glyph (no tile around it), so a column of rows isn't a column of boxes.
 * A divider between rows starts at the text: `NAV_TEXT_INSET`.
 */
export function NavRow({ title, subtitle, icon: Icon, onPress, trailing, chevron = true, accessibilityHint }: NavRowProps) {
  const colors = useColors();
  return (
    <Tap feedback="fill" onPress={onPress} accessibilityHint={accessibilityHint} style={styles.navRow}>
      {Icon ? (
        <View style={styles.navIcon}>
          <Icon size={22} color={colors.textSecondary} />
        </View>
      ) : null}
      <View style={styles.navText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="textSecondary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {chevron ? <CaretRight size={16} color={colors.textTertiary} /> : null}
    </Tap>
  );
}

/** The small spinner at the end of a list while the next page loads. */
export function ListFooter({ loading, done, doneLabel }: { loading: boolean; done?: boolean; doneLabel?: string }) {
  const colors = useColors();
  if (loading) {
    return (
      <View style={styles.footer}>
        <ActivityIndicator color={colors.textTertiary} />
      </View>
    );
  }
  if (done && doneLabel) {
    return (
      <View style={styles.footer}>
        <AppText variant="caption" tone="textTertiary">
          {doneLabel}
        </AppText>
      </View>
    );
  }
  return <View style={styles.footerSpace} />;
}

/**
 * A small badge: mint for reading state ("✓ Explored"), amber for New/Trending/Next, neutral for
 * Draft or a language, or an area's colours. `icon` goes before the label. In light it sits on a
 * pale solid wash in the colour's ink. In dark it is the solid colour itself, with black or white
 * on it, whichever reads better: a pale or deep mix over black reads as see-through glass (owner,
 * 14 Dec 2026). Neutral stays the elevated grey in both.
 */
export function Tag({
  label,
  tone = 'neutral',
  icon: Icon,
  color,
  size = 'regular',
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'highlight' | 'danger';
  icon?: IconComponent;
  /** An area's colours: its badge background (`tint`) and ink. */
  color?: { tint: string; ink: string };
  /** `small`: a compact badge for dense tiles (a paper tile's area), far under the text beside it. */
  size?: 'regular' | 'small';
}) {
  const { scheme, colors } = useTheme();
  const dark = scheme === 'dark';
  const solid = color?.tint ?? (tone === 'accent' ? colors.accent : tone === 'highlight' ? colors.highlight : null);
  const bg = dark
    ? (solid ?? colors.elevated)
    : (color?.tint ?? (tone === 'accent' ? colors.accentWash : tone === 'highlight' ? colors.highlightWash : colors.elevated));
  const fg =
    dark && solid
      ? readableOn(solid)
      : (color?.ink ?? (tone === 'accent' ? colors.accent : tone === 'highlight' ? colors.highlightText : tone === 'danger' ? colors.danger : colors.textSecondary));
  return (
    <View style={[styles.tag, size === 'small' ? styles.tagSmall : null, { backgroundColor: bg }]}>
      {Icon ? <Icon size={size === 'small' ? 10 : 12} weight="bold" color={fg} /> : null}
      <AppText variant={size === 'small' ? 'tiny' : 'micro'} weight="semibold" style={{ color: fg }}>
        {label}
      </AppText>
    </View>
  );
}

/** A white rounded group on the page, lifted by the 3 dp ledge: rows inside are separated by hairlines. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border, borderBottomColor: colors.edge, borderBottomWidth: EDGE.bottom }, style]}>{children}</View>;
}

const NAV_ICON = 24;
/** Where a divider between NavRows starts: under the text, past the glyph. */
export const NAV_TEXT_INSET = layout.screenPadding + NAV_ICON + space.md;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.xl, paddingBottom: space.md },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: space.xxl,
    paddingBottom: space.sm,
  },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: layout.screenPadding, paddingVertical: space.md, minHeight: 56 },
  navIcon: { width: NAV_ICON, alignItems: 'center' },
  navText: { flex: 1, gap: 2 },
  footer: { paddingVertical: space.xxl, alignItems: 'center' },
  footerSpace: { height: space.xxl },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, height: 22, borderRadius: 4, alignSelf: 'flex-start' },
  tagSmall: { gap: 3, paddingHorizontal: 5, height: 15, borderRadius: 3 },
  group: { marginHorizontal: layout.screenPadding, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
});
