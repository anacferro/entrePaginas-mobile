import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { Paths } from 'expo-file-system';
import { originalFiles } from '../services/originalFiles';

export default function OriginalPdf({ path, background, textColor, onPage, total }) {
  const [state, setState] = useState({ uri: null, failed: false });

  useEffect(() => {
    let alive = true;
    originalFiles.uri(path).then((uri) => {
      if (alive) setState({ uri, failed: !uri });
    }).catch(() => alive && setState({ uri: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [path]);

  if (state.failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: background, padding: 24 }}>
        <Text style={{ color: textColor, textAlign: 'center' }}>O arquivo original deste livro não está neste aparelho.</Text>
      </View>
    );
  }
  if (!state.uri) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: background }}>
        <ActivityIndicator />
      </View>
    );
  }
  return (
    <WebView
      source={{ uri: state.uri }}
      originWhitelist={['*']}
      scrollEventThrottle={200}
      onScroll={(event) => {
        if (!onPage || !total || total < 2) return;
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        const max = contentSize.height - layoutMeasurement.height;
        if (max <= 0) return;
        const ratio = Math.max(0, Math.min(1, contentOffset.y / max));
        onPage(Math.round(ratio * (total - 1)) + 1, total);
      }}
      allowFileAccess
      allowingReadAccessToURL={Paths.document.uri}
      style={{ flex: 1, backgroundColor: background }}
    />
  );
}
