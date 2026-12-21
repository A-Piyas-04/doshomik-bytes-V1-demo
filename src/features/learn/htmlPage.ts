import type { SchemeName } from '@/theme/tokens';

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
  const themed = /<html[\s>]/i.test(html) ? html.replace(/<html/i, `<html data-theme="${scheme}"`) : `<html data-theme="${scheme}">${html}</html>`;
  const reporter =
    '<script>(function(){var last=0;function send(){var h=Math.ceil(document.documentElement.getBoundingClientRect().height);' +
    `if(!h||h===last)return;last=h;var m=JSON.stringify({type:'${HEIGHT_MESSAGE}',height:h});` +
    'if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else if(window.parent!==window)window.parent.postMessage(m,"*");}' +
    'if(window.ResizeObserver)new ResizeObserver(send).observe(document.documentElement);window.addEventListener("load",send);send();})();</script>';
  return /<\/body>/i.test(themed) ? themed.replace(/<\/body>/i, `${reporter}</body>`) : themed + reporter;
}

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
