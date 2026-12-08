// Long press is scoped to song rows; scrolling, normal taps and control buttons remain native.
export function createTrackSelection({root,bar,icon,onChange,onOptions}){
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
 function cancelPress(){if(press){clearTimeout(press.timer);press=null}}
 function setScope(next){if(next!==scope){scope=next;clear()}}
 root.addEventListener('pointerdown',e=>{
  const row=rowOf(e.target);if(!row||enabled||e.isPrimary===false||e.button!==0||e.target.closest('.icon-btn,input,a'))return;
  cancelPress();const p={id:row.dataset.trackRow,pointer:e.pointerId,x:e.clientX,y:e.clientY,timer:0};
  p.timer=setTimeout(()=>{if(press!==p||!rows().some(r=>r.dataset.trackRow===p.id))return;press=null;suppressed={id:p.id,until:Date.now()+1500};toggle(p.id);try{navigator.vibrate?.(12)}catch{}},450);press=p;
 },{passive:true});
 root.addEventListener('pointermove',e=>{if(press&&press.pointer===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress()},{passive:true});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,e=>{if(press?.pointer===e.pointerId)cancelPress();if(event==='pointerup'&&suppressed)suppressed.until=Date.now()+350},true);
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
