import { useCallback, useEffect, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Thread } from '@/api/social';
import { compactNumber, useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { motion, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { KeyboardView } from '@/ui/Keyboard';
import { SheetHandle } from '@/ui/SheetHandle';
import { CommentThread } from './CommentThread';

/** Light enough that the reel stays watchable above the sheet. */
const SCRIM = 'rgba(0, 0, 0, 0.25)';
/** The sheet's share of the screen; the reel keeps playing in the rest. */
const SHEET = 0.72;
const CLOSE_MS = 220;

/**
 * A thread in a sheet: a post's comments over a reel, which keeps playing above it (the screen
 * keeps its focus, so the pager doesn't pause), or a paper's discussion over its brief (owner,
 * 13 Dec 2026: the discussion must slide in, never jump). It slides up, follows a drag on its
 * header, and slides down on a drag past a quarter of its height or a flick, a tap above it, or
 * Back. The composer rides above the keyboard (react-native-keyboard-controller follows the
 * Modal's window on Android). `focus` opens it with the composer focused; `title` replaces
 * "Comments".
 */
export function CommentsSheet({
  thread,
  count,
  onClose,
  focus,
  title,
}: {
  thread: Thread | null;
  count: number;
  onClose: () => void;
  focus?: boolean;
  title?: string;
}) {
  if (!thread) return null;
  return <Sheet key={`${thread.kind}:${thread.id}`} thread={thread} count={count} onClose={onClose} focus={focus} title={title} />;
}

function Sheet({ thread, count, onClose, focus, title }: { thread: Thread; count: number; onClose: () => void; focus?: boolean; title?: string }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height: screen } = useWindowDimensions();
  const sheetHeight = Math.round(screen * SHEET);
  const offset = useSharedValue(screen);
  const shade = useSharedValue(0);
  const closing = useSharedValue(false);

  useEffect(() => {
    offset.set(withTiming(0, { duration: motion.screen, easing: Easing.out(Easing.cubic) }));
    shade.set(withTiming(1, { duration: motion.screen }));
  }, [offset, shade]);

  const close = useCallback(() => {
    if (closing.get()) return;
    closing.set(true);
    offset.set(withTiming(screen, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) }));
    shade.set(withTiming(0, { duration: CLOSE_MS }));
    setTimeout(onClose, CLOSE_MS);
  }, [offset, shade, closing, screen, onClose]);

  const drag = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetY(6)
        .onUpdate((e) => offset.set(Math.max(0, e.translationY)))
        .onEnd((e) => {
          if (e.translationY > sheetHeight / 4 || e.velocityY > 900) close();
          else offset.set(withTiming(0, { duration: motion.state, easing: Easing.out(Easing.cubic) }));
        }),
    [offset, sheetHeight, close],
  );

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));
  const shadeStyle = useAnimatedStyle(() => ({ opacity: shade.get() }));

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }, shadeStyle]} />
        <KeyboardView style={styles.fill}>
          {/* The space above the sheet is the close target. It sits in the same column as the
              sheet rather than under it, so no full-screen layer stands between it and a tap. */}
          <View style={styles.fill}>
            <Pressable style={[styles.fill, { minHeight: insets.top + space.x3 }]} onPress={close} accessibilityLabel={t('common.close')} />
            <Animated.View style={[styles.sheet, { height: sheetHeight, backgroundColor: colors.surface }, sheetStyle]}>
              <GestureDetector gesture={drag}>
                <View style={[styles.head, { borderBottomColor: colors.divider }]}>
                  <SheetHandle />
                  <View style={styles.titleRow}>
                    <AppText variant="bodyStrong" accessibilityRole="header">
                      {title ?? t('comments.title')}
                    </AppText>
                    {count > 0 ? (
                      <AppText variant="label" tone="textTertiary">
                        {compactNumber(count)}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </GestureDetector>
              <CommentThread thread={thread} focus={focus} bottomInset={insets.bottom} />
            </Animated.View>
          </View>
        </KeyboardView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Shrinks with the space left when the keyboard is up; the column keeps the top clear.
  sheet: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden',
  },
  head: { alignItems: 'center', paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
});
