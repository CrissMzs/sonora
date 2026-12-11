// Fixed-height virtual rows keep long playlists fast. Draft order is separate from the saved playlist.
const STEP=75,HEIGHT=68,BUFFER=6;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const sameOrder=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function moveRow(rows,from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=rows.length||to>=rows.length||from===to)return false;
 rows.splice(to,0,rows.splice(from,1)[0]);return true;
}
export function reorderTarget(y,top,scroll,grab,count){
 return clamp(Math.round((y-top+scroll-grab)/STEP),0,Math.max(0,count-1));
}
export function windowRange(scroll,height,count){
 return [clamp(Math.floor(scroll/STEP)-BUFFER,0,count),clamp(Math.ceil((scroll+height)/STEP)+BUFFER,0,count)];
}
export function createPlaylistReorder({dialog,getPlaylist,getTrack,getAccount,art,artist,esc,icon,fmt,commit,notify}){
 const list=dialog.querySelector('.reorder-list'),canvas=dialog.querySelector('.reorder-canvas'),title=dialog.querySelector('[data-reorder-title]'),count=dialog.querySelector('[data-reorder-count]'),status=dialog.querySelector('[data-reorder-status]'),save=dialog.querySelector('[data-reorder-save]'),cancel=dialog.querySelector('[data-reorder-cancel]'),closeButton=dialog.querySelector('[data-reorder-close]');
 let session=null,drag=null,frame=0,closing=false,timer=0;
 const nodes=new Map(),reduced=()=>document.documentElement.dataset.disableGeneralMotion==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 function makeNode(entry){
  const t=getTrack(entry.id),row=document.createElement('div');row.className='queue-row reorder-row';row.dataset.reorderRow=String(entry.key);
  row.innerHTML='<span class="reorder-position"></span><div class="queue-track"><span class="queue-art">'+art(t)+'</span><span class="queue-copy"><strong>'+esc(t?.title||'Canción no disponible')+'</strong><small>'+esc(t?artist(t):'Referencia conservada')+'</small></span>'+(t?'<span class="queue-duration">'+fmt(t.duration)+'</span>':'')+'</div><button type="button" class="queue-drag" data-reorder-drag="'+entry.key+'" aria-label="Reordenar '+esc(t?.title||'canción no disponible')+'; usa las flechas arriba y abajo">'+icon('grip')+'</button>';
  canvas.append(row);nodes.set(entry.key,row);return row;
 }
 function place(row,y,active=false){
  row.classList.toggle('reorder-lifted',active);row.style.transform='translate3d(0,'+y+'px,0)';
 }
 function paint(){
  if(!session||!dialog.open)return;
  const rows=session.rows,[first,last]=windowRange(list.scrollTop,list.clientHeight,rows.length),needed=new Set();
  for(let i=first;i<last;i++)needed.add(rows[i].key);
  if(drag)needed.add(drag.entry.key);
  for(const [key,row] of nodes)if(!needed.has(key)){row.remove();nodes.delete(key)}
  const paintRow=(entry,i)=>{
   let row=nodes.get(entry.key),fresh=!row;if(!row)row=makeNode(entry);
   row.querySelector('.reorder-position').textContent=String(i+1);
   const active=drag?.entry===entry,y=active?clamp(drag.y-list.getBoundingClientRect().top+list.scrollTop-drag.grab,0,Math.max(0,(rows.length-1)*STEP)):i*STEP;
   if(fresh){row.style.transition='none';place(row,y,active);row.getBoundingClientRect();row.style.removeProperty('transition')}else place(row,y,active);
   row.querySelector('button').disabled=session.saving;
  };
  for(let i=first;i<last;i++)paintRow(rows[i],i);
  if(drag&&(drag.index<first||drag.index>=last))paintRow(drag.entry,drag.index);
  canvas.style.height=Math.max(0,rows.length*STEP-(STEP-HEIGHT))+'px';
 }
 function update(){
  if(!session)return;
  const changed=!sameOrder(session.original,session.rows.map(r=>r.id));
  save.disabled=session.saving||!!drag||!changed;cancel.disabled=closeButton.disabled=session.saving;
  if(!session.saving)status.textContent=changed?'Cambios sin guardar':'Arrastra las canciones para cambiar su orden.';
 }
 function open(id){
  if(dialog.open||closing)return;
  const p=getPlaylist(id);if(!p)return notify('La playlist ya no existe.');
  if(p.tracks.length<2)return notify('Agrega al menos dos canciones para reordenar.');
  session={id,account:getAccount(),original:[...p.tracks],rows:p.tracks.map((id,key)=>({id,key})),saving:false};
  title.textContent=p.name;count.textContent=p.tracks.length+' canciones';dialog.showModal();list.scrollTop=0;paint();update();
 }
 function clearDrag(apply){
  if(!drag)return;
  const d=drag;drag=null;if(frame)cancelAnimationFrame(frame);frame=0;
  if(!apply)session.rows=d.before;
  dialog.classList.remove('reorder-dragging');paint();update();
  try{if(list.hasPointerCapture(d.pointer))list.releasePointerCapture(d.pointer)}catch{}
 }
 function close(){
  if(!dialog.open||closing||session?.saving)return;
  clearDrag(false);closing=true;dialog.classList.add('reorder-closing');
  if(reduced())dialog.close();else timer=setTimeout(()=>dialog.close(),240);
 }
 function tick(){
  frame=0;if(!drag||!session||!dialog.open)return;
  const rect=list.getBoundingClientRect(),y=drag.y,edge=58;
  let delta=0;
  if(y<rect.top+edge)delta=-Math.min(24,Math.max(0,(rect.top+edge-y)*.30));
  else if(y>rect.bottom-edge)delta=Math.min(24,Math.max(0,(y-rect.bottom+edge)*.30));
  if(delta)list.scrollTop+=delta;
  const target=reorderTarget(y,rect.top,list.scrollTop,drag.grab,session.rows.length);
  if(moveRow(session.rows,drag.index,target))drag.index=target;
  paint();frame=requestAnimationFrame(tick);
 }
 list.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('[data-reorder-drag]');if(!handle||!session||session.saving||drag||closing||e.button!==0||e.isPrimary===false)return;
  const key=Number(handle.dataset.reorderDrag),index=session.rows.findIndex(x=>x.key===key);if(index<0)return;
  const row=nodes.get(key),rect=row.getBoundingClientRect();e.preventDefault();
  drag={pointer:e.pointerId,entry:session.rows[index],index,before:[...session.rows],grab:clamp(e.clientY-rect.top,0,HEIGHT),y:e.clientY};
  try{list.setPointerCapture(e.pointerId)}catch{}
  dialog.classList.add('reorder-dragging');paint();update();frame=requestAnimationFrame(tick);
 });
 list.addEventListener('pointermove',e=>{if(drag?.pointer!==e.pointerId)return;e.preventDefault();drag.y=e.clientY});
 list.addEventListener('pointerup',e=>{
  if(drag?.pointer!==e.pointerId)return;drag.y=e.clientY;
  const to=reorderTarget(drag.y,list.getBoundingClientRect().top,list.scrollTop,drag.grab,session.rows.length);
  if(moveRow(session.rows,drag.index,to))drag.index=to;
  clearDrag(true);
 });
 for(const event of ['pointercancel','lostpointercapture'])list.addEventListener(event,e=>{if(drag?.pointer===e.pointerId)clearDrag(false)});
 list.addEventListener('scroll',()=>{if(!drag)paint()},{passive:true});
 list.addEventListener('keydown',e=>{
  const h=e.target.closest('[data-reorder-drag]');if(!h||!session||session.saving||drag||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();const key=Number(h.dataset.reorderDrag),i=session.rows.findIndex(x=>x.key===key),to=i+(e.key==='ArrowUp'?-1:1);
  if(moveRow(session.rows,i,to)){if(to*STEP<list.scrollTop)list.scrollTop=to*STEP;else if(to*STEP+HEIGHT>list.scrollTop+list.clientHeight)list.scrollTop=to*STEP+HEIGHT-list.clientHeight;paint();nodes.get(key)?.querySelector('button').focus({preventScroll:true});update()}
 });
 save.addEventListener('click',async()=>{
  const p=session;if(!p||p.saving||drag||closing||save.disabled)return;
  p.saving=true;update();status.textContent='Guardando orden…';paint();
  try{
   const current=getPlaylist(p.id);
   if(getAccount()!==p.account||!current||!sameOrder(current.tracks,p.original))throw Error('La playlist cambió. Cierra y vuelve a abrir para actualizarla.');
   await commit(p.id,p.rows.map(r=>r.id),p.original,p.account);
   p.saving=false;close();
  }catch(e){p.saving=false;update();paint();status.textContent=e?.message||'No se pudo guardar el orden.'}
 });
 cancel.addEventListener('click',close);closeButton.addEventListener('click',close);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('close',()=>{if(dialog.open)return;clearTimeout(timer);timer=0;if(frame)cancelAnimationFrame(frame);frame=0;session=drag=null;closing=false;nodes.clear();canvas.replaceChildren();dialog.classList.remove('reorder-closing','reorder-dragging')});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(dialog.open&&!drag)paint()}).observe(list);
 return {open,close,isOpen:()=>dialog.open};
}
