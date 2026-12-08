// Long press is scoped to song rows; scrolling, normal taps and control buttons remain native.
export function createTrackSelection({root,bar,icon,onChange,onOptions,onSwipe}){
 const selected=new Set();let enabled=false,press=null,suppressed=null,scope='',universe=null;
 const rows=()=>[...root.querySelectorAll('[data-track-row]')];
 const rowOf=t=>t?.closest?.('[data-track-row]');
 function refresh(){
  const visible=universe||new Set(rows().map(r=>r.dataset.trackRow));for(const id of selected)if(!visible.has(id))selected.delete(id);
  if(!selected.size)enabled=false;
  bar.hidden=!enabled;root.classList.toggle('selecting-tracks',enabled);
  bar.querySelector('.selection-count').textContent=selected.size+' '+(selected.size===1?'seleccionada':'seleccionadas');
  bar.querySelector('[data-select-all]').textContent=visible.size&&selected.size===visible.size?'Deseleccionar':'Seleccionar todo';
  paint();
  onChange?.(enabled,selected.size);
 }
 function paint(){
  for(const r of rows()){
   const chosen=selected.has(r.dataset.trackRow);r.classList.toggle('multi-selected',chosen);
   const b=r.querySelector('.track-main'),check=r.querySelector('.track-select-mark');
   if(enabled)b?.setAttribute('aria-pressed',String(chosen));else b?.removeAttribute('aria-pressed');
   if(check){check.hidden=!enabled;check.innerHTML=chosen?icon('check'):''}
  }
 }
 function setUniverse(ids){universe=ids?new Set(ids):null;refresh()}
 function clear(){cancelPress();selected.clear();enabled=false;refresh()}
 function toggle(id){if(!id)return;enabled=true;if(selected.has(id))selected.delete(id);else selected.add(id);refresh()}
 function resetRow(p){if(!p?.row)return;p.row.classList.remove('swiping','swipe-right','swipe-left','swipe-ready');p.row.style.removeProperty('--swipe-x')}
 function cancelPress(){if(press){clearTimeout(press.timer);resetRow(press);press=null}}
 function setScope(next){if(next!==scope){scope=next;clear()}}
 function begin(target,id,x,y){
  const row=rowOf(target);if(!row||enabled||target.closest('.icon-btn,input,a'))return;
  cancelPress();const p={id:row.dataset.trackRow,row,pointer:id,x,y,timer:0,swipe:false,dx:0,started:performance.now()};
  p.timer=setTimeout(()=>{if(press!==p||!p.row.isConnected)return;press=null;suppressed={id:p.id,until:Date.now()+10000};toggle(p.id);try{navigator.vibrate?.(12)}catch{}},450);press=p;
 }
 function move(id,x,y,e){
  const p=press;if(!p||p.pointer!==id)return;
  const dx=x-p.x,dy=y-p.y;
  if(!p.swipe){
   if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)*.85){cancelPress();return}
   if(Math.hypot(dx,dy)>9)clearTimeout(p.timer);
   if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.2)return;
   if(!onSwipe){cancelPress();return}
   p.swipe=true;p.row.classList.add('swiping');
  }
  if(e.cancelable)e.preventDefault();
  p.dx=dx;const shift=Math.sign(dx)*Math.min(112,Math.abs(dx)*.92);
  p.row.style.setProperty('--swipe-x',shift+'px');p.row.classList.toggle('swipe-right',dx>0);p.row.classList.toggle('swipe-left',dx<0);p.row.classList.toggle('swipe-ready',Math.abs(dx)>=52);
 }
 function finish(id,apply,x){
  const p=press;
  if(p?.pointer===id){
   if(p.swipe&&Number.isFinite(x))p.dx=x-p.x;
   const action=apply&&p.swipe&&(Math.abs(p.dx)>=52||(Math.abs(p.dx)>=32&&performance.now()-p.started<260)),side=p.dx>0?'right':'left';
   if(p.swipe)suppressed={id:p.id,until:Date.now()+400};
   cancelPress();if(action){try{navigator.vibrate?.(12)}catch{};onSwipe(p.id,side)}
  }
  if(apply&&suppressed)suppressed.until=Date.now()+400
 }
 // Native touch events avoid lost pointer capture and let iOS scroll vertically
 // until the horizontal axis wins. Mouse/pen retain pointer support.
 root.addEventListener('touchstart',e=>{if(e.touches.length!==1){cancelPress();return}const t=e.changedTouches[0];begin(e.target,'t'+t.identifier,t.clientX,t.clientY)},{passive:true});
 document.addEventListener('touchmove',e=>{if(e.touches.length!==1){cancelPress();return}for(const t of e.changedTouches)move('t'+t.identifier,t.clientX,t.clientY,e)},{passive:false});
 for(const event of ['touchend','touchcancel'])document.addEventListener(event,e=>{for(const t of e.changedTouches)finish('t'+t.identifier,event==='touchend',t.clientX)},{passive:true});
 root.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.isPrimary===false||e.button!==0)return;begin(e.target,e.pointerId,e.clientX,e.clientY)},{passive:true});
 document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')move(e.pointerId,e.clientX,e.clientY,e)},{passive:false});
 for(const event of ['pointerup','pointercancel'])document.addEventListener(event,e=>{if(e.pointerType!=='touch')finish(e.pointerId,event==='pointerup',e.clientX)},true);
 root.addEventListener('scroll',cancelPress,{capture:true,passive:true});root.closest('.main')?.addEventListener('scroll',cancelPress,{passive:true});
 root.addEventListener('click',e=>{
  const row=rowOf(e.target);if(!row)return;const id=row.dataset.trackRow;
  if(suppressed?.id===id&&Date.now()<suppressed.until){suppressed=null;e.preventDefault();e.stopImmediatePropagation();return}
  if(enabled){e.preventDefault();e.stopImmediatePropagation();toggle(id)}
 },true);
 root.addEventListener('keydown',e=>{const row=rowOf(e.target);if(row&&e.key===' '&&(enabled||e.shiftKey)){e.preventDefault();e.stopPropagation();toggle(row.dataset.trackRow)}});
 bar.querySelector('[data-select-close]').addEventListener('click',clear);
 bar.querySelector('[data-select-all]').addEventListener('click',()=>{const ids=[...(universe||new Set(rows().map(r=>r.dataset.trackRow)))];if(ids.every(id=>selected.has(id)))clear();else{ids.forEach(id=>selected.add(id));enabled=true;refresh()}});
 bar.querySelector('[data-select-options]').addEventListener('click',()=>{if(selected.size)onOptions([...selected])});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&enabled&&!document.querySelector('dialog[open]'))clear()});
 return {refresh,paint,setUniverse,clear,setScope,active:()=>enabled,ids:()=>[...selected]};
}
