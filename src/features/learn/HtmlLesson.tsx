import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { openExternal } from '@/lib/share';
import { useTheme } from '@/theme/theme';
import { FRAME_START_HEIGHT, heightFrom, preparePage } from './htmlPage';

/**
 * An interactive or diagram lesson: its HTML page in a WebView as wide as the screen and as tall
 * as the page, so the lesson scrolls as one. The page carries no links; any navigation it tries
 * opens in the browser instead of replacing the lesson.
 */
export function HtmlLesson({ html, title }: { html: string; title: string }) {
  const { scheme, colors } = useTheme();
  const page = useMemo(() => preparePage(html, scheme), [html, scheme]);
  const [height, setHeight] = useState<number | null>(null);

  return (
    <View style={{ height: height ?? FRAME_START_HEIGHT, backgroundColor: colors.bg }} accessibilityLabel={title}>
      <WebView
        source={{ html: page }}
        style={[styles.web, { backgroundColor: colors.bg }]}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(request) => {
          if (/^https?:/i.test(request.url)) {
            void openExternal(request.url);
            return false;
          }
          return true;
        }}
        onMessage={(event) => {
          const reported = heightFrom(event.nativeEvent.data);
          if (reported) setHeight(reported);
        }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        domStorageEnabled={false}
        javaScriptCanOpenWindowsAutomatically={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1 },
});
