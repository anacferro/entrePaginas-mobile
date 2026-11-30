import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { originalFiles } from '../services/originalFiles';
import { pdfViewerHtml } from '../services/pdfViewerHtml';

export default function OriginalPdf({ path, background, textColor, onPage, jump, start }) {
  const [state, setState] = useState({ uri: null, html: null, failed: false });
  const frame = useRef(null);
  const handler = useRef(onPage);
  const startRef = useRef(start);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  useEffect(() => {
    handler.current = onPage;
  }, [onPage]);

  useEffect(() => {
    let pdfUri = null;
    let htmlUri = null;
    let alive = true;
    originalFiles.uri(path).then((uri) => {
      pdfUri = uri;
      if (!uri) {
        if (alive) setState({ uri: null, html: null, failed: true });
        return;
      }
      htmlUri = URL.createObjectURL(new Blob([pdfViewerHtml({ url: uri, ...startRef.current })], { type: 'text/html' }));
      if (alive) setState({ uri, html: htmlUri, failed: false });
    }).catch(() => alive && setState({ uri: null, html: null, failed: true }));
    return () => {
      alive = false;
      if (pdfUri) URL.revokeObjectURL(pdfUri);
      if (htmlUri) URL.revokeObjectURL(htmlUri);
    };
  }, [path]);

  useEffect(() => {
    const listen = (event) => {
      if (event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'pdfpage' && handler.current) handler.current(event.data.page, event.data.total, event.data.found);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (jump?.page && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ ...jump, type: 'goto' }, '*');
  }, [jump]);

  if (state.failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: background, padding: 24 }}>
        <Text style={{ color: textColor, textAlign: 'center' }}>O arquivo original deste livro não está neste navegador.</Text>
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
  return React.createElement('iframe', {
    ref: frame,
    src: state.html,
    title: 'PDF original',
    style: { flex: 1, width: '100%', height: '100%', border: 0, backgroundColor: background },
  });
}
