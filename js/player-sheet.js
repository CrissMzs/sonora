// Interactive sheet. Pointer coordinates are applied directly to the sheet transform.
export function createPlayerSheet(sheet){
 let gesture=null,closingTimer=0,suppressUntil=0;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const offset=y=>sheet.style.setProperty('--sheet-y',Math.max(0,y)+'px');
 function measure(){if(!sheet.hidden)sheet.classList.toggle('sheet-fit',sheet.scrollHeight<=sheet.clientHeight+4)}
 function reset(){sheet.classList.remove('sheet-dragging','sheet-closing');offset(0)}
 function open(){
  clearTimeout(closingTimer);gesture=null;sheet.hidden=false;reset();measure();
  if(!reduced()){sheet.classList.add('sheet-dragging');offset(sheet.clientHeight||window.innerHeight);sheet.getBoundingClientRect();sheet.classList.remove('sheet-dragging');offset(0)}
 }
 function close(immediate=false){
  clearTimeout(closingTimer);gesture=null;sheet.classList.remove('sheet-dragging');
  if(sheet.hidden||immediate||reduced()){sheet.hidden=true;reset();return}
  sheet.classList.add('sheet-closing');offset(sheet.clientHeight||window.innerHeight);
  closingTimer=setTimeout(()=>{sheet.hidden=true;reset()},310);
 }
 function down(e){
  if(sheet.hidden||sheet.classList.contains('sheet-closing')||!e.isPrimary||e.button!==0)return;
  if(e.target.closest('button,input,select,a,textarea,[contenteditable]'))return;
  if(sheet.scrollTop>2&&!e.target.closest('.sheet-handle'))return;
  // On small screens, leave native scrolling available outside designated drag surfaces.
  if(sheet.scrollHeight>sheet.clientHeight+4&&!e.target.closest('[data-sheet-drag]'))return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastY:e.clientY,lastAt:performance.now(),velocity:0,active:false,distance:0};
 }
 function move(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const dy=e.clientY-g.y,dx=e.clientX-g.x;
  if(!g.active){
   if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){gesture=null;return}
   if(dy< -12){gesture=null;return}
   if(dy<7)return;
   g.active=true;sheet.classList.add('sheet-dragging');try{sheet.setPointerCapture(e.pointerId)}catch{}
  }
  if(e.cancelable)e.preventDefault();
  const now=performance.now(),dt=now-g.lastAt;
  if(dt>0){g.velocity=(e.clientY-g.lastY)/dt;g.lastY=e.clientY;g.lastAt=now}
  g.distance=Math.max(0,dy);offset(g.distance);
 }
 function end(e,cancelled=false){
  const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;
  if(!g.active)return;
  try{if(sheet.hasPointerCapture(e.pointerId))sheet.releasePointerCapture(e.pointerId)}catch{}
  suppressUntil=performance.now()+350;
  sheet.classList.remove('sheet-dragging');
  const threshold=Math.min(180,Math.max(95,sheet.clientHeight*.2));
  const fast=performance.now()-g.lastAt<100&&g.velocity>.65&&g.distance>45;
  if(!cancelled&&(g.distance>=threshold||fast))close();else offset(0);
 }
 window.addEventListener('resize',measure);if(typeof ResizeObserver!=='undefined')new ResizeObserver(measure).observe(sheet.querySelector('.now-inner'));
 sheet.addEventListener('pointerdown',down);
 window.addEventListener('pointermove',move,{passive:false});
 window.addEventListener('pointerup',e=>end(e));
 window.addEventListener('pointercancel',e=>end(e,true));
 sheet.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 return {open,close};
}
