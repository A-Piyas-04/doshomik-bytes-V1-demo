import { StyleSheet, View } from 'react-native';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';

/**
 * The grip at the top of every sheet (filters, actions, comments): one size, one colour, one
 * place, so all sheets read as the same object. It shows the sheet can be dragged or dismissed.
 */
export function SheetHandle() {
  const colors = useColors();
  return (
    <View style={styles.zone} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.grip, { backgroundColor: colors.textTertiary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { height: space.xl, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 36, height: 4, borderRadius: 2, opacity: 0.4 },
});
