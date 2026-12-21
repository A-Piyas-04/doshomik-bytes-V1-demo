import { Platform } from 'react-native';

/**
 * Web only: CSS transitions for the press states React Native draws as instant style swaps. A
 * raised button sinking into its ledge (Button, RaisedTap) and a row filling with the pressed
 * colour (Tap `fill`) ease over ~150 ms instead of snapping (owner, 14 Dec 2026: every button
 * smooth). Native keeps the platform's own instant press, which is what Android and iOS do.
 * Mark an element with `{...motionMark('ledge' | 'fill')}`; the stylesheet is added once on import.
 */
const CSS = `
[data-motion="ledge"] { transition: border-bottom-width 130ms ease, margin-top 130ms ease, background-color 160ms ease, border-color 160ms ease; }
[data-motion="fill"] { transition: background-color 160ms ease; }
`;

if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('app-motion')) {
  const tag = document.createElement('style');
  tag.id = 'app-motion';
  tag.textContent = CSS;
  document.head.appendChild(tag);
}

/** React Native Web turns `dataSet` into data-* attributes; native ignores it. */
export function motionMark(kind: 'ledge' | 'fill'): object {
  return Platform.OS === 'web' ? { dataSet: { motion: kind } } : {};
}
