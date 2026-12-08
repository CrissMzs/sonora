// Long press is scoped to song rows; scrolling, normal taps and control buttons remain native.
export function createTrackSelection({root,bar,icon,onChange,onOptions,onSwipe}){
 const selected=new Set();let enabled=false,press=null,suppressed=null,scope='';
 const rows=()=>[...root.querySelectorAll('[data-track-row]')];
 const rowOf=t=>t?.closest?.('[data-track-row]');
 function refresh(){
  const visible=new Set(rows().map(r=>r.dataset.trackRow));for(const id of selected)if(!visible.has(id))selected.delete(id);
  if(!selected.size)enabled=false;
  bar.hidden=!enabled;root.classList.toggle('selecting-tracks',enabled);
  bar.querySelector('.selection-count').textContent=selected.size+' '+(selected.size===1?'seleccionada':'seleccionadas');
  bar.querySelector('[data-select-all]').textContent=visible.size&&selected.size===visible.size?'Deseleccionar':'Seleccionar todo';
  for(const r of rows()){
   const chosen=selected.has(r.dataset.trackRow);r.classList.toggle('multi-selected',chosen);
   const b=r.querySelector('.track-main'),check=r.querySelector('.track-select-mark');
   if(enabled)b?.setAttribute('aria-pressed',String(chosen));else b?.removeAttribute('aria-pressed');
   if(check){check.hidden=!enabled;check.innerHTML=chosen?icon('check'):''}
  }
  onChange?.(enabled,selected.size);
 }
 function clear(){cancelPress();selected.clear();enabled=false;refresh()}
 function toggle(id){if(!id)return;enabled=true;if(selected.has(id))selected.delete(id);else selected.add(id);refresh()}
 function resetRow(p){if(!p?.row)return;p.row.classList.remove('swiping','swipe-right','swipe-left','swipe-ready');p.row.style.removeProperty('--swipe-x')}
 function cancelPress(){if(press){clearTimeout(press.timer);resetRow(press);press=null}}
 function setScope(next){if(next!==scope){scope=next;clear()}}
 root.addEventListener('pointerdown',e=>{
  const row=rowOf(e.target);if(!row||enabled||e.isPrimary===false||e.button!==0||e.target.closest('.icon-btn,input,a'))return;
  cancelPress();const p={id:row.dataset.trackRow,row,pointer:e.pointerId,x:e.clientX,y:e.clientY,timer:0,swipe:false,dx:0};
  p.timer=setTimeout(()=>{if(press!==p||!rows().some(r=>r.dataset.trackRow===p.id))return;press=null;suppressed={id:p.id,until:Date.now()+1500};toggle(p.id);try{navigator.vibrate?.(12)}catch{}},450);press=p;
 },{passive:true});
 root.addEventListener('pointermove',e=>{
  const p=press;if(!p||p.pointer!==e.pointerId)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.swipe){
   if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)*.75){cancelPress();return}
   if(Math.abs(dx)<12)return;
   clearTimeout(p.timer);if(!onSwipe||Math.abs(dx)<Math.abs(dy)*1.4){cancelPress();return}
   p.swipe=true;p.row.classList.add('swiping');try{p.row.setPointerCapture(e.pointerId)}catch{}
  }
  p.dx=dx;const shift=Math.sign(dx)*Math.min(104,Math.abs(dx)*.82);
  p.row.style.setProperty('--swipe-x',shift+'px');p.row.classList.toggle('swipe-right',dx>0);p.row.classList.toggle('swipe-left',dx<0);p.row.classList.toggle('swipe-ready',Math.abs(dx)>=78);
 },{passive:true});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,e=>{
  const p=press;if(p?.pointer===e.pointerId){
   const action=event==='pointerup'&&p.swipe&&Math.abs(p.dx)>=78,side=p.dx>0?'right':'left';
   if(p.swipe)suppressed={id:p.id,until:Date.now()+350};
   cancelPress();if(action){try{navigator.vibrate?.(12)}catch{};onSwipe(p.id,side)}
  }
  if(event==='pointerup'&&suppressed)suppressed.until=Date.now()+350
 },true);
 root.addEventListener('scroll',cancelPress,{capture:true,passive:true});root.closest('.main')?.addEventListener('scroll',cancelPress,{passive:true});
 root.addEventListener('click',e=>{
  const row=rowOf(e.target);if(!row)return;const id=row.dataset.trackRow;
  if(suppressed?.id===id&&Date.now()<suppressed.until){suppressed=null;e.preventDefault();e.stopImmediatePropagation();return}
  if(enabled){e.preventDefault();e.stopImmediatePropagation();toggle(id)}
 },true);
 root.addEventListener('keydown',e=>{const row=rowOf(e.target);if(row&&e.key===' '&&(enabled||e.shiftKey)){e.preventDefault();e.stopPropagation();toggle(row.dataset.trackRow)}});
 bar.querySelector('[data-select-close]').addEventListener('click',clear);
 bar.querySelector('[data-select-all]').addEventListener('click',()=>{const ids=[...new Set(rows().map(r=>r.dataset.trackRow))];if(ids.every(id=>selected.has(id)))clear();else{ids.forEach(id=>selected.add(id));enabled=true;refresh()}});
 bar.querySelector('[data-select-options]').addEventListener('click',()=>{if(selected.size)onOptions([...selected])});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&enabled&&!document.querySelector('dialog[open]'))clear()});
 return {refresh,clear,setScope,active:()=>enabled,ids:()=>[...selected]};
}
