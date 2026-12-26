// Explicit per-installation opt-ins, never part of a playlist's synced metadata.
export const playlistAutoKey=id=>typeof id==='string'&&id.length?'playlist:'+id:'';
export function localAutoRules(root,scope){
 const rows=root&&typeof root==='object'&&!Array.isArray(root)?root[scope]:null;
 return Array.isArray(rows)?rows.filter(x=>typeof x==='string'):[];
}
export function setLocalAutoRule(root,scope,key,active){
 const rules=new Set(localAutoRules(root,scope));
 if(active)rules.add(key);else rules.delete(key);
 return {...root,[scope]:[...rules]};
}
export function withoutPlaylistAuto(p){
 if(!Object.hasOwn(p,'auto'))return p;
 const {auto,...rest}=p;return rest;
}
// Feed the existing two-slot manager gradually rather than enqueueing thousands of jobs.
export function createAutoDownloads({downloads,getTracks,getQuality,enabled,canRun,onChange=()=>{}}){
 const owned=new Set(),skipped=new Set(),released=new Set();let timer=0,blocked=false;
 function schedule(){if(!enabled()||timer)return;timer=setTimeout(()=>{timer=0;fill()},120)}
 function reconcile(){if(!owned.size)return;const wanted=new Set((enabled()?getTracks():[]).map(t=>t.id));for(const id of owned)if(!wanted.has(id)&&!released.has(id)){released.add(id);downloads.cancelJob(id)}return wanted}
 function fill(){
  reconcile();if(!enabled()||!canRun())return;if(blocked||!downloads.allowed())return;
  let slots=Math.max(0,6-downloads.active.size);if(!slots)return;
  for(const t of getTracks()){
   if(!slots)break;
   if(!t?.id||downloads.has(t.id)||downloads.active.has(t.id)||downloads.jobs.has(t.id)||skipped.has(t.id))continue;
   owned.add(t.id);slots--;
   downloads.add(t,getQuality()).then(()=>{},err=>{
    if(!enabled()||released.has(t.id))return;
    if(/cancelada/i.test(err?.message||''))skipped.add(t.id);
    else blocked=true;
   }).finally(()=>{owned.delete(t.id);released.delete(t.id);onChange();schedule()});
  }
  onChange();
 }
 function reset(){blocked=false;skipped.clear();reconcile();schedule()}
 function stop(){clearTimeout(timer);timer=0;blocked=false;skipped.clear();for(const id of [...owned]){released.add(id);downloads.cancelJob(id)}onChange()}
 function skip(id){skipped.add(id)}
 return {schedule,reset,stop,skip,reconcile,owns:id=>owned.has(id),blocked:()=>blocked};
}
