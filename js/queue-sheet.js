export function createQueueSheet({dialog,player,art,artist,esc,icon,fmt,onChange}){
 const list=dialog.querySelector('.queue-list');let signature='',drag=null,suppress=false;
 function render(force=false){
  if(!dialog.open||drag)return;
  const current=player.track,upcoming=player.upcomingTracks(),rows=current?[current,...upcoming]:[];
  const key=JSON.stringify([rows.map(t=>[t.id,t.title,artist(t),t.cover]),player.audio.paused,player.shuffle,player.repeat]);
  if(!force&&signature===key)return;signature=key;
  const top=list.scrollTop;
  list.innerHTML=rows.length?rows.map((t,i)=>'<div class="queue-row '+(i===0?'queue-current':'')+'" data-queue-row="'+esc(t.id)+'"><button class="queue-track" data-queue-play="'+esc(t.id)+'" aria-label="Reproducir '+esc(t.title)+'"><span class="queue-art">'+art(t)+'</span>'+(i===0?'<span class="queue-wave '+(!player.audio.paused?'moving':'')+'"><i></i><i></i><i></i><i></i><i></i></span>':'')+'<span class="queue-copy"><strong>'+esc(t.title)+'</strong><small>'+esc(artist(t))+'</small></span><span class="queue-duration">'+fmt(t.duration)+'</span></button>'+(i===0?'<span class="queue-fixed" aria-hidden="true"></span>':'<button class="queue-drag" data-queue-drag="'+esc(t.id)+'" aria-label="Reordenar '+esc(t.title)+'; usa flechas arriba y abajo" title="Arrastra para reordenar">'+icon('grip')+'</button>')+'</div>').join(''):'<p class="queue-empty">La cola está vacía.</p>';
  list.scrollTop=top;
 }
 function close(){if(dialog.open)dialog.close()}
 function open(){signature='';if(!dialog.open)dialog.showModal();render(true);list.scrollTop=0}
 list.addEventListener('click',e=>{
  if(suppress){e.preventDefault();return}
  const btn=e.target.closest('[data-queue-play]');if(!btn)return;
  const t=player.queue.find(x=>x.id===btn.dataset.queuePlay);if(t&&t.id!==player.track?.id)player.load(t);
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
  e.preventDefault();const id=handle.dataset.queueDrag,up=player.upcomingTracks(),i=up.findIndex(t=>t.id===id),target=up[i+(e.key==='ArrowUp'?-1:1)];
  if(target&&player.moveUpcoming(id,target.id)){render(true);[...list.querySelectorAll('[data-queue-drag]')].find(b=>b.dataset.queueDrag===id)?.focus();onChange?.()}
 });
 dialog.addEventListener('close',()=>{drag=null;suppress=false;signature=''});
 return {open,close,render};
}
