import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import type { IconComponent } from './icons';
import { EDGE } from './Raised';
import { motionMark } from './webMotion';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'practice';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  kind?: Kind;
  /** 44 dp (default), 36 dp inside rows, 52 dp for the one big action of a screen. */
  size?: 'lg' | 'md' | 'sm';
  icon?: IconComponent;
  /** Icon after the label (external links). */
  trailingIcon?: IconComponent;
  disabled?: boolean;
  loading?: boolean;
  /** Stretch to the parent's width. */
  block?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Buttons. One primary per view. Radius 8 (never a pill). Secondary is a quiet `elevated` fill with no
 * outline, ghost is text only (for low-emphasis actions inside rows). Practice is the primary of
 * practice and exam screens: Practice's yellow with ink text.
 *
 * Every filled button stands on a 3 dp ledge in a deeper shade of its fill (teal on `accentEdge`,
 * yellow on `practiceEdge`, the quiet fill on `edge`) and presses in like a raised card: the ledge
 * drops to 1 dp and the face moves down, inside the same footprint (owner, 5 Dec 2026: the 3D look
 * everywhere, no shadows). Ghost has no face, so it dims instead.
 *
 * Disabled is its own state, not a faded copy: the quiet fill, flat, with tertiary text, so "not
 * yet" never looks like a washed-out primary. Loading keeps the button's colours and shows a spinner.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'md',
  icon: Icon,
  trailingIcon: Trailing,
  disabled,
  loading,
  block,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const colors = useColors();
  const off = disabled && !loading;
  const FG: Record<Kind, string> = { primary: colors.onPrimary, practice: colors.onPractice, danger: colors.danger, ghost: colors.accent, secondary: colors.text };
  const fg = off ? colors.textTertiary : FG[kind];
  // RD's secondary button is compact and bordered (a thin warm outline on its own ledge) instead of
  // the quiet fill; light and dark have no outline token, so they keep the fill.
  const outline = kind === 'secondary' && !off ? colors.buttonOutline : null;
  const face = outline
    ? 'transparent'
    : kind === 'ghost'
      ? 'transparent'
      : kind === 'primary' && !off
        ? colors.primary
        : kind === 'practice' && !off
          ? colors.practice
          : // Secondary, danger and any disabled button: a quiet fill, no outline, so a screen of buttons isn't a screen of boxes.
            colors.elevated;
  const ledge = kind === 'ghost' || off ? null : kind === 'primary' ? colors.primaryEdge : kind === 'practice' ? colors.practiceEdge : (outline ?? colors.edge);
  const height = size === 'lg' ? 52 : size === 'md' ? 44 : 36;
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[styles.base, { height }, block ? styles.block : null, style]}
    >
      {({ pressed }) => {
        const down = pressed && !inactive;
        return (
          <View
            {...motionMark('ledge')}
            style={[
              styles.face,
              { backgroundColor: face, paddingHorizontal: kind === 'ghost' ? space.sm : size === 'sm' ? space.md : space.lg },
              outline ? { borderWidth: 1, borderColor: outline } : null,
              ledge ? { borderBottomColor: ledge, borderBottomWidth: down ? EDGE.pressed : EDGE.bottom, marginTop: down ? EDGE.bottom - EDGE.pressed : 0 } : null,
              down && !ledge ? styles.dimmed : null,
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color={fg} />
            ) : (
              <View style={styles.content}>
                {Icon ? <Icon size={size === 'lg' ? 20 : 18} color={fg} weight="bold" /> : null}
                <AppText variant={size === 'sm' ? 'label' : 'bodyStrong'} weight="semibold" style={{ color: fg }} numberOfLines={1}>
                  {label}
                </AppText>
                {Trailing ? <Trailing size={16} color={fg} weight="bold" /> : null}
              </View>
            )}
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minWidth: 44 },
  block: { alignSelf: 'stretch' },
  face: { flex: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.6 },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
