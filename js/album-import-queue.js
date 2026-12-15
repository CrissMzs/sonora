// The album plan is immutable once submitted; only its confirmed cursor advances.
export function albumImportPlan(rows,albumId){
 const missing=[...new Set((rows||[]).filter(x=>!x.local&&!x.pending).map(x=>x.remote?.id).filter(Boolean))];
 return !missing.length?null:missing.length<=5?{kind:'track',id:missing[0],album:albumId,queue:missing,index:0,failed:[]}:{kind:'album',id:albumId,album:albumId};
}
export function validAlbumQueue(task,validId){
 return Array.isArray(task?.queue)&&task.kind==='track'&&task.queue.length>=1&&task.queue.length<=5&&new Set(task.queue).size===task.queue.length&&task.queue.every(validId)&&Number.isInteger(task.index)&&task.index>=0&&task.index<task.queue.length&&task.id===task.queue[task.index]&&typeof task.queueKey==='string'&&task.queueKey.length>0&&Array.isArray(task.failed)&&task.failed.every(id=>task.queue.slice(0,task.index+1).includes(id));
}
export function settleAlbumTrack(task,receipt){
 if(!task?.queue||task.phase==='settled'||receipt?.id!==task.id||receipt?.queueKey!==task.queueKey||receipt?.kind!=='track'||!['confirmed','unavailable'].includes(receipt.outcome))return task;
 return {...task,phase:'settled',needsUser:false,failed:receipt.outcome==='unavailable'?[...new Set([...task.failed,task.id])]:task.failed};
}
export function nextAlbumTrack(task){
 if(task?.phase!=='settled'||!task.queue)return task;
 const index=task.index+1;
 return index>=task.queue.length?null:{...task,index,id:task.queue[index],phase:'preparing',needsUser:false};
}
export function albumQueueProgress(task,current){
 const total=task.queue.length,done=task.index+(task.phase==='settled'?1:0),fraction=task.phase==='settled'?0:Math.max(0,Math.min(100,Number(current?.percent)||0))/100;
 return {...current,phase:current?.phase||'bot',completed:done,total,percent:100*(done+fraction)/total};
}
