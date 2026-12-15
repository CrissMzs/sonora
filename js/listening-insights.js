const dn=d=>Math.floor(Date.parse(d+'T00:00:00Z')/86400000);
const ds=n=>new Date(n*86400000).toISOString().slice(0,10);
export function listeningDays(rows){const map=new Map();for(const r of rows||[]){if(!Number.isFinite(dn(r.day))||!(Number(r.seconds)>0))continue;const d=map.get(r.day)||{day:r.day,seconds:0,plays:0,songs:new Map()};d.seconds+=Number(r.seconds);d.plays+=Number(r.plays)||0;const x=d.songs.get(r.id)||{id:r.id,name:r.title||'Sin título',artist:r.artist||'',seconds:0,plays:0};x.seconds+=Number(r.seconds);x.plays+=Number(r.plays)||0;d.songs.set(r.id,x);map.set(r.day,d)}return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day))}
export function streakTier(n){return n>50?'purple':n>10?'strong':n>=3?'lit':'off'}
export function listeningRecords(rows,today){const end=dn(today),days=listeningDays(rows).filter(d=>dn(d.day)<=end);let longest=0,chain=0,prev=null;for(const d of days){const n=dn(d.day);chain=prev!==null&&n===prev+1?chain+1:1;longest=Math.max(longest,chain);prev=n}const current=prev!==null&&end-prev<=1?chain:0,bestDay=[...days].sort((a,b)=>b.seconds-a.seconds||a.day.localeCompare(b.day))[0]||null,topDay=bestDay?[...bestDay.songs.values()].sort((a,b)=>b.seconds-a.seconds)[0]:null;let mostPlays=0,loop=null;for(const d of days)for(const s of d.songs.values())mostPlays=Math.max(mostPlays,s.plays);for(const r of rows||[])if(dn(r.day)<=end&&Number(r.seconds)>0&&Number(r.loopMax)>1&&(!loop||Number(r.loopMax)>loop.count))loop={id:r.id,name:r.title,artist:r.artist,count:Number(r.loopMax)};return {current,longest,bestDay,topDay,mostPlays,loop,activeDays:days.length,days}}
// Scale each calendar month against that user's actual peak listening day.
export function heatmapDays(rows,today,length=84){
 const end=dn(today);if(!Number.isFinite(end)||!Number.isInteger(length)||length<1)return [];
 const map=new Map(),peaks=new Map();
 for(const d of listeningDays(rows)){if(d.day>today)continue;map.set(d.day,d.seconds);const month=d.day.slice(0,7);peaks.set(month,Math.max(peaks.get(month)||0,d.seconds))}
 return Array.from({length},(_,i)=>{const day=ds(end-length+1+i),seconds=map.get(day)||0,peak=peaks.get(day.slice(0,7))||0,ratio=peak?Math.min(1,seconds/peak):0;return {day,seconds,peak,ratio,level:seconds>0?Math.max(1,Math.ceil(ratio*4)):0}});
}
// Align the rolling window to real Monday–Sunday calendar weeks.
export function heatmapCalendar(rows,today,length=84){
 const days=heatmapDays(rows,today,length);if(!days.length)return {cells:[],weeks:0,peak:0};
 const leading=(new Date(days[0].day+'T00:00:00Z').getUTCDay()+6)%7;
 const weeks=Math.ceil((leading+days.length)/7),cells=Array.from({length:weeks*7},(_,i)=>days[i-leading]||null);
 return {cells,weeks,peak:days.at(-1)?.peak||0}
}
export function forgottenTrack(tracks,rows,today,{minimumDays=30,random=Math.random}={}){const last=new Map(),end=dn(today);for(const r of rows||[])if(Number(r.seconds)>0&&dn(r.day)<=end&&(!last.has(r.id)||r.day>last.get(r.id)))last.set(r.id,r.day);const pool=tracks.filter(t=>last.has(t.id)&&end-dn(last.get(t.id))>=minimumDays).sort((a,b)=>last.get(a.id).localeCompare(last.get(b.id))).slice(0,30);return pool.length?pool[Math.min(pool.length-1,Math.floor(random()*pool.length))]:null}
export function musicalPersonality(s,r){if(!s.seconds)return {name:'Por descubrir',detail:'Escucha más música para conocer tu estilo.'};if((s.artists[0]?.seconds||0)/s.seconds>=.55)return {name:'Incondicional',detail:'Más de la mitad de tu tiempo incluye a tu artista favorito.'};if(s.songCount>=40&&s.artistCount>=15)return {name:'Explorador',detail:'Tu mes estuvo lleno de canciones y artistas distintos.'};if(s.plays>=Math.max(1,s.songCount)*3)return {name:'En repetición',detail:'Volviste a tus canciones favoritas una y otra vez.'};if(r.longest>=14)return {name:'Constante',detail:'La música fue parte de tu rutina durante semanas.'};return {name:'Ecléctico',detail:'Combinas distintos artistas y canciones a tu ritmo.'}}

const momentDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// Local first: per-installation cumulative counters, plus a cached aggregate
// from other devices. Retrying a batch never adds the same seconds twice.
export function createMomentHistory(scope,storage=localStorage,{remoteSync=null,canSync=()=>false,onChange=()=>{},now=()=>new Date(),uuid=()=>crypto.randomUUID()}={}){
 let key='',device='',data=new Map(),remote=new Map(),acked=new Map(),dirty=false,flight=null,lastSync=0;
 const rowKey=r=>JSON.stringify([r.day,r.slot,r.id]);
 function clean(r,limit=86400){if(!r||typeof r.id!=='string'||!r.id.length||r.id.length>150||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isInteger(r.slot)||r.slot<0||r.slot>3||!Number.isFinite(r.seconds)||r.seconds<=0)return null;return {id:r.id,day:r.day,slot:r.slot,seconds:Math.min(limit,r.seconds)}}
 function mapRows(rows,limit=86400){const m=new Map();for(const raw of Array.isArray(rows)?rows:[]){const r=clean(raw,limit);if(r){const k=rowKey(r);if(!m.has(k)||m.get(k).seconds<r.seconds)m.set(k,r)}}return m}
 function persist(){if(!key)return false;if(!dirty)return true;try{storage.setItem(key,JSON.stringify({device,local:[...data.values()],remote:[...remote.values()],acked:[...acked]}));dirty=false;return true}catch{return false}}
 function cancel(){flight?.controller.abort();flight=null}
 function ensure(){
  const suffix=encodeURIComponent(scope()),next='noise.moments.v2.'+suffix;if(next===key)return;
  persist();cancel();key=next;device='';data=new Map();remote=new Map();acked=new Map();lastSync=0;dirty=false;
  try{const saved=JSON.parse(storage.getItem(key)||'null');if(saved&&typeof saved.device==='string'&&/^[a-f0-9-]{36}$/i.test(saved.device)){
   device=saved.device;data=mapRows(saved.local);remote=mapRows(saved.remote,Number.MAX_SAFE_INTEGER);acked=new Map((Array.isArray(saved.acked)?saved.acked:[]).filter(v=>Array.isArray(v)&&typeof v[0]==='string'&&Number.isFinite(v[1])));
  }else{data=mapRows(JSON.parse(storage.getItem('noise.moments.v1.'+suffix)||'[]'))}}catch{}
  if(!device){device=uuid();dirty=true}
 }
 function prune(clock=now()){const cutoff=new Date(clock);cutoff.setDate(cutoff.getDate()-59);const day=momentDay(cutoff);for(const map of [data,remote]){
  for(const [k,r] of map)if(r.day<day){map.delete(k);if(map===data)acked.delete(k);dirty=true}
  if(map.size>4000){const sorted=[...map].sort((a,b)=>a[1].day.localeCompare(b[1].day)||a[1].seconds-b[1].seconds);for(const [k] of sorted.slice(0,map.size-4000)){map.delete(k);if(map===data)acked.delete(k);dirty=true}}
 }}
 function rows(){ensure();prune();const merged=new Map(remote);for(const [k,r] of data)merged.set(k,{...r,seconds:r.seconds+(remote.get(k)?.seconds||0)});return [...merged.values()]}
 async function sync({force=false}={}){
  if(!remoteSync||!canSync())return false;
  ensure();prune();if(flight)return flight.promise;
  const sent=[...data].filter(([k,r])=>r.seconds>(acked.get(k)||0)).map(([,r])=>({...r}));
  if(!force&&!sent.length&&lastSync)return true;
  // Persist identity and pending local counters before sending any request.
  if(!persist())return false;
  const controller=new AbortController(),task={controller,promise:null},myKey=key,myDevice=device;
  flight=task;task.promise=Promise.resolve().then(async()=>{
   try{if(controller.signal.aborted||!canSync())return false;const result=await remoteSync(myDevice,sent,controller.signal);
    if(controller.signal.aborted||flight!==task||key!==myKey||'noise.moments.v2.'+encodeURIComponent(scope())!==myKey||!canSync())return false;
    if(!Array.isArray(result))throw Error('Invalid Moments response');
    remote=mapRows(result,Number.MAX_SAFE_INTEGER);
    for(const r of sent){const k=rowKey(r);if(data.has(k))acked.set(k,Math.max(acked.get(k)||0,r.seconds))}
    lastSync=Date.now();dirty=true;prune();persist();onChange();return true;
   }catch{return false}finally{if(flight===task)flight=null}
  });return task.promise;
 }
 return {record(id,day,slot,seconds){const row=clean({id,day,slot,seconds});if(!row)return;ensure();const k=rowKey(row),r=data.get(k)||{...row,seconds:0};r.seconds=Math.min(86400,r.seconds+row.seconds);data.set(k,r);dirty=true;if(data.size>4100)prune()},rows,flush(){ensure();prune();return persist()},sync,cancel,lastSync:()=>lastSync}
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
