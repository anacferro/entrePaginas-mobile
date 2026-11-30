import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { originalFiles } from '../services/originalFiles';
import { pdfViewerHtml } from '../services/pdfViewerHtml';

export default function OriginalPdf({ path, background, textColor, onPage, jump, start, marks, brush, onMark, onUnmark }) {
  const [state, setState] = useState({ uri: null, html: null, failed: false });
  const frame = useRef(null);
  const latest = useRef({ onPage, onMark, onUnmark, start, marks, brush });

  useEffect(() => {
    latest.current = { onPage, onMark, onUnmark, start, marks, brush };
  }, [onPage, onMark, onUnmark, start, marks, brush]);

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
      htmlUri = URL.createObjectURL(new Blob([pdfViewerHtml({ url: uri, ...latest.current.start, marks: latest.current.marks, brush: latest.current.brush })], { type: 'text/html' }));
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
      const message = event.data;
      const now = latest.current;
      if (message?.type === 'mark') now.onMark?.(message.mark);
      if (message?.type === 'unmark') now.onUnmark?.(message.id);
      if (message?.type === 'pdfpage') {
        event.source.postMessage({ type: 'brush', color: now.brush }, '*');
        event.source.postMessage({ type: 'marks', marks: now.marks }, '*');
        now.onPage?.(message.page, message.total, message.found, message.text);
      }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (jump?.page && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ ...jump, type: 'goto' }, '*');
  }, [jump]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: 'brush', color: brush }, '*');
  }, [brush]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: 'marks', marks }, '*');
  }, [marks]);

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
