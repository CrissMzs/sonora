// Feed the existing two-slot manager gradually rather than enqueueing thousands of jobs.
export function createAutoDownloads({downloads,getTracks,getQuality,enabled,canRun,onChange=()=>{}}){
 const owned=new Set(),skipped=new Set();let timer=0,blocked=false;
 function schedule(){if(!enabled()||timer)return;timer=setTimeout(()=>{timer=0;fill()},120)}
 function fill(){
  if(!enabled()||blocked||!canRun()||!downloads.allowed())return;
  let slots=Math.max(0,6-downloads.active.size);if(!slots)return;
  for(const t of getTracks()){
   if(!slots)break;
   if(!t?.id||downloads.has(t.id)||downloads.active.has(t.id)||downloads.jobs.has(t.id)||skipped.has(t.id))continue;
   owned.add(t.id);slots--;
   downloads.add(t,getQuality()).then(()=>{},err=>{
    if(!enabled())return;
    if(/cancelada/i.test(err?.message||''))skipped.add(t.id);
    else blocked=true;
   }).finally(()=>{owned.delete(t.id);onChange();schedule()});
  }
  onChange();
 }
 function reset(){blocked=false;skipped.clear();schedule()}
 function stop(){clearTimeout(timer);timer=0;blocked=false;skipped.clear();for(const id of [...owned])downloads.cancelJob(id);onChange()}
 function skip(id){skipped.add(id)}
 return {schedule,reset,stop,skip,blocked:()=>blocked};
}
