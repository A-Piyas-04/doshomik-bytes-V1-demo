import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { KeyboardView } from './Keyboard';
import { SheetHandle } from './SheetHandle';
import { useSheetMotion } from './usePresence';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Pinned under the scrolling content (primary action). */
  footer?: ReactNode;
  /** Cap the height (fraction of the screen). */
  maxHeight?: `${number}%`;
}

/**
 * A bottom sheet on a native Modal: scrim, rounded top, the shared handle, title, scrolling body, pinned
 * footer, and keyboard avoidance for inputs. Android Back and a tap on the scrim close it. The sheet
 * is white like every surface rows live on (and like the action sheet), edged in `border`; the
 * footer is a bottom bar with a `border` rule on top.
 */
export function BottomSheet({ visible, onClose, title, subtitle, children, footer, maxHeight = '85%' }: BottomSheetProps) {
  const colors = useColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  // Slides up on open and back down on close; it stays mounted until the slide down ends.
  const motion = useSheetMotion(visible);
  if (!motion.mounted) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, motion.scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
      </Animated.View>
      {/* box-none: a tap above the sheet reaches the scrim and closes it. */}
      <KeyboardView style={styles.anchor} pointerEvents="box-none">
        <View style={styles.anchor} pointerEvents="box-none">
          <Animated.View
            onLayout={motion.onLayout}
            style={[styles.sheet, { maxHeight, backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + space.sm }, motion.sheet]}
          >
            <SheetHandle />
            {title ? (
              <View style={styles.header}>
                <AppText variant="title" accessibilityRole="header">
                  {title}
                </AppText>
                {subtitle ? (
                  <AppText variant="caption" tone="textSecondary">
                    {subtitle}
                  </AppText>
                ) : null}
              </View>
            ) : null}
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} bounces={false}>
              {children}
            </ScrollView>
            {footer ? <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View> : null}
          </Animated.View>
        </View>
      </KeyboardView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  anchor: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  header: { paddingHorizontal: layout.screenPadding, paddingTop: space.xs, paddingBottom: space.md, gap: space.xs },
  body: { paddingBottom: space.md },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
