export const SESSION_GAP=30*60*1000;
const limit=120,maxEntries=500;
export function createListeningSessions(scope,{storage=globalThis.localStorage,now=Date.now,uuid=()=>crypto.randomUUID()}={}){
 let key=null,rows=[],lastWrite=0,dirty=false;
 function flush(){if(!dirty||!key)return;try{storage.setItem(key,JSON.stringify(rows));dirty=false;lastWrite=now()}catch{}}
 function ensure(){const next='noise.sessions.v1.'+encodeURIComponent(scope());if(next===key)return;flush();key=next;rows=[];dirty=false;lastWrite=0;try{const parsed=JSON.parse(storage.getItem(key)||'[]');if(Array.isArray(parsed))rows=parsed.filter(s=>typeof s.id==='string'&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&Array.isArray(s.entries)).slice(0,limit).map(s=>({...s,entries:s.entries.filter(e=>typeof e.id==='string'&&Number.isFinite(e.seconds)&&e.seconds>0).slice(0,maxEntries)}))}catch{}}
 function record(track,seconds,plays=0,entryKey=''){
  if(!track?.id||!Number.isFinite(seconds)||seconds<=0)return;ensure();const time=now();let s=rows[0];
  if(!s||time-s.end>=SESSION_GAP||time<s.end||s.entries.length>=maxEntries){s={id:uuid(),start:time-seconds*1000,end:time,entries:[]};rows.unshift(s);rows.length=Math.min(rows.length,limit)}
  let e=s.entries.at(-1);if(!e||e.id!==track.id||entryKey&&e.key!==entryKey||plays&&e.plays){e={id:track.id,key:entryKey,seconds:0,plays:0};s.entries.push(e)}
  e.seconds+=seconds;e.plays+=Number(plays)||0;s.end=time;dirty=true;if(time-lastWrite>=10000)flush();
 }
 return {record,flush(){ensure();flush()},list(){ensure();return rows},get(id){ensure();return rows.find(s=>s.id===id)||null}};
}
export function sessionSeconds(s){return (s?.entries||[]).reduce((n,e)=>n+e.seconds,0)}
