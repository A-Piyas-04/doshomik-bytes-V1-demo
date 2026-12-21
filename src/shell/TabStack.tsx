import { useColors } from '@/theme/theme';
import { Stack, stackOptions } from './AppStack';

/**
 * The stack inside every tab. Screens draw their own headers (ScreenHeader) for full control.
 * Screens slide in from the right and slide back out when you go back, except comments, which
 * rise from the bottom like a sheet over the post or reel they belong to (they stay a pushed screen
 * so the composer sits above the keyboard reliably on Android), and a paper's View all, which rises
 * over the paper and closes with a ✕. Both directions animate on web too (AppStack).
 */
export function TabStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={({ route }) =>
        stackOptions({
          background: colors.bg,
          animation: route.name.includes('comments/') || route.name.endsWith('paper/[id]/summary') ? 'slide_from_bottom' : 'slide_from_right',
        })
      }
    />
  );
}
