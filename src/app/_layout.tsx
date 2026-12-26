import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationTheme } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { persistOptions, queryClient, wireQueryManagers } from '@/api/query';
import { wireConnectionPhase } from '@/lib/connection';
import { loadPrefs, usePrefs } from '@/lib/prefs';
import { AchievementToast } from '@/features/xp/AchievementToast';
import { LevelUpCelebration } from '@/features/xp/LevelUpCelebration';
import { AppLoader } from '@/shell/AppLoader';
import { Stack, stackOptions } from '@/shell/AppStack';
import { fontAssets, loadRdFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { ActionSheetHost } from '@/ui/ActionSheet';
import { KeyboardRoot } from '@/ui/Keyboard';
import { ToastHost } from '@/ui/Toast';
import '@/ui/webMotion';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Deep links land on top of the tabs, so Back always has somewhere to go. */
export const unstable_settings = { anchor: '(tabs)' };

function RootStack() {
  const { scheme, colors } = useTheme();
  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, card: colors.bg, border: colors.border, text: colors.text, primary: colors.accent } };
  }, [scheme, colors]);

  return (
    <NavigationTheme value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* Every screen animates in and back out, on web too (shell/AppStack). */}
      <Stack screenOptions={stackOptions({ background: colors.bg })}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create" options={stackOptions({ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false, background: colors.surface })} />
        <Stack.Screen name="edit-profile" options={stackOptions({ presentation: 'fullScreenModal', animation: 'slide_from_bottom', background: colors.bg })} />
        <Stack.Screen name="reels" options={stackOptions({ animation: 'slide_from_right', background: '#000' })} />
        <Stack.Screen name="reel/[id]" options={stackOptions({ animation: 'fade', background: '#000' })} />
        <Stack.Screen name="breakdown/[id]" options={stackOptions({ animation: 'slide_from_right', background: '#000' })} />
        <Stack.Screen name="viewer" options={stackOptions({ presentation: 'transparentModal', animation: 'fade' })} />
      </Stack>
      <ToastHost />
      <AchievementToast />
      <ActionSheetHost />
      <LevelUpCelebration />
    </NavigationTheme>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const prefsLoaded = usePrefs((s) => s.hydrated);
  const [cacheRestored, setCacheRestored] = useState(false);
  // RD's heading face loads before the loader lifts when RD is the saved theme, so an RD start
  // never shows a font swap. Light and dark never load it. Once the loader has gone it stays gone.
  const rdTheme = usePrefs((s) => s.hydrated && s.theme === 'rd');
  const [rdFontsReady, setRdFontsReady] = useState(false);
  useEffect(() => {
    if (rdTheme) void loadRdFonts().then(() => setRdFontsReady(true));
  }, [rdTheme]);

  useEffect(() => {
    void loadPrefs();
    const unwireConnection = wireConnectionPhase();
    const unwireQueries = wireQueryManagers();
    return () => {
      unwireQueries();
      unwireConnection();
    };
  }, []);

  // A font that fails to load must not block the app: the system font stands in.
  const ready = (fontsLoaded || !!fontError) && prefsLoaded && (!rdTheme || rdFontsReady) && cacheRestored;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions} onSuccess={() => setCacheRestored(true)} onError={() => setCacheRestored(true)}>
          <ThemeProvider>
            <KeyboardRoot>
              {prefsLoaded && (fontsLoaded || fontError) ? <RootStack /> : null}
              <AppLoader ready={ready} />
            </KeyboardRoot>
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Clipped: a page sliding in from the right is overflow to a phone's browser, which widened and
// doubled the whole layout for a moment and so lost the scroll position of the page below.
const styles = StyleSheet.create({ root: { flex: 1, overflow: 'hidden' } });
