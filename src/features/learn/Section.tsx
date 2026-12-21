import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { layout, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tap } from '@/ui/Tap';
import { Sheet } from '@/ui/Raised';

/** A section's name: plain and bold, with one optional action on the right ("See all"). */
export function Heading({ label, action, onAction }: { label: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.heading}>
      <AppText variant="title" accessibilityRole="header" style={styles.flex}>
        {label}
      </AppText>
      {action && onAction ? (
        <Tap onPress={onAction} hitSlop={12}>
          <AppText variant="label" weight="semibold" tone="accent">
            {action}
          </AppText>
        </Tap>
      ) : null}
    </View>
  );
}

/** Rows on one white sheet, edge to edge: a hairline above, the ledge under it. */
export function Rows({ children }: { children: ReactNode }) {
  return <Sheet>{children}</Sheet>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // More room above than below, so a heading belongs to the list under it.
  heading: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: layout.screenPadding, paddingTop: space.x3, paddingBottom: space.md },
});
