// The demo's entry point: Expo Router's own entry with one step in front, which handles `?reset`
// and stale upload URLs in the browser's storage before the app reads either (src/demo/startup.ts).
import '@expo/metro-runtime'; // stays first: Fast Refresh on web depends on it
import './src/demo/startup';
import 'expo-router/entry';
