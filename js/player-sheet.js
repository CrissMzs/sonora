import {compactPlayerThreshold,compactPlayerMode} from './player-compact.js';
// Native upward scrolling, interactive downward dismissal at the top.
export function createPlayerSheet(sheet){
 let gesture=null,closingTimer=0,suppressUntil=0,opening=null;
 function settleOpen(ok){const task=opening;if(!task)return;opening=null;clearTimeout(task.timer);if(task.frame)cancelAnimationFrame(task.frame);sheet.removeEventListener('transitionend',task.end);task.done(ok)}
 // All views follow the device orientation; no portrait lock on close.
 try{screen.orientation?.unlock?.()}catch{}
 const reduced=()=>document.documentElement.dataset.disableGeneralMotion==='true'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const offset=y=>sheet.style.setProperty('--sheet-y',Math.max(0,y)+'px');
 const artSpace=sheet.querySelector('.now-art-space'),meta=sheet.querySelector('.now-meta'),header=sheet.querySelector('.now-header'),handle=sheet.querySelector('.now-primary .sheet-handle'),compactHeader=sheet.querySelector('.now-fixed-header'),fullArt=sheet.querySelector('#full-art'),compactArt=sheet.querySelector('#compact-art'),fullCopy=meta?.querySelector('.now-title-wrap'),compactCopy=compactHeader?.querySelector('.now-title-wrap'),timeline=sheet.querySelector('.full-timeline');
 let threshold=null,scrollFrame=0,compact=false,animations=[];
 function cancelAnimations(){for(const a of animations)a.cancel();animations=[]}
 function animateFrom(el,rect,resize=false){
  if(!el||!rect||!el.animate||reduced())return;
  const to=el.getBoundingClientRect();if(!to.width||!to.height||!rect.width||!rect.height)return;
  const x=resize?rect.left+rect.width/2-to.left-to.width/2:rect.left-to.left;
  const y=resize?rect.top+rect.height/2-to.top-to.height/2:rect.top-to.top;
  const scale=resize?rect.width/to.width:1,base=getComputedStyle(el).transform,transform=base==='none'?'':base;
  animations.push(el.animate([{transform:'translate3d('+x+'px,'+y+'px,0) scale('+scale+') '+transform},{transform:base}],{duration:260,easing:'cubic-bezier(.22,.72,.19,1)'}));
 }
 function setCompact(next,animate=true){
  if(compact===next)return;
  // The immersive canvas is a tall rectangle, while the compact cover is
  // square. Scaling between them distorts the cover and lets an enormous
  // transformed sticky header cover the transport. This skin snaps once at
  // the existing threshold; legacy and special skins keep their animations.
  const snap=artSpace&&getComputedStyle(artSpace).getPropertyValue('--immersive-compact-snap').trim()==='1';
  const animateSwitch=animate&&!reduced()&&!snap;
  const fromArt=animateSwitch?(compact?compactArt:fullArt)?.getBoundingClientRect():null,fromCopy=animateSwitch?(compact?compactCopy:fullCopy)?.getBoundingClientRect():null;
  cancelAnimations();compact=next;sheet.classList.toggle('now-compact',next);
  for(const el of [artSpace,meta,header,handle])if(el){el.inert=next;el.setAttribute('aria-hidden',String(next))}
  if(compactHeader){compactHeader.inert=!next;compactHeader.setAttribute('aria-hidden',String(!next))}
  if(animateSwitch){animateFrom(next?compactArt:fullArt,fromArt,true);animateFrom(next?compactCopy:fullCopy,fromCopy)}
 }
 function paintCompact(){
  scrollFrame=0;if(sheet.hidden||sheet.classList.contains('car-active')||sheet.classList.contains('connections-entering')||sheet.classList.contains('connections-active')||!threshold)return;
  if(sheet.classList.contains('lyrics-open')){setCompact(false,false);return}
  if(matchMedia('(min-width:761px) and (min-height:651px), (min-width:761px) and (hover:hover) and (pointer:fine)').matches&&!sheet.dataset.momentPeriod){setCompact(false,false);return;}
  if(sheet.classList.contains('moment-preview')){setCompact(false,false);return}
  setCompact(compactPlayerMode(sheet.scrollTop,threshold,compact));
 }
 function scheduleCompact(){if(!scrollFrame)scrollFrame=requestAnimationFrame(paintCompact)}
 function measureCompact(){
  if(!meta||!compactHeader||!timeline)return;
  const s=sheet.getBoundingClientRect(),title=sheet.querySelector('#full-title'),m=(title||meta).getBoundingClientRect(),h=compactHeader.getBoundingClientRect(),tl=timeline.getBoundingClientRect();
  const transport=timeline.closest('.connections-controls');let cardY=0;try{const matrix=transport&&getComputedStyle(transport).transform;if(matrix&&matrix!=='none')cardY=new DOMMatrixReadOnly(matrix).m42}catch{}
  // The title remains in the original layout, even while hidden. Only the lower
  // controls are translated, so measuring the threshold cannot feed back into itself.
  const titleTop=m.top-s.top+sheet.scrollTop-cardY;
  threshold=compactPlayerThreshold(titleTop,sheet.clientHeight,h.height);
  const transform=getComputedStyle(timeline).transform;let translatedY=0;try{if(transform&&transform!=='none')translatedY=new DOMMatrixReadOnly(transform).m42}catch{if(compact)translatedY=-(parseFloat(sheet.style.getPropertyValue('--compact-lift'))||0)}
  const unshifted=tl.top-s.top+sheet.scrollTop-translatedY-cardY;
  const lift=Math.max(0,unshifted-threshold.enter-h.height-12);
  sheet.style.setProperty('--compact-lift',Math.round(lift)+'px');
  sheet.style.setProperty('--collapse-distance',Math.ceil(threshold.enter+lift+24)+'px');
  scheduleCompact();
 }
 sheet.addEventListener('scroll',scheduleCompact,{passive:true});
 sheet.addEventListener('noise:lyrics-layout',()=>{setCompact(false,false);measureCompact()});
 function sizeCover(){
  if(sheet.hidden||sheet.classList.contains('car-active')||!artSpace)return;
  const size=Math.floor(Math.min(artSpace.clientWidth,artSpace.clientHeight,410));
  if(size>0){sheet.style.setProperty('--cover-size',size+'px');measureCompact()}
  else sheet.style.setProperty('--cover-size','0px');
 }
 function syncViewport(){
  if(sheet.hidden)return;
  const vv=window.visualViewport;
  const height=vv&&Math.abs(vv.scale-1)<.01?vv.height:window.innerHeight;
  if(Number.isFinite(height)&&height>0)sheet.style.setProperty('--player-viewport','var(--phone-height,'+Math.floor(height)+'px)');
  sizeCover();
 }
 window.addEventListener('resize',syncViewport);
 window.visualViewport?.addEventListener('resize',syncViewport);
 if(artSpace&&typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(sizeCover);observer.observe(artSpace);if(meta)observer.observe(meta);if(compactHeader)observer.observe(compactHeader)}
 function reset(){sheet.classList.remove('sheet-dragging','sheet-closing');offset(0)}
 function open(immediate=false,onOpened=null){
  sheet.dispatchEvent(new Event('noise:player-open'));settleOpen(false);clearTimeout(closingTimer);gesture=null;sheet.hidden=false;reset();setCompact(false,false);cancelAnimations();sheet.scrollTop=0;syncViewport();paintCompact();
  const animated=!immediate&&!reduced();if(animated){sheet.classList.add('sheet-dragging');offset(sheet.clientHeight||window.innerHeight);sheet.getBoundingClientRect();sheet.classList.remove('sheet-dragging');offset(0)}
  if(onOpened){const task={done:onOpened,timer:0,frame:0,end:e=>{if(e.target===sheet&&e.propertyName==='transform')settleOpen(!sheet.hidden&&!sheet.classList.contains('sheet-closing'))}};opening=task;if(animated){sheet.addEventListener('transitionend',task.end);task.timer=setTimeout(()=>settleOpen(!sheet.hidden&&!sheet.classList.contains('sheet-closing')),380)}else task.frame=requestAnimationFrame(()=>settleOpen(!sheet.hidden&&!sheet.classList.contains('sheet-closing')))}
 }
 function close(immediate=false){
  sheet.dispatchEvent(new Event('noise:player-close'));settleOpen(false);clearTimeout(closingTimer);gesture=null;sheet.classList.remove('sheet-dragging');
  if(sheet.hidden||immediate||reduced()){sheet.hidden=true;setCompact(false,false);cancelAnimations();reset();return}
  sheet.classList.add('sheet-closing');offset(sheet.clientHeight||window.innerHeight);
  closingTimer=setTimeout(()=>{sheet.hidden=true;setCompact(false,false);cancelAnimations();reset();sheet.scrollTop=0},310);
 }
 function begin(id,x,y,target){
  if(sheet.hidden||sheet.classList.contains('car-active')||sheet.classList.contains('sheet-closing')||sheet.scrollTop>2||!target.closest('.now-primary')||target.closest('button,input,select,a,textarea,[contenteditable],.noise-cover-controls,#player-connections-map,.lyrics-lines'))return;
  gesture={id,x,y,lastY:y,lastAt:performance.now(),velocity:0,active:false,distance:0};
 }
 function move(id,x,y,event){
  const g=gesture;if(!g||g.id!==id)return;if(sheet.classList.contains('connections-active')){if(!g.active){gesture=null;return}}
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

