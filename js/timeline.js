// Local-only slider preview: the OS Media Session never uses this state.
export function bindTimeline(root,{identity,duration,commit,paint}){
 let active=null,last=null;
 const slider=e=>e.target?.matches?.('input.seek[type="range"]')?e.target:null;
 const ratio=el=>Math.max(0,Math.min(1,Number(el.value)/1000||0));
 const keys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown']);
 const valid=()=>active&&active.key===identity()&&duration()>0;
 function begin(el,kind,id){if(!el||el.disabled||!identity()||!(duration()>0))return;if(active?.el===el&&active.kind===kind&&active.id===id)return;active={el,kind,id,key:identity(),value:ratio(el),changed:false};last=null}
 function finish(){if(!active)return;const s=active,ok=valid();active=null;last={el:s.el,key:identity(),value:s.value,cancelled:!ok||!s.changed};if(ok&&s.changed)commit(s.value*duration());paint()}
 function cancel(){if(!active)return;last={el:active.el,key:identity(),cancelled:true};active=null;paint()}
 root.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)begin(slider(e),'pointer',e.pointerId)},true);
 root.addEventListener('pointerup',e=>{if(active?.kind==='pointer'&&active.id===e.pointerId)finish()},true);
 root.addEventListener('pointercancel',e=>{if(active?.kind==='pointer'&&active.id===e.pointerId)cancel()},true);
 root.addEventListener('keydown',e=>{if(keys.has(e.key))begin(slider(e),'key',e.key)},true);
 root.addEventListener('keyup',e=>{if(active?.kind==='key'&&active.id===e.key)finish()},true);
 root.addEventListener('input',e=>{const el=slider(e);if(!el)return;if(!active||active.el!==el)begin(el,'native',null);if(valid()){active.value=ratio(el);active.changed=true;paint()}},true);
 root.addEventListener('change',e=>{const el=slider(e);if(!el)return;if(active?.el===el){if(valid()){active.value=ratio(el);active.changed=true;if(active.kind==='native')finish()}else cancel();return}if(last?.el===el&&last.key===identity()&&(last.cancelled||last.value===ratio(el))){last=null;return}if(identity()&&duration()>0&&!el.disabled){commit(ratio(el)*duration());paint()}},true);
 root.addEventListener('focusout',e=>{if(active?.el===slider(e))cancel()},true);
 root.addEventListener('visibilitychange',()=>{if(root.hidden)cancel()});
 return {preview:()=>valid()?active.value:null,cancel};
}
