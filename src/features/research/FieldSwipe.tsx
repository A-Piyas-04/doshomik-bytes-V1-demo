import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { tick } from '@/lib/haptics';
import { TabSwap } from '@/ui/TabSwap';

/** How far, or how fast, a sideways swipe must go to change field. */
const DISTANCE = 64;
const SPEED = 600;

/**
 * A field's content that changes with the field tabs: the new field slides and fades in from the
 * side you moved towards (TabSwap), and a sideways swipe moves to the next or previous field, as
 * in any tabbed app. The swipe only claims clearly sideways drags, so the page still scrolls.
 */
export function FieldSwipe({ order, value, onChange, children }: { order: readonly string[]; value: string; onChange: (slug: string) => void; children: ReactNode }) {
  const swipe = useMemo(() => {
    const index = order.indexOf(value);
    const move = (step: number) => {
      const next = order[index + step];
      if (!next) return;
      tick();
      onChange(next);
    };
    return Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-24, 24])
      .failOffsetY([-14, 14])
      .onEnd((e) => {
        if (e.translationX <= -DISTANCE || e.velocityX <= -SPEED) move(1);
        else if (e.translationX >= DISTANCE || e.velocityX >= SPEED) move(-1);
      });
  }, [order, value, onChange]);

  return (
    <GestureDetector gesture={swipe} touchAction="pan-y">
      {/* A stable view for the detector: TabSwap remounts its own per field. */}
      <View collapsable={false}>
        <TabSwap value={value} order={order}>
          {children}
        </TabSwap>
      </View>
    </GestureDetector>
  );
}
