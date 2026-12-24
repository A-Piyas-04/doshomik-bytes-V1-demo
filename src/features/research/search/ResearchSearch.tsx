import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Keyboard, Platform, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { PAPER_SEARCH_MAX_CHARS } from '@doshomik/shared';
import { useT } from '@/i18n';
import { hasBengali } from '@/lib/script';
import { fontFamily } from '@/theme/fonts';
import { useColors } from '@/theme/theme';
import { layout, minTouch, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { IconButton } from '@/ui/IconButton';
import { ArrowLeft, MagnifyingGlass, X } from '@/ui/icons';
import { noOutline } from '@/ui/noOutline';
import { headerBand } from '@/ui/ScreenHeader';
import { PaperSearchPanel } from './PaperSearchPanel';
import { usePaperSearchState } from './usePaperSearchState';

// ---------- Motion ----------
//
// Opening is occasional and the reader watches it, so it animates; it stays under 300 ms and uses
// a strong ease-out, so it answers the tap at once and settles softly. Closing is quicker.
// Two values drive it: `shape` (the field's growth, slides, blur) and `fade` (opacity). Normally
// they move together; with reduced motion the shape jumps while hidden and only the fade plays.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const OPEN_MS = 280;
const CLOSE_MS = 220;
const REDUCED_MS = 160;
/** Blur needs Android 12's RenderEffect; elsewhere the same motion plays without it. */
const CAN_BLUR = Platform.OS === 'android' && Number(Platform.Version) >= 31;
const BLUR_TEXT = 8;
const BLUR_PAGE = 6;

// ---------- Geometry (dp) ----------
// Closed: the 44 dp search button at the right, its glyph on the 16 dp edge (as before). Open: a
// back arrow at the left and the 42 dp field from beside it to the right edge. The field's
// background starts as a 42 dp circle behind the glyph and widens into the field; the glyph rides
// its left end to the place it keeps inside the field.
const FIELD_H = 42;
const HEADER_RIGHT = layout.screenPadding - 10;
const BACK_LEFT = space.xs;
const FIELD_LEFT = BACK_LEFT + minTouch + space.xs;
const FIELD_RIGHT = layout.screenPadding;
const FIELD_TOP = (layout.headerHeight - FIELD_H) / 2;
const BUTTON_TOP = (layout.headerHeight - minTouch) / 2;
const CLOSED_RIGHT = HEADER_RIGHT + (minTouch - FIELD_H) / 2;
/** The glyph's centre inside the open field, from its left edge, and its size there. */
const GLYPH_X = 22;
const GLYPH_OPEN = 19;
const GLYPH_CLOSED = 24;
const TEXT_LEFT = 40;

/**
 * A tab header whose search icon opens paper search in place: the icon widens into the search
 * field, the title gives way to a back arrow, and the page under the header cross-fades to
 * suggestions and results. Nothing navigates; closing (back arrow or Android back) plays it in
 * reverse and leaves the page as it was, scroll position included. The header holds the status
 * bar's inset, so the screen around it must not.
 */
export function ResearchSearch({ title, leading, children }: { title: string; leading?: ReactNode; children: ReactNode }) {
  const t = useT();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const state = usePaperSearchState();
  const { reset } = state;
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const width = useSharedValue(0);
  const shape = useSharedValue(0);
  const fade = useSharedValue(0);

  const onLayout = (event: LayoutChangeEvent) => width.set(event.nativeEvent.layout.width);

  const show = () => {
    setPanel(true);
    setOpen(true);
    const config = { duration: reduced ? REDUCED_MS : OPEN_MS, easing: EASE_OUT };
    shape.set(reduced ? 1 : withTiming(1, config));
    fade.set(withTiming(1, config));
  };

  const finishClose = useCallback(() => {
    setPanel(false);
    reset();
  }, [reset]);

  const hide = useCallback(() => {
    Keyboard.dismiss();
    setOpen(false);
    const config = { duration: reduced ? REDUCED_MS : CLOSE_MS, easing: EASE_OUT };
    if (!reduced) shape.set(withTiming(0, config));
    fade.set(
      withTiming(0, config, (done) => {
        if (!done) return;
        if (reduced) shape.set(0);
        scheduleOnRN(finishClose);
      }),
    );
  }, [reduced, shape, fade, finishClose]);

  // The keyboard rises with the field: focus once the field exists.
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  // Android back closes the search first, only while this screen is the one in front.
  useFocusEffect(
    useCallback(() => {
      // Only Android has a hardware back; web logs an error for the listener.
      if (!open || Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        hide();
        return true;
      });
      return () => sub.remove();
    }, [open, hide]),
  );

  const blur = (amount: number) => {
    'worklet';
    return CAN_BLUR && !reduced && amount > 0.05 ? [{ blur: amount }] : [];
  };

  // The title (and the version switch beside it in development) blurs away as the field arrives.
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fade.get(), [0, 0.5], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateX: reduced ? 0 : -10 * shape.get() }],
    filter: blur(BLUR_TEXT * shape.get()),
  }));

  // The field's background: a circle behind the glyph that widens to the field.
  const pillStyle = useAnimatedStyle(() => {
    const p = shape.get();
    return {
      opacity: interpolate(fade.get(), [0, 0.3], [0, 1], Extrapolation.CLAMP),
      right: interpolate(p, [0, 1], [CLOSED_RIGHT, FIELD_RIGHT]),
      width: interpolate(p, [0, 1], [FIELD_H, Math.max(FIELD_H, width.get() - FIELD_LEFT - FIELD_RIGHT)]),
    };
  });

  // The search glyph rides the field's left end into place, shrinking to the field's glyph size,
  // and hands over to the field's own (quieter) glyph as it arrives.
  const travelStyle = useAnimatedStyle(() => {
    const p = shape.get();
    const from = width.get() - HEADER_RIGHT - minTouch / 2;
    const to = FIELD_LEFT + GLYPH_X;
    return {
      opacity: reduced ? 1 - fade.get() : interpolate(p, [0.75, 1], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: reduced ? 0 : (to - from) * p }, { scale: interpolate(p, [0, 1], [1, GLYPH_OPEN / GLYPH_CLOSED]) }],
    };
  });
  const glyphStyle = useAnimatedStyle(() => ({
    opacity: reduced ? fade.get() : interpolate(shape.get(), [0.75, 1], [0, 1], Extrapolation.CLAMP),
  }));

  // The back arrow and the text come in from blur to clear, a touch after the field starts growing.
  const backStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fade.get(), [0.4, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: reduced ? 0 : 8 * (1 - shape.get()) }],
    filter: blur(BLUR_TEXT * (1 - shape.get())),
  }));
  const inputStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fade.get(), [0.35, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: reduced ? 0 : 12 * (1 - shape.get()) }],
    filter: blur(interpolate(shape.get(), [0.35, 1], [BLUR_TEXT, 0], Extrapolation.CLAMP)),
  }));

  // The page settles back a little; the search panel slides down over it from blur to clear.
  const pageStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduced ? 1 : interpolate(shape.get(), [0, 1], [1, 0.985]) }],
  }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fade.get(), [0.1, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: reduced ? 0 : -10 * (1 - shape.get()) }],
    filter: blur(BLUR_PAGE * (1 - shape.get())),
  }));

  const bengali = hasBengali(state.text);
  return (
    <>
      <View style={headerBand(colors, insets.top)}>
        <View style={styles.header} onLayout={onLayout}>
          <Animated.View style={[styles.titleRow, leading ? styles.withLeading : null, titleStyle]} pointerEvents={open ? 'none' : 'box-none'} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
            {/* Development only: the Research V1/V2 switch (features/research-v2). Absent otherwise. */}
            {leading}
            <AppText variant="display" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
          </Animated.View>

          <Animated.View pointerEvents="none" style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }, pillStyle]} />

          <Animated.View style={[styles.back, backStyle]} pointerEvents={open ? 'auto' : 'none'} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
            <IconButton icon={ArrowLeft} label={t('paperSearch.close')} onPress={hide} />
          </Animated.View>

          <Animated.View style={[styles.field, inputStyle]} pointerEvents={open ? 'auto' : 'none'} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
            <Animated.View style={[styles.fieldGlyph, glyphStyle]} pointerEvents="none">
              <MagnifyingGlass size={GLYPH_OPEN} color={colors.textTertiary} />
            </Animated.View>
            {panel ? (
              <TextInput
                ref={input}
                value={state.text}
                onChangeText={state.setText}
                onFocus={() => state.setEditing(true)}
                onSubmitEditing={() => state.commit(state.text)}
                submitBehavior="blurAndSubmit"
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                maxLength={PAPER_SEARCH_MAX_CHARS}
                placeholder={t('research.searchPlaceholder')}
                placeholderTextColor={colors.textTertiary}
                selectionColor={colors.accent}
                accessibilityLabel={t('research.searchPapers')}
                style={[noOutline, styles.input, { color: colors.text, fontFamily: fontFamily('sans', 'regular', bengali ? 'bengali' : 'latin') }]}
              />
            ) : null}
            {state.text ? (
              <IconButton
                icon={X}
                size={18}
                tone="textSecondary"
                label={t('common.clear')}
                onPress={() => {
                  state.clear();
                  input.current?.focus();
                }}
              />
            ) : null}
          </Animated.View>

          <Animated.View style={[styles.travel, travelStyle]} pointerEvents={open ? 'none' : 'auto'} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
            <IconButton icon={MagnifyingGlass} size={GLYPH_CLOSED} label={t('research.searchPapers')} onPress={show} />
          </Animated.View>
        </View>
      </View>

      <View style={styles.body}>
        <Animated.View style={[styles.body, pageStyle]} pointerEvents={open ? 'none' : 'auto'} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
          {children}
        </Animated.View>
        {panel ? (
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, panelStyle]} pointerEvents={open ? 'auto' : 'none'}>
            <PaperSearchPanel state={state} />
          </Animated.View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // The same height as every other tab's header, so opening search never shifts the page.
  header: { height: layout.headerHeight, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: layout.screenPadding, paddingRight: HEADER_RIGHT + minTouch },
  withLeading: { gap: space.sm },
  title: { flex: 1 },
  pill: { position: 'absolute', top: FIELD_TOP, height: FIELD_H, borderRadius: FIELD_H / 2, borderWidth: 1 },
  back: { position: 'absolute', left: BACK_LEFT, top: BUTTON_TOP },
  field: { position: 'absolute', left: FIELD_LEFT, right: FIELD_RIGHT, top: FIELD_TOP, height: FIELD_H, flexDirection: 'row', alignItems: 'center', paddingLeft: TEXT_LEFT },
  fieldGlyph: { position: 'absolute', left: GLYPH_X - GLYPH_OPEN / 2, top: (FIELD_H - GLYPH_OPEN) / 2 },
  input: { flex: 1, height: FIELD_H, fontSize: 15, paddingVertical: 0 },
  travel: { position: 'absolute', right: HEADER_RIGHT, top: BUTTON_TOP },
  body: { flex: 1 },
});
