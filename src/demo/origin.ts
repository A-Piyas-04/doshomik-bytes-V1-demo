import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the demo's own files live: the captured data (`/demo-data`) and every image and video
 * (`/media`). They ship in `public/`, so on the web they come from the page's own origin.
 *
 * A native build (Expo Go or an APK) has no origin of its own: set `EXPO_PUBLIC_DEMO_ORIGIN` to the
 * deployed demo (e.g. https://your-demo.vercel.app). In development it falls back to the machine
 * Metro serves from, which serves `public/` too.
 */
function resolveOrigin(): string {
  const explicit = process.env.EXPO_PUBLIC_DEMO_ORIGIN?.trim();
  if (explicit) return explicit;
  if (Platform.OS === 'web') return typeof window === 'undefined' ? '' : window.location.origin;
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.split('/')[0]?.trim();
  return host ? `http://${host}` : 'http://localhost:8081';
}

export const DEMO_ORIGIN = resolveOrigin().replace(/\/$/, '');

/** A path on the demo's origin as a full URL ("/media/x.mp4" → "https://…/media/x.mp4"). */
export const absolute = (path: string) => `${DEMO_ORIGIN}${path}`;

/** Paths the capture wrote relative to the origin: media files and share links. */
const RELATIVE = /^\/(media|demo-data|p|papers|courses)\//;

/** Makes every captured relative link absolute, so share links and native players get full URLs. */
export function absoluteLinks<T>(value: T): T {
  if (typeof value === 'string') return (RELATIVE.test(value) ? absolute(value) : value) as T;
  if (Array.isArray(value)) return value.map(absoluteLinks) as T;
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) copy[key] = absoluteLinks(entry);
    return copy as T;
  }
  return value;
}
