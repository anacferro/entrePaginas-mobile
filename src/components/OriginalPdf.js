import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { File, Paths } from 'expo-file-system';
import { pdfViewerHtml } from '../services/pdfViewerHtml';

export default function OriginalPdf({ path, background, textColor, onPage, jump, start, marks, brush, onMark, onUnmark }) {
  const [state, setState] = useState({ html: null, failed: false });
  const web = useRef(null);
  const latest = useRef({ start, marks, brush });

  useEffect(() => {
    latest.current = { start, marks, brush };
  }, [start, marks, brush]);

  useEffect(() => {
    let alive = true;
    async function load() {
      const file = new File(Paths.document, path);
      if (!file.exists) throw new Error('missing');
      const data = await file.base64();
      const now = latest.current;
      if (alive) setState({ html: pdfViewerHtml({ data, ...now.start, marks: now.marks, brush: now.brush }), failed: false });
    }
    load().catch(() => alive && setState({ html: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [path]);

  const run = useCallback((name, value) => {
    web.current?.injectJavaScript(`window.${name}&&window.${name}(${JSON.stringify(value)});true;`);
  }, []);

  useEffect(() => {
    if (jump?.page) run('jumpTo', jump);
  }, [jump, run]);

  useEffect(() => {
    run('setBrush', brush);
  }, [brush, run]);

  useEffect(() => {
    run('setMarks', marks);
  }, [marks, run]);

  if (state.failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: background, padding: 24 }}>
        <Text style={{ color: textColor, textAlign: 'center' }}>O arquivo original deste livro não está neste aparelho.</Text>
      </View>
    );
  }
  if (!state.html) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: background }}>
        <ActivityIndicator />
      </View>
    );
  }
  return (
    <WebView
      ref={web}
      source={{ html: state.html, baseUrl: 'https://localhost/' }}
      originWhitelist={['*']}
      scrollEnabled={!brush}
      onMessage={(event) => {
        const message = JSON.parse(event.nativeEvent.data);
        if (message.type === 'mark') onMark?.(message.mark);
        if (message.type === 'unmark') onUnmark?.(message.id);
        if (message.type === 'pdfpage') {
          run('setBrush', latest.current.brush);
          run('setMarks', latest.current.marks);
          onPage?.(message.page, message.total, message.found, message.text);
        }
      }}
      style={{ flex: 1, backgroundColor: background }}
    />
  );
}
