// The album plan is immutable once submitted; only its confirmed cursor advances.
export function albumImportPlan(rows,albumId){
 const missing=[...new Set((rows||[]).filter(x=>!x.local&&!x.pending).map(x=>x.remote?.id).filter(Boolean))];
 return !missing.length?null:missing.length<=5?{kind:'track',id:missing[0],album:albumId,queue:missing,index:0,failed:[]}:{kind:'album',id:albumId,album:albumId};
}
export function validAlbumQueue(task,validId){
 return Array.isArray(task?.queue)&&task.kind==='track'&&task.queue.length>=1&&task.queue.length<=5&&new Set(task.queue).size===task.queue.length&&task.queue.every(validId)&&Number.isInteger(task.index)&&task.index>=0&&task.index<task.queue.length&&task.id===task.queue[task.index]&&typeof task.queueKey==='string'&&task.queueKey.length>0&&Array.isArray(task.failed)&&task.failed.every(id=>task.queue.slice(0,task.index+1).includes(id));
}
export function settleAlbumTrack(task,receipt){
 if(!task?.queue||task.phase==='settled'||receipt?.id!==task.id||receipt?.queueKey!==task.queueKey||receipt?.kind!=='track'||!['confirmed','unavailable','failed','partial'].includes(receipt.outcome))return task;
 return {...task,phase:'settled',needsUser:false,receipt,failed:receipt.outcome!=='confirmed'?[...new Set([...task.failed,task.id])]:task.failed};
}
export function nextAlbumTrack(task){
 if(task?.phase!=='settled'||!task.queue)return task;
 const index=task.index+1;
 return index>=task.queue.length?null:{...task,index,id:task.queue[index],phase:'preparing',needsUser:false,receipt:undefined};
}
export function albumQueueProgress(task,current){
 const total=task.queue.length,done=task.index+(task.phase==='settled'?1:0),fraction=task.phase==='settled'?0:Math.max(0,Math.min(100,Number(current?.percent)||0))/100;
 return {...current,phase:current?.phase||'bot',completed:done,total,percent:100*(done+fraction)/total};
}

// The journal and cursor are committed together. A failed item gets exactly one
// deferred pass, after the original pending work. Successes survive both passes.
export function emptyImportJournal(){return {deferred:[],uploaded:[],errors:[]}}
export function normalizeImportJournal(value,validTask){
 const j=value||{};return {deferred:Array.isArray(j.deferred)?j.deferred.filter(validTask):[],uploaded:Array.isArray(j.uploaded)?j.uploaded.filter(x=>x&&typeof x.title==='string'):[],errors:Array.isArray(j.errors)?j.errors.filter(x=>x&&typeof x.title==='string'):[]}
}
export function advanceImportJournal(task,pending,journal,makeKey){
 const r=task.receipt||{outcome:task.outcome||(task.queue&&!task.failed?.includes(task.id)?'confirmed':'unavailable')},j={deferred:[...journal.deferred],uploaded:[...journal.uploaded],errors:[...journal.errors]};
 const title=task.trackTitles?.[task.id]||task.title||task.id,artist=task.artist||'';
 const uploaded=Array.isArray(r.uploaded)?r.uploaded:[];
 for(const x of uploaded){const key=x.trackId||JSON.stringify([x.title,x.artist]);if(!j.uploaded.some(y=>(y.trackId||JSON.stringify([y.title,y.artist]))===key))j.uploaded.push({trackId:x.trackId||null,title:x.title||title,artist:x.artist||artist})}
 if(r.outcome!=='confirmed'){
  const errors=Array.isArray(r.errors)&&r.errors.length?r.errors:[{title,error:r.error||'No se pudo confirmar la importación'}];
  if(task.retryPass){for(const e of errors)j.errors.push({title:!e.title||e.title===task.id?title:e.title,artist:e.artist||artist,error:e.error||'No se pudo importar'})}
  else{const {queue,index,failed,receipt,outcome,...base}=task;j.deferred.push({...base,title,queueKey:makeKey(),retryPass:true,phase:'preparing',needsUser:false})}
 }
 let active=task.queue?nextAlbumTrack(task):null,rest=[...pending];
 if(!active&&rest.length)active=rest.shift();
 if(!active&&j.deferred.length){rest=j.deferred; j.deferred=[];active=rest.shift()}
 return {active,pending:rest,journal:j,finished:!active&&!rest.length&&!j.deferred.length};
}
