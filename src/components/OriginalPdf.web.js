import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { originalFiles } from '../services/originalFiles';

const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

function viewerHtml(pdfUrl, background) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#d9d9d9}#root{height:100%;overflow-y:auto}.pg{background:#fff;margin:0 0 6px;display:block;width:100%}canvas{display:block;width:100%;height:100%}#msg{font:14px system-ui;padding:24px;text-align:center;color:#444}</style>
<script src="${LIB}"></script></head><body><div id="root"><div id="msg">Abrindo o PDF...</div></div>
<script>
(function(){
var root=document.getElementById('root');
if(!window.pdfjsLib){root.innerHTML='<div id="msg">Não foi possível carregar o leitor de PDF. Verifique a conexão.</div>';return;}
pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob(['importScripts("${WORKER}")'],{type:'text/javascript'}));
var holders=[],doc=null,last=0;
function send(p){parent.postMessage({type:'pdfpage',page:p,total:holders.length},'*');}
function current(){var top=root.scrollTop+root.clientHeight*0.35,lo=0,hi=holders.length-1;while(lo<hi){var mid=Math.ceil((lo+hi)/2);if(holders[mid].offsetTop<=top)lo=mid;else hi=mid-1;}return lo+1;}
root.addEventListener('scroll',function(){var p=current();if(p!==last){last=p;send(p);}});
window.addEventListener('message',function(e){if(e.data&&e.data.type==='goto'&&holders[e.data.page-1]){root.scrollTop=holders[e.data.page-1].offsetTop;}});
function render(i){var h=holders[i];if(h.done)return;h.done=true;doc.getPage(i+1).then(function(page){var w=root.clientWidth,vp1=page.getViewport({scale:1}),scale=(w/vp1.width)*(window.devicePixelRatio||1),vp=page.getViewport({scale:scale});var c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;h.style.height=(w*vp1.height/vp1.width)+'px';h.innerHTML='';h.appendChild(c);page.render({canvasContext:c.getContext('2d'),viewport:vp});});}
pdfjsLib.getDocument('${pdfUrl}').promise.then(function(pdf){doc=pdf;return pdf.getPage(1);}).then(function(first){
var vp=first.getViewport({scale:1}),ratio=vp.height/vp.width;root.innerHTML='';
var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting)render(en.target.__i);});},{root:root,rootMargin:'900px 0px'});
for(var i=0;i<doc.numPages;i++){var d=document.createElement('div');d.className='pg';d.style.height=(root.clientWidth*ratio)+'px';d.__i=i;root.appendChild(d);holders.push(d);io.observe(d);}
last=1;send(1);
}).catch(function(){root.innerHTML='<div id="msg">Não foi possível abrir o PDF.</div>';});
})();
</script></body></html>`;
}

export default function OriginalPdf({ path, background, textColor, onPage, jump }) {
  const [state, setState] = useState({ uri: null, html: null, failed: false });
  const frame = useRef(null);
  const handler = useRef(onPage);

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
      htmlUri = URL.createObjectURL(new Blob([viewerHtml(uri, background)], { type: 'text/html' }));
      if (alive) setState({ uri, html: htmlUri, failed: false });
    }).catch(() => alive && setState({ uri: null, html: null, failed: true }));
    return () => {
      alive = false;
      if (pdfUri) URL.revokeObjectURL(pdfUri);
      if (htmlUri) URL.revokeObjectURL(htmlUri);
    };
  }, [path, background]);

  useEffect(() => {
    const listen = (event) => {
      if (event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'pdfpage' && handler.current) handler.current(event.data.page, event.data.total);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (jump?.page && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ type: 'goto', page: jump.page }, '*');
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
