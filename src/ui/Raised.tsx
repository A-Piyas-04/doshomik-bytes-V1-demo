import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { motionMark } from './webMotion';

// The app's one depth language (owner, 5 Dec 2026: "subtle 3D effects, not shadow 3D effects").
// Nothing casts a shadow; things that sit on the page stand on a ledge instead: a thicker bottom
// edge in a deeper shade of the thing itself. Four forms, all here:
//   - Raised / RaisedTap: an inset rounded panel or card (white, on the grey `edge`).
//   - Sheet: a full-width white block (a list, a section), hairline on top, ledge under it.
//   - SheetGap: the page strip between full-width sheets in a feed.
//   - block(): a coloured block (a yellow lead, an ink tile, a washed tile) on a ledge of its colour.
// Buttons draw the same ledge themselves (ui/Button.tsx). docs/frontend-implementation-notes.md §17.

/**
 * The "raised paper" edge: a 1.5 dp border all round and a 3 dp bottom edge, in the edge token
 * unless a state colours it. Pressing drops the edge to 1 dp and moves the surface 2 dp down, so it
 * reads as pushed in while its footprint stays the same and nothing around it moves.
 */
export const EDGE = { side: 1.5, bottom: 3, pressed: 1 } as const;

/** A coloured block's edge: a 1.5 dp rim and a 4 dp ledge, a touch deeper than a white sheet's. */
export const BLOCK = { side: 1.5, bottom: 4 } as const;

/**
 * A coloured block on its ledge: `face` fills it, `edge` (a deeper shade of the face: practiceEdge,
 * bannerEdge, a colour block's edge from areaColors.ts) draws the rim and the 4 dp ledge. Spread it into a
 * view's style; the view keeps its own radius and padding.
 */
export function block(face: string, edge: string): ViewStyle {
  return { backgroundColor: face, borderColor: edge, borderWidth: BLOCK.side, borderBottomWidth: BLOCK.bottom };
}

interface RaisedProps {
  children?: ReactNode;
  /** The border and bottom edge; the edge token by default. */
  edge?: string;
  /** The face; the surface by default. */
  face?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A raised panel: something that reads as one unit (a panel of practice modes, the exam's record,
 * a list of attempts, answer options). Keep vertical spacing on the parent (gap), not on this view:
 * the pressed state of RaisedTap owns its top margin.
 */
export function Raised({ children, edge, face, style }: RaisedProps) {
  const colors = useColors();
  return <View style={[styles.base, { borderColor: edge ?? colors.edge, backgroundColor: face ?? colors.surface }, cardShadow(colors.cardShadow), style]}>{children}</View>;
}

/**
 * RD's soft layered shadow under a raised card, beside the ledge (the palette's `cardShadow`); no
 * style at all in light and dark, which keep the ledge alone.
 */
export function cardShadow(shadow: string | null): ViewStyle | null {
  return shadow ? { boxShadow: shadow } : null;
}

/** A raised surface you press. Disabled keeps the edge and stays still. */
export function RaisedTap({ edge, face, style, disabled, ...rest }: Omit<PressableProps, 'style'> & RaisedProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      disabled={disabled}
      {...motionMark('ledge')}
      {...rest}
      style={({ pressed }) => [
        styles.base,
        { borderColor: edge ?? colors.edge, backgroundColor: face ?? colors.surface },
        cardShadow(colors.cardShadow),
        style,
        pressed && !disabled ? styles.pressed : null,
      ]}
    />
  );
}

/**
 * A full-width white block on the page: a list of rows, a section's content. A `border` hairline on
 * top, the 3 dp `edge` ledge under it, nothing at the sides (it runs edge to edge). Put a heading
 * above it on the page, not inside it.
 */
export function Sheet({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.sheet, { backgroundColor: colors.surface, borderTopColor: colors.border, borderBottomColor: colors.edge }, style]}>{children}</View>;
}

/**
 * The gap between full-width sheets in a feed: the sheet above ends on the 3 dp ledge, then the page
 * shows, then a hairline starts the next sheet. Each post reads as a sheet laid on the page, with no
 * shadow (owner, 5 Dec 2026: sections must stay distinct on the near-white page).
 */
export function SheetGap() {
  const colors = useColors();
  return <View style={[styles.sheetGap, { backgroundColor: colors.bg, borderTopColor: colors.edge, borderBottomColor: colors.border }]} />;
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, borderWidth: EDGE.side, borderBottomWidth: EDGE.bottom },
  pressed: { borderBottomWidth: EDGE.pressed, marginTop: EDGE.bottom - EDGE.pressed },
  sheet: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: EDGE.bottom },
  sheetGap: { height: EDGE.bottom + space.md + 1, borderTopWidth: EDGE.bottom, borderBottomWidth: 1 },
});
