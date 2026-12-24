import { StyleSheet, View } from 'react-native';
import { space } from '@/theme/tokens';

/** The gap between cards in a list of papers (Library, paper search). */
export function CardGap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  gap: { height: space.md },
});
