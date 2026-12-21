import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidManifest, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Dynamic Expo config for the demo. Static values live in app.json.
 *
 * The demo is one variant with its own Android identity, so it can sit next to the real app on a
 * phone without replacing it. It shows the app's own name: it is the app, with captured content.
 */
const PACKAGE_ID = 'com.doshomik.bytes.demo';

/**
 * The app is portrait; only a full-screen video turns with the phone (LessonVideo frees the lock
 * at run time with expo-screen-orientation). app.json's `orientation` is "default" because iOS can
 * only rotate into orientations its Info.plist lists (the plugin's initialOrientation keeps iOS
 * portrait from launch). On Android that same setting would leave the launch and splash screen
 * free to start sideways, so the main activity is pinned to portrait here instead; the run-time
 * lock overrides it while a video is full screen.
 */
const withPortraitAndroid: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults).$['android:screenOrientation'] = 'portrait';
    return mod;
  });

export default ({ config }: ConfigContext): ExpoConfig =>
  withPortraitAndroid({
    ...config,
    name: 'Doshomik Bytes',
    slug: config.slug ?? 'doshomik-bytes-demo',
    android: { ...config.android, package: PACKAGE_ID },
  });
