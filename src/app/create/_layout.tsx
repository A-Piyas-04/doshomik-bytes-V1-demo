import { Stack, stackOptions } from '@/shell/AppStack';
import { useColors } from '@/theme/theme';

/** Create flows: full screen, no swipe-to-dismiss (a draft is never thrown away silently). Each step slides in and back out. */
export default function CreateLayout() {
  const colors = useColors();
  return <Stack screenOptions={stackOptions({ gestureEnabled: false, background: colors.surface })} />;
}
