import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** The cap's height: a clear band of colour, not a hairline. */
export const CAP = 6;

/**
 * A solid cap of one colour across the top of a card: a course, concept, paper or summary part, in
 * its learn area's colour, so cards tell apart at a glance. It replaced the old `Wash`, a 13-20%
 * gradient fading to nothing, which read as glassmorphism (owner, 14 Dec 2026: "a more solid
 * colour", no low-opacity fills). Full colour, no opacity; the card's text stays on its white face.
 * Put it first inside a view with `overflow: 'hidden'` so it follows the radius.
 */
export function ColorCap({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[styles.cap, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  cap: { position: 'absolute', top: 0, left: 0, right: 0, height: CAP },
});
