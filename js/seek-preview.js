// Native sliders preview locally while held; only a release commits audio.
export function createSeekPreview({identity,duration,commit,paint,schedule=fn=>setTimeout(fn,0),unschedule=clearTimeout}){
 let active=null,timer=null,last=null;
 const value=el=>Math.max(0,Math.min(1,(Number(el.value)||0)/1000));
 const valid=s=>s&&!s.invalid&&s.key===identity()&&Number.isFinite(duration())&&duration()>0;
 function clear(){if(timer!==null){unschedule(timer);timer=null}active=null}
 function cancel(el=null){if(!active||(el&&active.el!==el))return;last={el:active.el,key:identity(),ratio:null};clear();paint()}
 function begin(el,kind,id){
  if(!identity()||!Number.isFinite(duration())||duration()<=0||el.disabled)return;
  if(active&&active.el===el&&active.kind===kind&&active.id===id)return;
  clear();last=null;active={el,kind,id,key:identity(),ratio:value(el),changed:false,released:false};
 }
 function input(el){
  if(!active||active.el!==el){begin(el,'native',null)}
  if(!valid(active)){if(active)active.invalid=true;paint();return}
  active.ratio=value(el);active.changed=true;paint();
 }
 function finish(el){
  if(!active||active.el!==el)return;
  const s=active,ratio=s.ratio;clear();
  if(valid(s)&&s.changed){last={el,key:s.key,ratio};commit(ratio*duration());paint()}else{last={el,key:identity(),ratio:null};paint()}
 }
 function release(kind,id){
  if(!active||active.kind!==kind||active.id!==id)return;
  active.released=true;const s=active;
  if(timer!==null)unschedule(timer);
  timer=schedule(()=>{timer=null;if(active===s)finish(s.el)});
 }
 function change(el){
  if(active&&active.el===el){
   if(!valid(active)){active.invalid=true;if(active.released||active.kind==='native')finish(el);else paint();return}
   active.ratio=value(el);active.changed=true;
   if(active.kind==='native'||active.released)finish(el);else paint();
   return;
  }
  const ratio=value(el),key=identity();
  if(last?.el===el&&last.key===key&&(last.ratio===null||last.ratio===ratio)){last=null;paint();return}
  if(key&&Number.isFinite(duration())&&duration()>0&&!el.disabled){last={el,key,ratio};commit(ratio*duration());paint()}
 }
 function preview(){
  if(active&&!valid(active)){active.invalid=true;return null}
  return active?.ratio??null;
 }
 function cancelIf(kind,id){if(active?.kind===kind&&active.id===id)cancel()}
 return {begin,input,change,release,cancel,cancelIf,preview};
}
export function bindSeekControls(root,controller){
 const slider=e=>e.target?.matches?.('input.seek[type="range"]')?e.target:null;
 const keys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown']);
 root.addEventListener('pointerdown',e=>{const el=slider(e);if(el&&e.isPrimary&&e.button===0)controller.begin(el,'pointer',e.pointerId)},true);
 root.addEventListener('pointerup',e=>controller.release('pointer',e.pointerId),true);
 root.addEventListener('pointercancel',e=>controller.cancelIf('pointer',e.pointerId),true);
 root.addEventListener('keydown',e=>{const el=slider(e);if(el&&keys.has(e.key))controller.begin(el,'key',e.key)},true);
 root.addEventListener('keyup',e=>{if(keys.has(e.key))controller.release('key',e.key)},true);
 root.addEventListener('input',e=>{const el=slider(e);if(el)controller.input(el)},true);
 root.addEventListener('change',e=>{const el=slider(e);if(el)controller.change(el)},true);
 root.addEventListener('focusout',e=>{const el=slider(e);if(el)controller.cancel(el)},true);
 root.addEventListener('visibilitychange',()=>{if(root.visibilityState==='hidden')controller.cancel()});
 root.defaultView?.addEventListener('pagehide',()=>controller.cancel());
 root.defaultView?.addEventListener('blur',()=>controller.cancel());
}
