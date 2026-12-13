const dn=d=>Math.floor(Date.parse(d+'T00:00:00Z')/86400000);
const ds=n=>new Date(n*86400000).toISOString().slice(0,10);
export function listeningDays(rows){const map=new Map();for(const r of rows||[]){if(!Number.isFinite(dn(r.day))||!(Number(r.seconds)>0))continue;const d=map.get(r.day)||{day:r.day,seconds:0,plays:0,songs:new Map()};d.seconds+=Number(r.seconds);d.plays+=Number(r.plays)||0;const x=d.songs.get(r.id)||{id:r.id,name:r.title||'Sin título',artist:r.artist||'',seconds:0,plays:0};x.seconds+=Number(r.seconds);x.plays+=Number(r.plays)||0;d.songs.set(r.id,x);map.set(r.day,d)}return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day))}
export function streakTier(n){return n>50?'purple':n>10?'strong':n>=3?'lit':'off'}
export function listeningRecords(rows,today){const end=dn(today),days=listeningDays(rows).filter(d=>dn(d.day)<=end);let longest=0,chain=0,prev=null;for(const d of days){const n=dn(d.day);chain=prev!==null&&n===prev+1?chain+1:1;longest=Math.max(longest,chain);prev=n}const current=prev!==null&&end-prev<=1?chain:0,bestDay=[...days].sort((a,b)=>b.seconds-a.seconds||a.day.localeCompare(b.day))[0]||null,topDay=bestDay?[...bestDay.songs.values()].sort((a,b)=>b.seconds-a.seconds)[0]:null;let mostPlays=0,loop=null;for(const d of days)for(const s of d.songs.values())mostPlays=Math.max(mostPlays,s.plays);for(const r of rows||[])if(dn(r.day)<=end&&Number(r.seconds)>0&&Number(r.loopMax)>1&&(!loop||Number(r.loopMax)>loop.count))loop={id:r.id,name:r.title,artist:r.artist,count:Number(r.loopMax)};return {current,longest,bestDay,topDay,mostPlays,loop,activeDays:days.length,days}}
export function heatmapDays(rows,today,length=84){const map=new Map(listeningDays(rows).map(d=>[d.day,d.seconds])),end=dn(today);if(!Number.isFinite(end)||!Number.isInteger(length)||length<1)return [];return Array.from({length},(_,i)=>{const day=ds(end-length+1+i),seconds=map.get(day)||0;return {day,seconds,level:seconds===0?0:seconds<900?1:seconds<3600?2:seconds<10800?3:4}})}
// Align the rolling window to real Monday–Sunday calendar weeks; padding is
// outside the requested date range, not a day with zero listening.
export function heatmapCalendar(rows,today,length=84){
 const days=heatmapDays(rows,today,length);if(!days.length)return {cells:[],weeks:0};
 const leading=(new Date(days[0].day+'T00:00:00Z').getUTCDay()+6)%7;
 const weeks=Math.ceil((leading+days.length)/7),cells=Array.from({length:weeks*7},(_,i)=>days[i-leading]||null);
 return {cells,weeks}
}
export function forgottenTrack(tracks,rows,today,{minimumDays=30,random=Math.random}={}){const last=new Map(),end=dn(today);for(const r of rows||[])if(Number(r.seconds)>0&&dn(r.day)<=end&&(!last.has(r.id)||r.day>last.get(r.id)))last.set(r.id,r.day);const pool=tracks.filter(t=>last.has(t.id)&&end-dn(last.get(t.id))>=minimumDays).sort((a,b)=>last.get(a.id).localeCompare(last.get(b.id))).slice(0,30);return pool.length?pool[Math.min(pool.length-1,Math.floor(random()*pool.length))]:null}
export function musicalPersonality(s,r){if(!s.seconds)return {name:'Por descubrir',detail:'Escucha más música para conocer tu estilo.'};if((s.artists[0]?.seconds||0)/s.seconds>=.55)return {name:'Incondicional',detail:'Más de la mitad de tu tiempo incluye a tu artista favorito.'};if(s.songCount>=40&&s.artistCount>=15)return {name:'Explorador',detail:'Tu mes estuvo lleno de canciones y artistas distintos.'};if(s.plays>=Math.max(1,s.songCount)*3)return {name:'En repetición',detail:'Volviste a tus canciones favoritas una y otra vez.'};if(r.longest>=14)return {name:'Constante',detail:'La música fue parte de tu rutina durante semanas.'};return {name:'Ecléctico',detail:'Combinas distintos artistas y canciones a tu ritmo.'}}

const momentDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export function createMomentHistory(scope,storage=localStorage){
 let key='',data=new Map(),dirty=false;
 function flush(){if(!dirty||!key)return;try{storage.setItem(key,JSON.stringify([...data.values()]));dirty=false}catch{}}
 function ensure(){const next='noise.moments.v1.'+encodeURIComponent(scope());if(next===key)return;flush();key=next;data=new Map();dirty=false;try{for(const r of JSON.parse(storage.getItem(key)||'[]'))if(typeof r.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Number.isInteger(r.slot)&&r.slot>=0&&r.slot<=3&&r.seconds>0)data.set(JSON.stringify([r.day,r.slot,r.id]),r)}catch{}}
 function prune(now=new Date()){const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-59);const day=momentDay(cutoff);for(const [k,r] of data)if(r.day<day){data.delete(k);dirty=true}if(data.size>4000){const sorted=[...data].sort((a,b)=>a[1].day.localeCompare(b[1].day)||a[1].seconds-b[1].seconds);for(const [k] of sorted.slice(0,data.size-4000)){data.delete(k);dirty=true}}}
 return {record(id,day,slot,seconds){if(typeof id!=='string'||!Number.isInteger(slot)||slot<0||slot>3||!Number.isFinite(seconds)||seconds<=0)return;ensure();const k=JSON.stringify([day,slot,id]),r=data.get(k)||{id,day,slot,seconds:0};r.seconds+=seconds;data.set(k,r);dirty=true;if(data.size>4100)prune()},rows(){ensure();prune();return [...data.values()]},flush(){ensure();prune();flush()}}
}
export const MOMENT_PERIODS=Object.freeze([
 Object.freeze({id:'dawn',label:'Madrugada',greeting:'De madrugada',start:0,end:6}),
 Object.freeze({id:'morning',label:'Mañana',greeting:'Buenos días',start:6,end:12}),
 Object.freeze({id:'afternoon',label:'Tarde',greeting:'Buenas tardes',start:12,end:18}),
 Object.freeze({id:'night',label:'Noche',greeting:'Buenas noches',start:18,end:24})
]);
export function momentPeriod(hour){const h=Number(hour);return Number.isInteger(h)&&h>=0&&h<24?MOMENT_PERIODS[Math.floor(h/6)]:null}
export function momentSelection(tracks,daily,hourly,now=new Date()){
 const slot=Math.floor(now.getHours()/6),weekday=now.getDay(),label=MOMENT_PERIODS[slot].greeting,today=momentDay(now),cut=new Date(now);cut.setDate(cut.getDate()-59);const min=momentDay(cut),by=new Map(tracks.map(t=>[t.id,t]));
 const valid=r=>by.has(r.id)&&r.day>=min&&r.day<=today&&Number(r.seconds)>0;
 const hours=(hourly||[]).filter(r=>valid(r)&&r.slot===slot),days=(daily||[]).filter(valid),sameDay=days.filter(r=>new Date(r.day+'T12:00:00').getDay()===weekday);
 const enough=(rows,n)=>new Set(rows.map(r=>r.day)).size>=n&&rows.reduce((s,r)=>s+Number(r.seconds),0)>=300;
 const source=enough(hours,3)?'hour':enough(sameDay,2)?'weekday':days.length?'general':'none',rows=source==='hour'?hours:source==='weekday'?sameDay:days,scores=new Map();
 for(const r of rows){const age=Math.max(0,(Date.parse(today+'T00:00:00Z')-Date.parse(r.day+'T00:00:00Z'))/86400000),weight=1/(1+age/30);scores.set(r.id,(scores.get(r.id)||0)+Number(r.seconds)*weight)}
 const selected=[...scores].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([id])=>by.get(id));
 return {label,source,tracks:selected}
}
