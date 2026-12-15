export const SESSION_REVEAL_HOUR=20;
const limit=120;
export function sessionDay(time){const d=new Date(time);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
export function sessionVisible(day,time=Date.now()){const today=sessionDay(time);return day<today||day===today&&new Date(time).getHours()>=SESSION_REVEAL_HOUR}
export function createListeningSessions(scope,{storage=globalThis.localStorage,now=Date.now}={}){
 let key=null,rows=[],lastWrite=0,dirty=false;
 function flush(){if(!dirty||!key)return;try{storage.setItem(key,JSON.stringify(rows));dirty=false;lastWrite=now()}catch{}}
 function ensure(){
  const next='noise.sessions.v1.'+encodeURIComponent(scope());if(next===key)return;
  flush();key=next;rows=[];dirty=false;lastWrite=0;
  try{
   const parsed=JSON.parse(storage.getItem(key)||'[]');if(!Array.isArray(parsed))return;
   const byDay=new Map();
   for(const s of parsed.filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&Array.isArray(s.entries)).sort((a,b)=>a.start-b.start)){
    const day=/^\d{4}-\d{2}-\d{2}$/.test(s.day||'')?s.day:sessionDay(s.start);
    const entries=s.entries.filter(e=>typeof e.id==='string'&&Number.isFinite(e.seconds)&&e.seconds>0);if(!entries.length)continue;
    let d=byDay.get(day);if(!d)byDay.set(day,d={id:day,day,start:s.start,end:s.end,entries:[],aliases:[]});
    d.start=Math.min(d.start,s.start);d.end=Math.max(d.end,s.end);d.entries.push(...entries);
    for(const alias of [s.id,...(Array.isArray(s.aliases)?s.aliases:[])])if(typeof alias==='string'&&alias!==day&&!d.aliases.includes(alias))d.aliases.push(alias);
   }
   rows=[...byDay.values()].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,limit);
   dirty=JSON.stringify(rows)!==JSON.stringify(parsed);flush();
  }catch{}
 }
 function record(track,seconds,plays=0,entryKey='',day=sessionDay(now())){
  if(!track?.id||!Number.isFinite(seconds)||seconds<=0||!/^\d{4}-\d{2}-\d{2}$/.test(day))return;
  ensure();const time=now();let s=rows.find(r=>r.day===day);
  if(!s){s={id:day,day,start:time-seconds*1000,end:time,entries:[],aliases:[]};rows.push(s);rows.sort((a,b)=>b.day.localeCompare(a.day));rows.length=Math.min(rows.length,limit)}
  const e=s.entries.at(-1);
  if(!e||e.id!==track.id||entryKey&&e.key!==entryKey||plays&&e.plays)s.entries.push({id:track.id,key:entryKey,seconds,plays:Number(plays)||0});
  else{e.seconds+=seconds;e.plays+=Number(plays)||0}
  s.end=Math.max(s.end,time);dirty=true;if(time-lastWrite>=10000)flush();
 }
 function visible(){ensure();const time=now();return rows.filter(s=>sessionVisible(s.day,time))}
 return {record,flush(){ensure();flush()},list:visible,get(id){return visible().find(s=>s.id===id||s.aliases.includes(id))||null}};
}
export function sessionSeconds(s){return (s?.entries||[]).reduce((n,e)=>n+e.seconds,0)}
