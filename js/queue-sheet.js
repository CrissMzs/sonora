import {patchMarkup} from './dom-patch.js';
export function createQueueSheet({dialog,player,art,artist,esc,icon,fmt,onChange}){
 const list=dialog.querySelector('.queue-list'),top=dialog.querySelector('.queue-top');let signature=null,drag=null,suppress=false,sheetDrag=null,closing=false,closeTimer=0,page=0;const PAGE=80;
 function render(force=false){
  if(!dialog.open||drag)return;
  const plan=player.shuffle?player.plan():null,key=[player.queue,player.queue.length,player.currentEntryId,player.index,plan,player.audio.paused,player.shuffle,player.repeat,page];
  if(!force&&signature&&key.every((v,i)=>v===signature[i]))return;
  const current=player.queue[player.index]||player.track,upcoming=player.upcomingTracks(),pages=Math.max(1,Math.ceil(upcoming.length/PAGE));
  page=Math.min(page,pages-1);key[key.length-1]=page;signature=key;
  const rows=current?[current,...upcoming.slice(page*PAGE,(page+1)*PAGE)]:[];
  const pager=pages>1?'<div class="queue-pager"><button type="button" data-queue-page="-1" '+(page===0?'disabled':'')+'>‹ Anterior</button><span>'+(page*PAGE+1)+'–'+Math.min(upcoming.length,(page+1)*PAGE)+' de '+upcoming.length+'</span><button type="button" data-queue-page="1" '+(page===pages-1?'disabled':'')+'>Siguiente ›</button></div>':'';
  const top=list.scrollTop;
  patchMarkup(list,rows.length?pager+rows.map((t,i)=>((t.autoFlow&&(i===0||!rows[i-1]?.autoFlow))?'<div class="queue-flow-heading"><strong>∞ Nøise Flow</strong><small>Basado en lo que estás escuchando</small></div>':'')+'<div class="queue-row '+(i===0?'queue-current':'')+'" data-queue-row="'+esc(t.queueId)+'"><button class="queue-track" data-queue-play="'+esc(t.queueId)+'" aria-label="Reproducir '+esc(t.title)+'"><span class="queue-art">'+art(t)+'</span>'+(i===0?'<span class="queue-wave '+(!player.audio.paused?'moving':'')+'"><i></i><i></i><i></i><i></i><i></i></span>':'')+'<span class="queue-copy"><strong>'+esc(t.title)+'</strong><small>'+esc(artist(t))+'</small></span><span class="queue-duration">'+fmt(t.duration)+'</span></button>'+(i===0?'<span class="queue-fixed" aria-hidden="true"></span>':'<button class="queue-drag" data-queue-drag="'+esc(t.queueId)+'" aria-label="Reordenar '+esc(t.title)+'; usa flechas arriba y abajo" title="Arrastra para reordenar">'+icon('grip')+'</button>')+'</div>').join('')+pager:'<p class="queue-empty">La cola está vacía.</p>');
  list.scrollTop=top;
 }
 function setY(y){dialog.style.setProperty('--queue-y',Math.max(0,y)+'px')}
 function resetSheet(){
  clearTimeout(closeTimer);closeTimer=0;sheetDrag=null;closing=false;
  dialog.classList.remove('queue-dragging','queue-settling','queue-closing');dialog.style.removeProperty('--queue-y');
 }
 function close(){
  if(!dialog.open||closing)return;
  closing=true;sheetDrag=null;dialog.classList.remove('queue-dragging','queue-settling');dialog.classList.add('queue-closing');
  setY(dialog.getBoundingClientRect().height+40);
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){dialog.close();resetSheet();return}
  closeTimer=setTimeout(()=>{if(dialog.open)dialog.close();resetSheet()},270);
 }
 function open(){if(closing)return;signature=null;page=0;if(!dialog.open){resetSheet();dialog.showModal()}render(true);list.scrollTop=0}
 // Only the top grab area (handle/title), never track rows or control buttons,
 // can initiate a sheet dismissal. The list keeps its own native scroll/drag.
 top.addEventListener('pointerdown',e=>{
  if(closing||sheetDrag||drag||e.button!==0||e.isPrimary===false||e.target.closest('button,a,input'))return;
  const now=performance.now();
  sheetDrag={pointer:e.pointerId,x:e.clientX,y:e.clientY,dy:0,lastY:e.clientY,lastTime:now,velocity:0,moved:false};
  dialog.classList.remove('queue-settling');dialog.classList.add('queue-dragging');setY(0);
  top.setPointerCapture(e.pointerId);e.preventDefault();
 });
 top.addEventListener('pointermove',e=>{
  const d=sheetDrag;if(!d||d.pointer!==e.pointerId)return;
  const dy=e.clientY-d.y,dx=e.clientX-d.x,now=performance.now();
  if(!d.moved&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){finishSheet(e,false);return}
  if(Math.abs(dy)>4)d.moved=true;
  const elapsed=now-d.lastTime;if(elapsed>0){d.velocity=(e.clientY-d.lastY)/elapsed;d.lastTime=now;d.lastY=e.clientY}
  d.dy=Math.max(0,dy);setY(d.dy);e.preventDefault();
 });
 function finishSheet(e,apply){
  const d=sheetDrag;if(!d||d.pointer!==e.pointerId)return;
  sheetDrag=null;
  const threshold=Math.min(155,Math.max(85,dialog.offsetHeight*.19));
  const fast=performance.now()-d.lastTime<120&&d.velocity>.65&&d.dy>45;
  if(apply&&d.moved&&(d.dy>=threshold||fast)){close();return}
  dialog.classList.remove('queue-dragging');dialog.classList.add('queue-settling');setY(0);
 }
 top.addEventListener('pointerup',e=>finishSheet(e,true));
 top.addEventListener('pointercancel',e=>finishSheet(e,false));
 top.addEventListener('lostpointercapture',e=>finishSheet(e,false));
 list.addEventListener('click',e=>{
  if(suppress){e.preventDefault();return}
  const pager=e.target.closest('[data-queue-page]');if(pager){page=Math.max(0,page+Number(pager.dataset.queuePage));render(true);list.scrollTop=0;return}
  const btn=e.target.closest('[data-queue-play]');if(!btn)return;
  const t=player.queue.find(x=>x.queueId===btn.dataset.queuePlay);if(t&&t.queueId!==player.currentEntryId)player.load(t);
  else if(t)player.toggle();
 });
 dialog.querySelector('[data-queue-close]').addEventListener('click',close);
 list.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('[data-queue-drag]');if(!handle||e.button!==0)return;
  e.preventDefault();drag={id:handle.dataset.queueDrag,target:null,pointer:e.pointerId,handle};handle.setPointerCapture(e.pointerId);handle.closest('.queue-row').classList.add('dragging');suppress=true;
 });
 list.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;e.preventDefault();
  const rect=list.getBoundingClientRect();if(e.clientY<rect.top+38)list.scrollTop-=12;else if(e.clientY>rect.bottom-38)list.scrollTop+=12;
  const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-queue-row]');
  for(const el of list.querySelectorAll('.queue-drop'))el.classList.remove('queue-drop');
  drag.target=row&&!row.classList.contains('queue-current')&&row.dataset.queueRow!==drag.id?row.dataset.queueRow:null;
  if(drag.target)row.classList.add('queue-drop');
 });
 function finish(e,apply){
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag;drag=null;if(apply&&d.target)player.moveUpcoming(d.id,d.target);
  render(true);onChange?.();setTimeout(()=>{suppress=false},120);
 }
 list.addEventListener('pointerup',e=>finish(e,true));list.addEventListener('pointercancel',e=>finish(e,false));list.addEventListener('lostpointercapture',e=>finish(e,false));
 list.addEventListener('keydown',e=>{
  const handle=e.target.closest('[data-queue-drag]');if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();const id=handle.dataset.queueDrag,up=player.upcomingTracks(),i=up.findIndex(t=>t.queueId===id),target=up[i+(e.key==='ArrowUp'?-1:1)];
  if(target&&player.moveUpcoming(id,target.queueId)){const moved=player.upcomingTracks().findIndex(t=>t.queueId===id);page=Math.max(0,Math.floor(moved/PAGE));render(true);[...list.querySelectorAll('[data-queue-drag]')].find(b=>b.dataset.queueDrag===id)?.focus();onChange?.()}
 });
 dialog.addEventListener('close',()=>{if(dialog.open)return;resetSheet();drag=null;suppress=false;signature=null});
 return {open,close,render};
}
