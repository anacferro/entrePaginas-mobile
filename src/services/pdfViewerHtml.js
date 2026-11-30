const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

export function pdfViewerHtml({ url = null, data = null, page = null, ratio = 0 }) {
  const source = JSON.stringify({ url, data, page, ratio });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#d9d9d9}#root{position:relative;height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch}.pg{background:#fff;margin:0 0 6px;display:block;width:100%}canvas{display:block;width:100%;height:100%}#msg{font:14px system-ui;padding:24px;text-align:center;color:#444}</style>
<script src="${LIB}"></script><script src="${WORKER}"></script></head><body><div id="root"><div id="msg">Abrindo o PDF...</div></div>
<script>
(function(){
var source=${source};
var root=document.getElementById('root');
function fail(text){root.innerHTML='<div id="msg">'+text+'</div>';}
if(!window.pdfjsLib){fail('Não foi possível carregar o leitor de PDF. Verifique a conexão.');return;}
var holders=[],doc=null,last=0,skip=false;
function send(p,found){var m={type:'pdfpage',page:p,total:holders.length,found:!!found};if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify(m));}else{parent.postMessage(m,'*');}}
function current(){if(root.scrollTop+root.clientHeight>=root.scrollHeight-2)return holders.length;var top=root.scrollTop+root.clientHeight*0.35,lo=0,hi=holders.length-1;while(lo<hi){var mid=Math.ceil((lo+hi)/2);if(holders[mid].offsetTop<=top)lo=mid;else hi=mid-1;}return lo+1;}
function place(p){var before=root.scrollTop;root.scrollTop=holders[p-1].offsetTop;skip=root.scrollTop!==before;last=p;}
var texts=null;
function plain(t){return String(t).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');}
function readTexts(){if(!texts)texts=Promise.all(holders.map(function(h,i){return doc.getPage(i+1).then(function(page){return page.getTextContent();}).then(function(c){return plain(c.items.map(function(x){return x.str;}).join(''));});}));return texts;}
function nearest(j){var want=plain(j.title),others=(j.titles||[]).map(plain).filter(function(t){return t.length>3;});readTexts().then(function(all){var best=0;all.forEach(function(t,i){if(t.indexOf(want)<0)return;if(others.length>3&&others.filter(function(o){return t.indexOf(o)>=0;}).length>=3)return;if(!best||Math.abs(i+1-j.page)<Math.abs(best-j.page))best=i+1;});var p=best||j.page;if(holders[p-1]){place(p);send(p,true);}});}
window.jumpTo=function(j){if(!holders[j.page-1])return;place(j.page);if(j.title&&plain(j.title).length>3)nearest(j);};
root.addEventListener('scroll',function(){if(!holders.length)return;if(skip){skip=false;return;}var p=current();if(p!==last){last=p;send(p);}});
window.addEventListener('message',function(e){if(e.data&&e.data.type==='goto')window.jumpTo(e.data);});
function render(i){var h=holders[i];if(h.done)return;h.done=true;doc.getPage(i+1).then(function(page){if(!h.done)return;var w=root.clientWidth,vp1=page.getViewport({scale:1}),scale=(w/vp1.width)*Math.min(window.devicePixelRatio||1,2),vp=page.getViewport({scale:scale});var c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;h.style.height=(w*vp1.height/vp1.width)+'px';h.innerHTML='';h.appendChild(c);page.render({canvasContext:c.getContext('2d'),viewport:vp});});}
function release(i){var h=holders[i];h.done=false;h.innerHTML='';}
function bytes(text){var raw=atob(text),out=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
var input=source.data?{data:bytes(source.data)}:{url:source.url};
input.isEvalSupported=false;
pdfjsLib.getDocument(input).promise.then(function(pdf){doc=pdf;return pdf.getPage(1);}).then(function(first){
var vp=first.getViewport({scale:1}),shape=vp.height/vp.width;root.innerHTML='';
var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting)render(en.target.__i);else release(en.target.__i);});},{root:root,rootMargin:'900px 0px'});
for(var i=0;i<doc.numPages;i++){var d=document.createElement('div');d.className='pg';d.style.height=(root.clientWidth*shape)+'px';d.__i=i;root.appendChild(d);holders.push(d);io.observe(d);}
var start=source.page||Math.round(source.ratio*(holders.length-1))+1;
start=Math.max(1,Math.min(holders.length,start));
place(start);send(start);
}).catch(function(){fail('Não foi possível abrir o PDF.');});
})();
</script></body></html>`;
}
