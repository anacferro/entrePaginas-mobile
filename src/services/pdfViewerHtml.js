const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

export function pdfViewerHtml({ url = null, data = null, page = null, ratio = 0, anchor = '', marks = [], brush = null }) {
  const source = JSON.stringify({ url, data, page, ratio, anchor, marks, brush }).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#d9d9d9}#root{position:relative;height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch}#root.brush{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.pg{position:relative;background:#fff;margin:0 0 6px;display:block;width:100%}canvas{display:block;width:100%;height:100%}.hl{position:absolute;pointer-events:none;mix-blend-mode:multiply;border-radius:2px}#msg{font:14px system-ui;padding:24px;text-align:center;color:#444}</style>
<script src="${LIB}"></script><script src="${WORKER}"></script></head><body><div id="root"><div id="msg">Abrindo o PDF...</div></div>
<script>
(function(){
var source=${source};
var root=document.getElementById('root');
function fail(text){root.innerHTML='<div id="msg">'+text+'</div>';}
if(!window.pdfjsLib){fail('Não foi possível carregar o leitor de PDF. Verifique a conexão.');return;}
var holders=[],doc=null,last=0,skip=false,texts=null,marks=source.marks||[],brush=null,drag=null,lineCache={};
function post(m){if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify(m));}else{parent.postMessage(m,'*');}}
function pageText(p){return doc.getPage(p).then(function(page){return page.getTextContent();}).then(function(c){return c.items.map(function(x){return x.str+(x.hasEOL?' ':'');}).join('');});}
function send(p,found){var done=function(text){if(p===last)post({type:'pdfpage',page:p,total:holders.length,found:!!found,text:text});};pageText(p).then(done,function(){done('');});}
function findStart(estimate){var a=plain(source.anchor||''),probes=[a.slice(0,40),a.slice(60,100),a.slice(120,160)].filter(function(s){return s.length>=30;});if(source.page||!probes.length)return Promise.resolve(estimate);var order=[estimate];for(var d=1;d<=15;d++){order.push(estimate+d,estimate-d);}order=order.filter(function(p){return p>=1&&p<=holders.length;});function step(k){if(k>=order.length)return estimate;return pageText(order[k]).then(function(t){var text=plain(t);return probes.some(function(s){return text.indexOf(s)>=0;})?order[k]:step(k+1);});}return Promise.resolve(step(0)).catch(function(){return estimate;});}
function current(){if(root.scrollTop+root.clientHeight>=root.scrollHeight-2)return holders.length;var top=root.scrollTop+root.clientHeight*0.35,lo=0,hi=holders.length-1;while(lo<hi){var mid=Math.ceil((lo+hi)/2);if(holders[mid].offsetTop<=top)lo=mid;else hi=mid-1;}return lo+1;}
function place(p){var before=root.scrollTop;root.scrollTop=holders[p-1].offsetTop;skip=root.scrollTop!==before;last=p;}
function plain(t){return String(t).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');}
function readTexts(){if(!texts)texts=Promise.all(holders.map(function(h,i){return doc.getPage(i+1).then(function(page){return page.getTextContent();}).then(function(c){return plain(c.items.map(function(x){return x.str;}).join(''));});}));return texts;}
function nearest(j){var want=plain(j.title),others=(j.titles||[]).map(plain).filter(function(t){return t.length>3;});readTexts().then(function(all){var best=0;all.forEach(function(t,i){if(t.indexOf(want)<0)return;if(others.length>3&&others.filter(function(o){return t.indexOf(o)>=0;}).length>=3)return;if(!best||Math.abs(i+1-j.page)<Math.abs(best-j.page))best=i+1;});var p=best||j.page;if(holders[p-1]){place(p);send(p,true);}});}
window.jumpTo=function(j){if(!holders[j.page-1])return;place(j.page);if(j.title&&plain(j.title).length>3)nearest(j);else send(j.page);};
function box(h,r,color){var d=document.createElement('div');d.className='hl';d.style.left=(r.x*100)+'%';d.style.top=(r.y*100)+'%';d.style.width=(r.w*100)+'%';d.style.height=(r.h*100)+'%';d.style.background=color;h.appendChild(d);}
function paint(i,preview){var h=holders[i];if(!h)return;Array.prototype.slice.call(h.querySelectorAll('.hl')).forEach(function(n){h.removeChild(n);});marks.forEach(function(m){if(m.page===i+1)m.rects.forEach(function(r){box(h,r,m.color);});});if(preview)preview.forEach(function(r){box(h,r,brush);});}
window.setMarks=function(list){marks=list||[];holders.forEach(function(h,i){paint(i);});};
window.setBrush=function(color){brush=color||null;drag=null;root.className=brush?'brush':'';};
function linesOf(i){if(!lineCache[i])lineCache[i]=doc.getPage(i+1).then(function(page){var vp=page.getViewport({scale:1});return page.getTextContent().then(function(c){var items=c.items.filter(function(t){return t.str&&t.str.trim();}).map(function(t){var tx=pdfjsLib.Util.transform(vp.transform,t.transform),size=Math.sqrt(tx[2]*tx[2]+tx[3]*tx[3]);return{s:t.str,x0:tx[4]/vp.width,x1:(tx[4]+t.width)/vp.width,y0:(tx[5]-size*0.9)/vp.height,y1:(tx[5]+size*0.25)/vp.height};});items.sort(function(a,b){return(a.y0+a.y1)-(b.y0+b.y1)||a.x0-b.x0;});var lines=[];items.forEach(function(t){var line=lines[lines.length-1];if(line&&Math.abs((t.y0+t.y1)/2-(line.y0+line.y1)/2)<(line.y1-line.y0)*0.5){line.x0=Math.min(line.x0,t.x0);line.x1=Math.max(line.x1,t.x1);line.y0=Math.min(line.y0,t.y0);line.y1=Math.max(line.y1,t.y1);line.items.push(t);}else{lines.push({x0:t.x0,x1:t.x1,y0:t.y0,y1:t.y1,items:[t]});}});return lines;});});return lineCache[i];}
function gap(line,p){return p.y<line.y0?line.y0-p.y:p.y>line.y1?p.y-line.y1:0;}
function lineAt(lines,p){var best=-1,score=9;lines.forEach(function(l,i){var s=gap(l,p)+0.001*(p.x<l.x0?l.x0-p.x:p.x>l.x1?p.x-l.x1:0);if(s<score){score=s;best=i;}});return best;}
function span(l,from,to){var x0=Math.max(l.x0,from),x1=Math.min(l.x1,to);return{x:x0,y:l.y0,w:x1-x0,h:l.y1-l.y0};}
function select(lines,a,b){var i=lineAt(lines,a),j=lineAt(lines,b);if(i<0||(gap(lines[i],a)>0.03&&gap(lines[j],b)>0.03)){var free={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.max(Math.abs(a.y-b.y),0.02)};return free.w>0.01?[free]:[];}if(i>j){var n=i;i=j;j=n;var q=a;a=b;b=q;}var out=[];if(i===j){out.push(span(lines[i],Math.min(a.x,b.x),Math.max(a.x,b.x)));}else{out.push(span(lines[i],a.x,1));for(var k=i+1;k<j;k++)out.push(span(lines[k],0,1));out.push(span(lines[j],0,b.x));}return out.filter(function(r){return r.w>0.005;});}
function quote(lines,rects){var parts=[];rects.forEach(function(r){lines.forEach(function(l){var middle=(l.y0+l.y1)/2;if(middle<r.y||middle>r.y+r.h)return;l.items.forEach(function(t){var width=t.x1-t.x0,from=Math.max(t.x0,r.x),to=Math.min(t.x1,r.x+r.w);if(width<=0||to<=from)return;parts.push(t.s.slice(Math.floor(t.s.length*(from-t.x0)/width),Math.ceil(t.s.length*(to-t.x0)/width)));});});});return parts.join(' ').split(' ').filter(Boolean).join(' ').slice(0,300);}
function pointIn(h,e){var r=h.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};}
root.addEventListener('pointerdown',function(e){if(!brush||drag)return;var h=e.target.closest?e.target.closest('.pg'):null;if(!h)return;e.preventDefault();var p=pointIn(h,e),d={h:h,i:h.__i,from:p,to:p,px:e.clientX,py:e.clientY,moved:false,lines:null};drag=d;try{root.setPointerCapture(e.pointerId);}catch(x){}linesOf(d.i).then(function(l){d.lines=l;if(drag===d&&d.moved)paint(d.i,select(l,d.from,d.to));});});
root.addEventListener('pointermove',function(e){if(!drag)return;drag.to=pointIn(drag.h,e);if(Math.abs(e.clientX-drag.px)>8||Math.abs(e.clientY-drag.py)>8)drag.moved=true;if(drag.moved&&drag.lines)paint(drag.i,select(drag.lines,drag.from,drag.to));});
root.addEventListener('pointercancel',function(){if(drag)paint(drag.i);drag=null;});
root.addEventListener('pointerup',function(e){var d=drag;drag=null;if(!d)return;d.to=pointIn(d.h,e);if(!d.moved){var hit=marks.filter(function(m){return m.page===d.i+1&&m.rects.some(function(r){return d.from.x>=r.x&&d.from.x<=r.x+r.w&&d.from.y>=r.y&&d.from.y<=r.y+r.h;});}).pop();if(hit){marks=marks.filter(function(m){return m!==hit;});paint(d.i);post({type:'unmark',id:hit.id});}return;}var color=brush;linesOf(d.i).then(function(lines){var rects=select(lines,d.from,d.to);if(!rects.length){paint(d.i);return;}var mark={id:'pdf-'+Date.now()+'-'+Math.floor(Math.random()*10000),page:d.i+1,color:color,rects:rects,text:quote(lines,rects)};marks=marks.concat([mark]);paint(d.i);post({type:'mark',mark:mark});});});
root.addEventListener('touchmove',function(e){if(brush)e.preventDefault();},{passive:false});
root.addEventListener('scroll',function(){if(!holders.length)return;if(skip){skip=false;return;}var p=current();if(p!==last){last=p;send(p);}});
window.addEventListener('message',function(e){var m=e.data;if(!m)return;if(m.type==='goto')window.jumpTo(m);if(m.type==='brush')window.setBrush(m.color);if(m.type==='marks')window.setMarks(m.marks);});
function render(i){var h=holders[i];if(h.done)return;h.done=true;doc.getPage(i+1).then(function(page){if(!h.done)return;var w=root.clientWidth,vp1=page.getViewport({scale:1}),scale=(w/vp1.width)*Math.min(window.devicePixelRatio||1,2),vp=page.getViewport({scale:scale});var c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;h.style.height=(w*vp1.height/vp1.width)+'px';h.innerHTML='';h.appendChild(c);paint(i);page.render({canvasContext:c.getContext('2d'),viewport:vp});});}
function release(i){var h=holders[i];h.done=false;h.innerHTML='';paint(i);}
function bytes(text){var raw=atob(text),out=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
var input=source.data?{data:bytes(source.data)}:{url:source.url};
input.isEvalSupported=false;
window.setBrush(source.brush);
pdfjsLib.getDocument(input).promise.then(function(pdf){doc=pdf;return pdf.getPage(1);}).then(function(first){
var vp=first.getViewport({scale:1}),shape=vp.height/vp.width;root.innerHTML='';
var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting)render(en.target.__i);else release(en.target.__i);});},{root:root,rootMargin:'900px 0px'});
for(var i=0;i<doc.numPages;i++){var d=document.createElement('div');d.className='pg';d.style.height=(root.clientWidth*shape)+'px';d.__i=i;root.appendChild(d);holders.push(d);io.observe(d);paint(i);}
var start=source.page||Math.round(source.ratio*(holders.length-1))+1;
start=Math.max(1,Math.min(holders.length,start));
place(start);findStart(start).then(function(p){place(p);send(p);});
}).catch(function(){fail('Não foi possível abrir o PDF.');});
})();
</script></body></html>`;
}
