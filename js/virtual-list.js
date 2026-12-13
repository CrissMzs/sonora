import {patchMarkup} from './dom-patch.js';
// Fixed-height windowing. Keep the full collection as metadata, not DOM nodes.
export function visibleWindow(count,offset,height,rowHeight=64,overscan=12){
 const n=Math.max(0,count),first=Math.max(0,Math.floor(Math.max(0,offset)/rowHeight)),last=Math.ceil((Math.max(0,offset)+Math.max(0,height))/rowHeight);
 const start=Math.min(n,Math.max(0,Math.floor((first-overscan)/8)*8));
 const end=Math.max(start,Math.min(n,Math.ceil((last+overscan)/8)*8));
 return {start,end,top:start*rowHeight,bottom:(n-end)*rowHeight};
}
export function mountVirtualList({host,scroller,tracks,row,onPaint,rowHeight=64}){
 let frame=0,range='',disposed=false;
 host.classList.add('virtual-track-list');host.style.setProperty('--virtual-row-height',rowHeight+'px');
 if(host.children.length!==3||!host.children[1].classList.contains('virtual-rows'))host.innerHTML='<div class="virtual-spacer" aria-hidden="true"></div><div class="virtual-rows"></div><div class="virtual-spacer" aria-hidden="true"></div>';
 const [top,body,bottom]=host.children;
 function paint(force=false){
  if(disposed||!host.isConnected)return;
  const box=host.getBoundingClientRect(),viewport=scroller.getBoundingClientRect();
  const offset=viewport.top-box.top;
  const w=visibleWindow(tracks.length,offset,scroller.clientHeight,rowHeight);
  const key=w.start+':'+w.end;if(!force&&key===range)return;range=key;
  const topHeight=w.top+'px',bottomHeight=w.bottom+'px';if(top.style.height!==topHeight)top.style.height=topHeight;if(bottom.style.height!==bottomHeight)bottom.style.height=bottomHeight;
  patchMarkup(body,tracks.slice(w.start,w.end).map((t,i)=>row(t,w.start+i)).join(''));
  onPaint?.();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})}
 scroller.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;observer?.observe(scroller);
 paint(true);
 return {setTracks(next){tracks=next;paint(true)},refresh:()=>paint(true),sync:()=>paint(),dispose(){disposed=true;cancelAnimationFrame(frame);observer?.disconnect();scroller.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule)}};
}
