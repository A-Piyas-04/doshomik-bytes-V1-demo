import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/theme';
import { FRAME_START_HEIGHT, heightFrom, preparePage } from './htmlPage';

/**
 * Web: the lesson page in an iframe sandboxed to scripts only (no same origin, no navigation, no
 * pop-ups), as tall as the page reports.
 */
export function HtmlLesson({ html, title }: { html: string; title: string }) {
  const { scheme, colors } = useTheme();
  const page = useMemo(() => preparePage(html, scheme), [html, scheme]);
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const reported = heightFrom(event.data);
      if (reported) setHeight(reported);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <View style={{ height: height ?? FRAME_START_HEIGHT, backgroundColor: colors.bg }}>
      <iframe
        ref={frame}
        title={title}
        srcDoc={page}
        sandbox="allow-scripts"
        style={{ border: 0, width: '100%', height: '100%', display: 'block', backgroundColor: colors.bg }}
      />
    </View>
  );
}
