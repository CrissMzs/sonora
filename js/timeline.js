// A gesture previews locally; only a completed gesture commits a real seek.
export function bindTimeline(root,{identity,duration,commit,paint,onPreview=()=>{}}){
 let active=null,last=null;
 const slider=e=>e.target?.matches?.('input.seek[type="range"]')?e.target:null;
 const ratio=el=>Math.max(0,Math.min(1,Number(el.value)/1000||0));
 const keys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown']);
 const valid=()=>active&&active.key===identity()&&duration()>0;
 function begin(el,kind,id){if(!el||el.disabled||!identity()||!(duration()>0))return;if(active?.el===el)return;if(active)cancel();active={el,kind,id,key:identity(),value:ratio(el),initial:ratio(el),changed:false};last=null}
 function finish(){if(!active)return;const s=active,ok=valid();if(ok){s.value=ratio(s.el);s.changed=s.changed||s.value!==s.initial}active=null;last={el:s.el,key:s.key,value:s.value};try{if(ok&&s.changed)commit(s.value*duration())}finally{onPreview(false);paint()}}
 function cancel(){if(!active)return;last={el:active.el,key:active.key,value:active.value};active=null;onPreview(false);paint()}
 root.addEventListener('pointerdown',e=>{if(e.isPrimary!==false&&e.button===0)begin(slider(e),'pointer',e.pointerId)},true);
 root.addEventListener('pointerup',e=>{if(active?.kind==='pointer'&&active.id===e.pointerId)finish()},true);
 root.addEventListener('pointercancel',e=>{if(active?.kind==='pointer'&&active.id===e.pointerId)cancel()},true);
 root.addEventListener('touchstart',e=>{if(!active&&e.touches.length===1)begin(slider(e),'touch',e.changedTouches[0]?.identifier)},{capture:true,passive:true});
 root.addEventListener('touchend',e=>{if(active?.kind==='touch'&&Array.from(e.changedTouches).some(t=>t.identifier===active.id))finish()},{capture:true,passive:true});
 root.addEventListener('touchcancel',()=>{if(active?.kind==='touch')cancel()},true);
 root.addEventListener('keydown',e=>{if(keys.has(e.key))begin(slider(e),'key',e.key)},true);
 root.addEventListener('keyup',e=>{if(active?.kind==='key'&&active.id===e.key)finish()},true);
 root.addEventListener('input',e=>{const el=slider(e);if(!el)return;if(!active||active.el!==el)begin(el,'native',null);if(valid()){active.value=ratio(el);active.changed=active.changed||active.value!==active.initial;if(active.changed)onPreview(true);paint()}},true);
 root.addEventListener('change',e=>{const el=slider(e);if(!el)return;if(active?.el===el){if(valid()){active.value=ratio(el);active.changed=true;if(active.kind==='native')finish()}else cancel();return}if(last?.el===el){last=null;return}if(identity()&&duration()>0&&!el.disabled){commit(ratio(el)*duration());paint()}},true);
 root.addEventListener('focusout',e=>{if(active?.el===slider(e)&&!['pointer','touch'].includes(active.kind))cancel()},true);
 root.addEventListener('visibilitychange',()=>{if(root.hidden)cancel()});
 return {preview:()=>valid()?active.value:null,isEditing:el=>!!valid()&&active.el===el,cancel};
}
