import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { File, Paths } from 'expo-file-system';
import { pdfViewerHtml } from '../services/pdfViewerHtml';

export default function OriginalPdf({ path, background, textColor, onPage, jump, start }) {
  const [state, setState] = useState({ html: null, failed: false });
  const web = useRef(null);
  const startRef = useRef(start);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  useEffect(() => {
    let alive = true;
    async function load() {
      const file = new File(Paths.document, path);
      if (!file.exists) throw new Error('missing');
      const data = await file.base64();
      if (alive) setState({ html: pdfViewerHtml({ data, ...startRef.current }), failed: false });
    }
    load().catch(() => alive && setState({ html: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [path]);

  useEffect(() => {
    if (jump?.page) web.current?.injectJavaScript(`window.jumpTo&&window.jumpTo(${JSON.stringify(jump)});true;`);
  }, [jump]);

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
      onMessage={(event) => {
        const message = JSON.parse(event.nativeEvent.data);
        if (message.type === 'pdfpage') onPage?.(message.page, message.total, message.found);
      }}
      style={{ flex: 1, backgroundColor: background }}
    />
  );
}
