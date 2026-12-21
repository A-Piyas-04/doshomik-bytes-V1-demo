import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * A number that counts to its new value instead of jumping (XP totals and gains). The first value
 * shows as it is; later changes run from the number on screen. `from` starts the count somewhere
 * else on mount ("+30 XP" counts up from 0). Reduced motion shows the value at once.
 */
export function useCountUp(value: number, { from, duration = 600, delay = 0 }: { from?: number; duration?: number; delay?: number } = {}): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : (from ?? value));
  const current = useRef(shown);

  useEffect(() => {
    if (reduced) {
      current.current = value;
      return;
    }
    const start = current.current;
    if (start === value) return;
    let frame = 0;
    let begin = 0;
    const step = (now: number) => {
      if (!begin) begin = now;
      const t = Math.min(1, (now - begin) / duration);
      // Ease out: fast at first, settling on the number.
      const next = Math.round(start + (value - start) * (1 - Math.pow(1 - t, 3)));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [value, reduced, duration, delay]);

  return reduced ? value : shown;
}
