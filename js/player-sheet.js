import {compactPlayerFrame} from './player-compact.js';
// Native upward scrolling, interactive downward dismissal at the top.
export function createPlayerSheet(sheet){
 let gesture=null,closingTimer=0,suppressUntil=0;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const offset=y=>sheet.style.setProperty('--sheet-y',Math.max(0,y)+'px');
 const artSpace=sheet.querySelector('.now-art-space'),meta=sheet.querySelector('.now-meta'),header=sheet.querySelector('.now-header'),compactOrigin=sheet.querySelector('#now-origin-compact');
 let geometry=null,scrollFrame=0,lastProgress=-1;
 function paintCompact(){
  scrollFrame=0;if(sheet.hidden||!geometry)return;
  const f=compactPlayerFrame(sheet.scrollTop,geometry,reduced());
  if(f.progress===lastProgress)return;lastProgress=f.progress;
  const style=sheet.style;style.setProperty('--compact-progress',String(f.progress));style.setProperty('--compact-x',f.x+'px');style.setProperty('--compact-y',f.y+'px');style.setProperty('--compact-scale',String(f.scale));style.setProperty('--compact-inset',f.inset+'px');style.setProperty('--compact-radius',f.radius+'px');
  sheet.classList.toggle('now-compacting',f.progress>0);sheet.classList.toggle('now-compact',f.compact);
  if(compactOrigin){compactOrigin.tabIndex=f.compact?0:-1;compactOrigin.setAttribute('aria-hidden',String(!f.compact));}
 }
 function scheduleCompact(){if(!scrollFrame)scrollFrame=requestAnimationFrame(paintCompact)}
 function measureCompact(coverSize){
  if(!coverSize||!meta||!header)return;
  const a=artSpace.getBoundingClientRect(),m=meta.getBoundingClientRect(),h=header.getBoundingClientRect(),s=sheet.getBoundingClientRect();
  const size=Math.min(coverSize,68,Math.max(36,meta.clientHeight));
  // Anchor the compact row where the original header was, and leave the rest of the page naturally scrollable.
  const distance=Math.max(1,m.top-h.top);
  geometry={distance,dx:m.left+size/2-(a.left+a.width/2),dy:m.top+m.height/2-(a.top+a.height/2),scale:size/coverSize,size};
  sheet.style.setProperty('--collapse-distance',Math.ceil(distance)+'px');lastProgress=-1;scheduleCompact();
 }
 sheet.addEventListener('scroll',scheduleCompact,{passive:true});
 function sizeCover(){
  if(sheet.hidden||!artSpace)return;
  const size=Math.floor(Math.min(artSpace.clientWidth,artSpace.clientHeight,410));
  if(size>0){sheet.style.setProperty('--cover-size',size+'px');measureCompact(size)}
  else sheet.style.setProperty('--cover-size','0px');
 }
 function syncViewport(){
  if(sheet.hidden)return;
  const vv=window.visualViewport;
  const height=vv&&Math.abs(vv.scale-1)<.01?vv.height:window.innerHeight;
  if(Number.isFinite(height)&&height>0)sheet.style.setProperty('--player-viewport',Math.floor(height)+'px');
  sizeCover();
 }
 window.addEventListener('resize',syncViewport);
 window.visualViewport?.addEventListener('resize',syncViewport);
 if(artSpace&&typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(sizeCover);observer.observe(artSpace);if(meta)observer.observe(meta)}
 function reset(){sheet.classList.remove('sheet-dragging','sheet-closing');offset(0)}
 function open(){
  clearTimeout(closingTimer);gesture=null;sheet.hidden=false;reset();sheet.scrollTop=0;syncViewport();lastProgress=-1;paintCompact();
  if(!reduced()){sheet.classList.add('sheet-dragging');offset(sheet.clientHeight||window.innerHeight);sheet.getBoundingClientRect();sheet.classList.remove('sheet-dragging');offset(0)}
 }
 function close(immediate=false){
  clearTimeout(closingTimer);gesture=null;sheet.classList.remove('sheet-dragging');
  if(sheet.hidden||immediate||reduced()){sheet.hidden=true;reset();return}
  sheet.classList.add('sheet-closing');offset(sheet.clientHeight||window.innerHeight);
  closingTimer=setTimeout(()=>{sheet.hidden=true;reset();sheet.scrollTop=0},310);
 }
 function begin(id,x,y,target){
  if(sheet.hidden||sheet.classList.contains('sheet-closing')||sheet.scrollTop>2||!target.closest('.now-primary')||target.closest('button,input,select,a,textarea,[contenteditable]'))return;
  gesture={id,x,y,lastY:y,lastAt:performance.now(),velocity:0,active:false,distance:0};
 }
 function move(id,x,y,event){
  const g=gesture;if(!g||g.id!==id)return;
  const dy=y-g.y,dx=x-g.x;
  if(!g.active){
   if(dy< -6||Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)||sheet.scrollTop>2){gesture=null;return}
   if(dy<5)return;
   if(!event.cancelable){gesture=null;return}
   g.active=true;sheet.classList.add('sheet-dragging');
  }
  if(event.cancelable)event.preventDefault();
  const now=performance.now(),dt=now-g.lastAt;
  if(dt>0){g.velocity=(y-g.lastY)/dt;g.lastY=y;g.lastAt=now}
  g.distance=Math.max(0,dy);offset(g.distance);
 }
 function end(id,cancelled=false){
  const g=gesture;if(!g||g.id!==id)return;gesture=null;if(!g.active)return;
  suppressUntil=performance.now()+350;sheet.classList.remove('sheet-dragging');
  const threshold=Math.min(180,Math.max(95,sheet.clientHeight*.2));
  const fast=performance.now()-g.lastAt<100&&g.velocity>.65&&g.distance>45;
  if(!cancelled&&(g.distance>=threshold||fast))close();else offset(0);
 }
 sheet.addEventListener('touchstart',e=>{if(e.touches.length!==1){if(gesture)end(gesture.id,true);return}const t=e.changedTouches[0];begin(t.identifier,t.clientX,t.clientY,e.target)},{passive:true});
 sheet.addEventListener('touchmove',e=>{if(!gesture)return;if(e.touches.length!==1){end(gesture.id,true);return}const t=Array.from(e.touches).find(x=>x.identifier===gesture.id);if(t)move(t.identifier,t.clientX,t.clientY,e)},{passive:false});
 sheet.addEventListener('touchend',e=>{for(const t of e.changedTouches)end(t.identifier)},{passive:true});
 sheet.addEventListener('touchcancel',e=>{for(const t of e.changedTouches)end(t.identifier,true)},{passive:true});
 sheet.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.isPrimary&&e.button===0)begin('p'+e.pointerId,e.clientX,e.clientY,e.target)});
 window.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')move('p'+e.pointerId,e.clientX,e.clientY,e)},{passive:false});
 window.addEventListener('pointerup',e=>end('p'+e.pointerId));
 window.addEventListener('pointercancel',e=>end('p'+e.pointerId,true));
 sheet.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 return {open,close};
}
