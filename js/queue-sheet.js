import {patchMarkup} from './dom-patch.js';
export function createQueueSheet({dialog,player,art,artist,esc,icon,fmt,onChange,songTitleMarkup=t=>esc(t.title),canEdit=()=>true}){
 const list=dialog.querySelector('.queue-list'),top=dialog.querySelector('.queue-top');let signature=null,drag=null,suppress=false,sheetDrag=null,closing=false,closeTimer=0,page=0,gestureFrame=0,swipe=null,settling=false,suppressTimer=0,paintTimer=0,paintGeneration=0,lastPager='',lastEdit=null;const PAGE=24,INITIAL_ROWS=8,ROWS_PER_FRAME=4;
 function render(force=false){
  if(!dialog.open||closing||drag||swipe||settling)return;
  const shared=!canEdit()?player.noiseRemoteQueue:null,plan=player.shuffle&&!shared?player.plan():null,key=[shared,player.queue,player.queue.length,player.currentEntryId,player.index,plan,player.shuffle,player.repeat,canEdit(),page];
  const wave=list.querySelector('.queue-current-shell .queue-wave');if(wave)wave.classList.toggle('moving',player.bufferTail?.pcmOwner?player.playing:!player.audio.paused);
  if(!force&&signature&&key.every((v,i)=>v===signature[i]))return;
  const current=shared?shared.rows.current:player.queue[player.index]||player.track,upcoming=shared?shared.rows.upcoming:player.upcomingTracks(),pages=Math.max(1,Math.ceil(upcoming.length/PAGE));
  page=Math.min(page,pages-1);key[key.length-1]=page;signature=key;
  const rows=current?[current,...upcoming.slice(page*PAGE,(page+1)*PAGE)]:[];
  const pager=pages>1?'<div class="queue-pager"><button type="button" data-queue-page="-1" '+(page===0?'disabled':'')+'>‹ Anterior</button><span>'+(page*PAGE+1)+'–'+Math.min(upcoming.length,(page+1)*PAGE)+' de '+upcoming.length+'</span><button type="button" data-queue-page="1" '+(page===pages-1?'disabled':'')+'>Siguiente ›</button></div>':'';
  const top=list.scrollTop;
  const rowMarkup=(t,i)=>((t.autoFlow&&(i===0||!rows[i-1]?.autoFlow))?'<div class="queue-flow-heading"><strong>∞ Nøise Flow<small class="noise-beta-label">BETA</small></strong><small>Basado en lo que estás escuchando</small></div>':'')+'<div class="queue-gesture-shell '+(i===0?'queue-current-shell':'')+'" data-queue-row="'+esc(t.queueId)+'">'+(i===0?'':'<span class="queue-remove-reveal" aria-hidden="true">'+icon('trash')+'<span>Quitar</span></span>')+'<div class="queue-row '+(i===0?'queue-current':'')+'"><button class="queue-track" data-queue-play="'+esc(t.queueId)+'" '+(!canEdit()?'disabled':'')+' aria-label="Reproducir '+esc(t.title)+'"><span class="queue-art">'+art(t,i)+'</span>'+(i===0?'<span class="queue-wave '+(!player.audio.paused?'moving':'')+'"><i></i><i></i><i></i><i></i><i></i></span>':'')+'<span class="queue-copy"><strong>'+songTitleMarkup(t)+'</strong><small>'+esc(artist(t))+'</small></span><span class="queue-duration">'+fmt(t.duration)+'</span></button>'+(i===0||!canEdit()?'<span class="queue-fixed" aria-hidden="true"></span>':'<button class="queue-drag" data-queue-drag="'+esc(t.queueId)+'" aria-label="Reordenar '+esc(t.title)+'; usa flechas arriba y abajo; Suprimir para quitar" title="Arrastra para reordenar">'+icon('grip')+'</button>')+'</div></div>';
  // Keep rows keyed by queueId; render the visible block immediately, and
  // append a few rows per frame. No per-row animations or polling timers.
  stopPaint();const generation=++paintGeneration;
  const existing=shells(),mounted=new Set(existing.map(row=>row.dataset.queueRow));
  let prefix=0;while(prefix<rows.length&&mounted.has(rows[prefix].queueId))prefix++;
  prefix=Math.min(rows.length,Math.max(INITIAL_ROWS,prefix));
  const desiredPrefix=rows.slice(0,prefix),editable=canEdit();
  const stable=existing.length===prefix&&existing.every((row,i)=>row.dataset.queueRow===desiredPrefix[i]?.queueId&&row.classList.contains('queue-current-shell')===(i===0))&&lastPager===pager&&lastEdit===editable;
  if(force||!stable||!rows.length){
   patchMarkup(list,rows.length?pager+desiredPrefix.map(rowMarkup).join('')+pager:'<p class="queue-empty">La cola está vacía.</p>');
   if(list.scrollTop!==top)list.scrollTop=top;
  }
  readyCovers(list);
  lastPager=pager;lastEdit=editable;
  function paintNext(){
   paintTimer=0;if(generation!==paintGeneration||!dialog.open||closing)return;
   // A gesture finishes with a render; do not spin frames while dragging.
   if(drag||swipe||settling||sheetDrag){signature=null;return}
   if(prefix>=rows.length)return;
   const template=list.ownerDocument.createElement('template'),end=Math.min(rows.length,prefix+ROWS_PER_FRAME);
   template.innerHTML=rows.slice(prefix,end).map((t,i)=>rowMarkup(t,prefix+i)).join('');
   const fragment=template.content,newImages=[...fragment.querySelectorAll('img[data-noise-cover]')];
   list.insertBefore(fragment,pager?list.lastElementChild:null);
   for(const img of newImages)readyCover(img);
   prefix=end;if(prefix<rows.length)paintTimer=requestAnimationFrame(paintNext);
  }
  if(prefix<rows.length)paintTimer=requestAnimationFrame(paintNext);
 }
 function stopPaint(){if(paintTimer)cancelAnimationFrame(paintTimer);paintTimer=0}
 function readyCover(img){if(img.complete&&img.naturalWidth>0)img.setAttribute('data-cover-ready','')}
 function readyCovers(root){for(const img of root.querySelectorAll('img[data-noise-cover]'))readyCover(img)}
 list.addEventListener('load',e=>{if(e.target.matches?.('img[data-noise-cover]'))readyCover(e.target)},true);
 function setY(y){dialog.style.setProperty('--queue-y',Math.max(0,y)+'px')}
 function resetSheet(){
  clearTimeout(closeTimer);closeTimer=0;sheetDrag=null;closing=false;
  dialog.classList.remove('queue-dragging','queue-settling','queue-closing');dialog.style.removeProperty('--queue-y');
 }
 function close(){
  if(!dialog.open||closing)return;
  closing=true;++paintGeneration;stopPaint();sheetDrag=null;dialog.classList.remove('queue-dragging','queue-settling');dialog.classList.add('queue-closing');
  setY(dialog.getBoundingClientRect().height+40);
  if((document.documentElement.dataset.disableGeneralMotion==='true'||matchMedia('(prefers-reduced-motion:reduce)').matches)){dialog.close();resetSheet();return}
  closeTimer=setTimeout(()=>{if(dialog.open)dialog.close();resetSheet()},270);
 }
 function open(){if(closing)return;signature=null;page=0;if(!dialog.open){resetSheet();dialog.showModal()}render(true);list.scrollTop=0}
 // Only the top grab area (handle/title), never track rows or control buttons,
 // can initiate a sheet dismissal. The list keeps its own native scroll/drag.
 top.addEventListener('pointerdown',e=>{
  if(closing||sheetDrag||drag||swipe||settling||e.button!==0||e.isPrimary===false||e.target.closest('button,a,input'))return;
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
  dialog.classList.remove('queue-dragging');dialog.classList.add('queue-settling');setY(0);render();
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
 // Backdrop clicks are retargeted to the native dialog. Require both ends
 // of the pointer gesture outside its bounds, never dismiss during a drag.
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
 let backdropPointer=null;
 dialog.addEventListener('pointerdown',e=>{backdropPointer=!closing&&e.button===0&&e.isPrimary!==false&&outside(e)?e.pointerId:null});
 dialog.addEventListener('pointercancel',()=>{backdropPointer=null});
 dialog.addEventListener('pointerup',e=>{const dismiss=backdropPointer!==null&&backdropPointer===e.pointerId&&outside(e);backdropPointer=null;if(dismiss&&!sheetDrag&&!drag&&!swipe&&!settling)close()});
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.querySelector('[data-queue-close]').addEventListener('click',close);
 const reduced=()=>(document.documentElement.dataset.disableGeneralMotion==='true'||matchMedia('(prefers-reduced-motion:reduce)').matches);
 const shells=()=>[...list.querySelectorAll('[data-queue-row]')];
 const upcomingShells=()=>shells().filter(row=>!row.classList.contains('queue-current-shell'));
 const suppressClick=()=>{suppress=true;clearTimeout(suppressTimer)};
 const releaseClick=()=>{clearTimeout(suppressTimer);suppressTimer=setTimeout(()=>{suppress=false},250)};
 function clearVisuals(){
  cancelAnimationFrame(gestureFrame);gestureFrame=0;
  for(const row of shells()){row.classList.remove('queue-lifted','queue-shifting','queue-swiping');row.style.removeProperty('transform');row.querySelector('.queue-row')?.style.removeProperty('transform')}
 }
 function positions(){return new Map(shells().map(row=>[row.dataset.queueRow,row.getBoundingClientRect().top]))}
 function animateLayout(before){
  if(reduced())return;
  for(const row of shells()){const y=before.get(row.dataset.queueRow);if(y===undefined)continue;const dy=y-row.getBoundingClientRect().top;if(Math.abs(dy)>1)row.animate?.([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.2,.75,.25,1)'})}
 }
 function dragTick(){
  gestureFrame=0;const d=drag;if(!d||!dialog.open)return;
  const rect=list.getBoundingClientRect(),edge=48,y=d.y;
  let delta=0;if(y<rect.top+edge)delta=-Math.min(19,(rect.top+edge-y)*.25);else if(y>rect.bottom-edge)delta=Math.min(19,(y-rect.bottom+edge)*.25);
  if(delta)list.scrollTop+=delta;
  const dy=y-d.startY+list.scrollTop-d.scroll;
  d.row.style.transform='translate3d(0,'+dy+'px,0)';
  const center=d.base[d.from]+d.height/2+dy;
  let to=d.from;
  for(let i=0;i<d.rows.length;i++){if(i===d.from)continue;const mid=d.base[i]+d.rows[i].offsetHeight/2;if(i<d.from&&center<mid){to=i;break}if(i>d.from&&center>mid)to=i}
  d.to=to;
  for(let i=0;i<d.rows.length;i++){if(i===d.from)continue;const row=d.rows[i];const shift=to>d.from&&i>d.from&&i<=to?d.base[i-1]-d.base[i]:to<d.from&&i>=to&&i<d.from?d.base[i+1]-d.base[i]:0;row.style.transform='translate3d(0,'+shift+'px,0)'}
  gestureFrame=requestAnimationFrame(dragTick);
 }
 function endDrag(apply){
  const d=drag;if(!d)return;const before=positions();drag=null;clearVisuals();
  if(apply&&canEdit()&&d.to!==d.from&&player.moveUpcoming(d.id,d.rows[d.to].dataset.queueRow))onChange?.();
  render(true);animateLayout(before);releaseClick();
 }
 function endSwipe(apply){
  const d=swipe;if(!d)return;swipe=null;
  if(!d.active){render();return}
  const content=d.row.querySelector('.queue-row'),width=d.row.clientWidth;
  const remove=apply&&canEdit()&&(-d.rawDx>=52||(-d.rawDx>=32&&performance.now()-d.started<260));
  settling=true;const from='translate3d('+d.dx+'px,0,0)',to='translate3d('+(remove?-width:0)+'px,0,0)';
  const complete=()=>{
   if(!settling)return;
   const before=positions();settling=false;clearVisuals();
   if(remove&&canEdit()&&player.removeUpcoming(d.id))onChange?.();
   render(true);animateLayout(before);releaseClick();
  };
  if(!content||reduced()||!content.animate){complete();return}
  const anim=content.animate([{transform:from},{transform:to}],{duration:remove?170:210,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
  anim.finished.then(()=>{anim.cancel();complete()},()=>complete());
 }
 list.addEventListener('pointerdown',e=>{
  if(closing||sheetDrag||drag||swipe||settling||e.button!==0||e.isPrimary===false||!canEdit())return;
  const row=e.target.closest('[data-queue-row]');if(!row||row.classList.contains('queue-current-shell'))return;
  const id=row.dataset.queueRow,handle=e.target.closest('[data-queue-drag]');
  if(handle){
   const rows=upcomingShells(),from=rows.indexOf(row);if(from<0)return;
   e.preventDefault();suppressClick();
   drag={id,row,rows,from,to:from,pointer:e.pointerId,startY:e.clientY,y:e.clientY,scroll:list.scrollTop,height:row.offsetHeight,base:rows.map(r=>r.offsetTop)};
   for(const r of rows)r.classList.add(r===row?'queue-lifted':'queue-shifting');
   try{list.setPointerCapture(e.pointerId)}catch{}
   dragTick();return
  }
  if(e.pointerType!=='touch')beginSwipe(e.target,e.pointerId,e.clientX,e.clientY);
 });
 function beginSwipe(target,id,x,y){
  if(!dialog.open||closing||sheetDrag||drag||swipe||settling||!canEdit()||!target.closest('.queue-track'))return;
  const row=target.closest('[data-queue-row]');if(!row||row.classList.contains('queue-current-shell'))return;
  swipe={id:row.dataset.queueRow,row,pointer:id,x,y,dx:0,rawDx:0,started:performance.now(),active:false};
 }
 function moveSwipe(id,x,y,e){
  const d=swipe;if(!d||d.pointer!==id)return;
  const dx=x-d.x,dy=y-d.y;
  if(!d.active){
   if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)*.85||dx>9){swipe=null;render();return}
   if(dx>-9||Math.abs(dx)<Math.abs(dy)*1.2)return;
   d.active=true;suppressClick();d.row.classList.add('queue-swiping');
  }
  if(e.cancelable)e.preventDefault();
  d.rawDx=dx;d.dx=-Math.min(112,Math.max(0,-dx)*.92);
  d.row.querySelector('.queue-row').style.transform='translate3d('+d.dx+'px,0,0)';
 }
 function finishSwipe(id,apply,x){
  const d=swipe;if(!d||d.pointer!==id)return;
  if(d.active&&apply&&Number.isFinite(x)){d.rawDx=x-d.x;d.dx=-Math.min(112,Math.max(0,-d.rawDx)*.92);d.row.querySelector('.queue-row').style.transform='translate3d('+d.dx+'px,0,0)'}
  endSwipe(apply);
 }
 // Same native touch tracking as library/search; no touch pointer capture.
 list.addEventListener('touchstart',e=>{if(e.touches.length!==1){endSwipe(false);return}const t=e.changedTouches[0];beginSwipe(e.target,'t'+t.identifier,t.clientX,t.clientY)},{passive:true});
 document.addEventListener('touchmove',e=>{if(!swipe)return;if(e.touches.length!==1){endSwipe(false);return}for(const t of e.changedTouches)moveSwipe('t'+t.identifier,t.clientX,t.clientY,e)},{passive:false});
 for(const event of ['touchend','touchcancel'])document.addEventListener(event,e=>{for(const t of e.changedTouches)finishSwipe('t'+t.identifier,event==='touchend',t.clientX)},{passive:true});
 list.addEventListener('pointermove',e=>{if(drag?.pointer===e.pointerId){e.preventDefault();drag.y=e.clientY}});
 document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')moveSwipe(e.pointerId,e.clientX,e.clientY,e)},{passive:false});
 function finish(e,apply){if(drag?.pointer===e.pointerId){if(apply){drag.y=e.clientY;cancelAnimationFrame(gestureFrame);dragTick()}endDrag(apply)}}
 list.addEventListener('pointerup',e=>finish(e,true));list.addEventListener('pointercancel',e=>finish(e,false));list.addEventListener('lostpointercapture',e=>finish(e,false));
 for(const event of ['pointerup','pointercancel'])document.addEventListener(event,e=>{if(e.pointerType!=='touch')finishSwipe(e.pointerId,event==='pointerup',e.clientX)},true);
 list.addEventListener('scroll',()=>{if(swipe&&!swipe.active)endSwipe(false)},{passive:true});
 list.addEventListener('keydown',e=>{
  const handle=e.target.closest('[data-queue-drag]');if(!handle||!canEdit()||!['ArrowUp','ArrowDown','Delete','Backspace'].includes(e.key))return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();const before=positions();if(player.removeUpcoming(handle.dataset.queueDrag)){render(true);animateLayout(before);onChange?.()}return}
  e.preventDefault();const id=handle.dataset.queueDrag,up=player.upcomingTracks(),i=up.findIndex(t=>t.queueId===id),target=up[i+(e.key==='ArrowUp'?-1:1)];
  if(target&&player.moveUpcoming(id,target.queueId)){const moved=player.upcomingTracks().findIndex(t=>t.queueId===id);page=Math.max(0,Math.floor(moved/PAGE));render(true);[...list.querySelectorAll('[data-queue-drag]')].find(b=>b.dataset.queueDrag===id)?.focus();onChange?.()}
 });
 dialog.addEventListener('close',()=>{if(dialog.open)return;resetSheet();++paintGeneration;stopPaint();drag=null;swipe=null;settling=false;clearVisuals();clearTimeout(suppressTimer);suppress=false;signature=null;lastPager='';lastEdit=null;list.replaceChildren()});
 return {open,close,render};
}
