import { palettes, type SchemeName } from '@/theme/tokens';

// Shared by HtmlLesson (native WebView) and HtmlLesson.web (sandboxed iframe).
// An interactive or diagram lesson is one self-contained HTML page (apps/api/demo/artifacts/
// README.md has the contract). The app themes it and sizes the frame to its content.

const HEIGHT_MESSAGE = 'doshomik:height';

/**
 * The page as the frame loads it: the app's theme as the first attribute of <html> (the first
 * of two duplicate attributes wins, so this overrides the page's own default), and a script that
 * reports the content height whenever it changes.
 */
export function preparePage(html: string, scheme: SchemeName): string {
  // A lesson page knows light and dark only. RD opens it as light and then lays RD's colours over
  // light's variables (a later rule with higher specificity), so its own rules stay untouched.
  const attrs = scheme === 'rd' ? 'data-theme="light" data-rd' : `data-theme="${scheme}"`;
  const themed = /<html[\s>]/i.test(html) ? html.replace(/<html/i, `<html ${attrs}`) : `<html ${attrs}>${html}</html>`;
  const rd = scheme === 'rd' ? RD_LESSON_STYLE : '';
  const reporter =
    '<script>(function(){var last=0;function send(){var h=Math.ceil(document.documentElement.getBoundingClientRect().height);' +
    `if(!h||h===last)return;last=h;var m=JSON.stringify({type:'${HEIGHT_MESSAGE}',height:h});` +
    'if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else if(window.parent!==window)window.parent.postMessage(m,"*");}' +
    'if(window.ResizeObserver)new ResizeObserver(send).observe(document.documentElement);window.addEventListener("load",send);send();})();</script>';
  return /<\/body>/i.test(themed) ? themed.replace(/<\/body>/i, `${rd}${reporter}</body>`) : themed + rd + reporter;
}

/** RD's palette as a lesson page's variables (the names every lesson page uses). */
const RD_LESSON_STYLE = (() => {
  const c = palettes.rd;
  const vars = {
    '--bg': c.bg,
    '--surface': c.surface,
    '--elevated': c.elevated,
    '--border': c.border,
    '--divider': c.divider,
    '--text': c.text,
    '--text2': c.textSecondary,
    '--text3': c.textTertiary,
    '--accent': c.accent,
    '--on-accent': c.onAccent,
    '--accent-wash': c.accentWash,
    '--gold': c.highlight,
    '--gold-wash': c.highlightWash,
    '--gold-text': c.highlightText,
    '--danger': c.danger,
    '--edge': c.text,
  };
  const body = Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  return `<style>html[data-theme][data-rd]{${body}}</style>`;
})();

/** The content height from a frame message, or null for anything else. */
export function heightFrom(data: unknown): number | null {
  if (typeof data !== 'string') return null;
  try {
    const message = JSON.parse(data) as { type?: unknown; height?: unknown };
    if (message.type !== HEIGHT_MESSAGE || typeof message.height !== 'number') return null;
    return Math.min(Math.max(message.height, 120), 6000);
  } catch {
    return null;
  }
}

/** Height before the page reports its own: about one phone screen for something to try. */
export const FRAME_START_HEIGHT = 560;
