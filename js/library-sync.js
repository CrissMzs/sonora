import {withoutPlaylistAuto} from './auto-downloads.js';
import {getWrappedJournal,putWrappedJournal} from './database.js';
import {statsCutoff,retainStats} from './wrapped-calendar.js';
import {mergePlaylistVisibility} from './playlist-visibility.js';
import {playlistOrder,mergePlaylistOrder,withPlaylistOrder,normalizePlaylistPins} from './playlist-library-order.js';
import * as cloud from './cloud.js';import {artistNames,artistText,nameKey,preferredName,canonicalNames,canonicalArtists} from './music-metadata.js';
import {trackGenres} from './library-index.js';
import {musicGenreKeys} from './music-discovery.js';
const copy=v=>JSON.parse(JSON.stringify(v));
const statGenres=t=>trackGenres(t).slice(0,8);
const dnaFields=['completed','skipped','partial','removedLikes'];
const dnaCount=v=>Math.max(0,Math.min(86400,Math.floor(Number(v)||0)));
const dnaMerge=(a,b)=>Object.fromEntries(dnaFields.filter(k=>a?.[k]!=null||b?.[k]!=null).map(k=>[k,Math.max(dnaCount(a?.[k]),dnaCount(b?.[k]))]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const blank=()=>({playlists:[],favorites:[]});
const list=v=>Array.isArray(v)?v:[];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const index=rows=>new Map(list(rows).filter(p=>p&&typeof p.id==='string').map(p=>[p.id,p]));
const bookmarkRows=rows=>[...index(rows).values()].filter(b=>typeof b.track==='string'&&b.track.length>0&&b.track.length<=150&&b.id.length>0&&b.id.length<=150&&Number.isFinite(b.time)&&b.time>=0&&typeof b.label==='string').map(b=>({id:b.id,track:b.track,time:b.time,label:b.label.slice(0,80),created:Math.max(0,Number(b.created)||0)})).sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));
const normalized=v=>({playlists:normalizePlaylistPins([...index(v?.playlists).values()].map(withoutPlaylistAuto)),favorites:[...new Set(list(v?.favorites).filter(x=>typeof x==='string'))],...(own(v||{},'bookmarks')?{bookmarks:bookmarkRows(v.bookmarks)}:{})});
const storageKey=uid=>'sonora.sync.v2.'+uid;
const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
const safeId=v=>typeof v==='string'&&v.length>0&&v.length<=150;
function changes(before,after){
 const out=[],a=index(before.playlists),b=index(after.playlists);
 for(const id of new Set([...a.keys(),...b.keys()])){
  const before=a.get(id),after=b.get(id);if(same(before,after))continue;
  if(before&&after){const {libraryOrder:x,...old}=before,{libraryOrder:y,...next}=after;
   if(same(old,next)){out.push({kind:'o',id,value:playlistOrder(after)});continue}
   const {mix:oldMix,...oldFields}=old,{mix:newMix,...newFields}=next;
   if(newMix&&same(oldFields,newFields)&&same(x,y)){
    const pairs={};for(const key of new Set([...Object.keys(oldMix?.pairs||{}),...Object.keys(newMix.pairs||{})]))if(!same(oldMix?.pairs?.[key],newMix.pairs?.[key]))pairs[key]=newMix.pairs?.[key]??null;
    const value={pairs,...(oldMix?.enabled!==newMix.enabled?{enabled:newMix.enabled}:{})};
    out.push({kind:'m',id,value});continue
   }}
  out.push({kind:'p',id,value:after||null});
 }
 const x=new Set(before.favorites),y=new Set(after.favorites);
 for(const id of new Set([...x,...y]))if(x.has(id)!==y.has(id))out.push({kind:'f',id,value:y.has(id)});
  const bm=index(before.bookmarks),am=index(after.bookmarks);
 for(const id of new Set([...bm.keys(),...am.keys()]))if(!same(bm.get(id),am.get(id)))out.push({kind:'b',id,value:am.get(id)||null});
 return out;
}
function apply(base,ops){
 const p=index(base.playlists),f=new Set(base.favorites),b=index(base.bookmarks);
 for(const op of ops){
  if(op.kind==='p'){if(op.seed&&p.has(op.id))continue;if(op.value)p.set(op.id,withPlaylistOrder(mergePlaylistVisibility(p.get(op.id),withoutPlaylistAuto(op.value)),mergePlaylistOrder(p.get(op.id),op.value)));else p.delete(op.id)}
  if(op.kind==='m'&&p.has(op.id)){
   const old=p.get(op.id),mix=old.mix||{enabled:false,pairs:{}},pairs={...mix.pairs};
   for(const [key,value] of Object.entries(op.value.pairs||{})){if(value===null)delete pairs[key];else pairs[key]=value}
   p.set(op.id,{...old,mix:{...mix,...op.value,pairs}})
  }
  if(op.kind==='o'&&p.has(op.id)){const old=p.get(op.id);p.set(op.id,withPlaylistOrder(old,mergePlaylistOrder(old,{libraryOrder:op.value})))}
  if(op.kind==='f'){if(op.value)f.add(op.id);else f.delete(op.id)}
  if(op.kind==='b'){if(op.seed&&b.has(op.id))continue;if(op.value)b.set(op.id,op.value);else b.delete(op.id)}
 }
 return {playlists:normalizePlaylistPins([...p.values()].map(withoutPlaylistAuto)),favorites:[...f],...(own(base,'bookmarks')||ops.some(op=>op.kind==='b')?{bookmarks:bookmarkRows([...b.values()])}:{})};
}
// Each device owns its counters; taking maxima is idempotent on retries.
export function mergeStats(a,b){
 const m=new Map();
 for(const row of [...list(a),...list(b)]){
  if(!row||!safeId(row.device)||!safeId(row.id)||!/^\d{4}-\d{2}-\d{2}$/.test(row.day||''))continue;
  const key=JSON.stringify([row.device,row.day,row.id]),old=m.get(key);
  const genres=statGenres(row);const seconds=Math.max(0,Math.min(86400,Number(row.seconds)||0)),local=Math.max(0,Math.min(seconds,Number(row.local)||0)),plays=Math.max(0,Math.min(86400,Math.floor(Number(row.plays)||0)));
  m.set(key,{device:row.device,day:row.day,id:row.id,title:String(row.title||'Sin título').slice(0,120),artist:String(row.artist||'Desconocido').slice(0,120),...(Array.isArray(row.artists)&&row.artists.length?{artists:artistNames(row)}:old?.artists?{artists:old.artists}:{}),...(genres.length?{genres}:old?.genres?.length?{genres:old.genres}:{}),...dnaMerge(old,row),seconds:Math.max(old?.seconds||0,seconds),local:Math.max(old?.local||0,local),plays:Math.max(old?.plays||0,plays),...((Number(old?.loopMax)>0||Number(row.loopMax)>0)?{loopMax:Math.min(86400,Math.max(0,Math.floor(Number(old?.loopMax)||0),Math.floor(Number(row.loopMax)||0)))}:{})});
 }
 return [...m.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.device.localeCompare(b.device)||a.id.localeCompare(b.id));
}
export function dayKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
export function summarize(rows,period='week',now=new Date()){
 const days=period==='today'?1:period==='month'?30:7;
 const dates=Array.from({length:days},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()-days+1+i);return dayKey(d)});
 const allowed=new Set(dates),filtered=rows.filter(r=>period==='all'||allowed.has(r.day)),artists=new Map(),songs=new Map(),genres=new Map(),daily=new Map(dates.map(d=>[d,0]));
 let seconds=0,local=0,plays=0;const labels=canonicalNames(rows);
 for(const r of filtered){if(r.seconds<=0)continue;seconds+=r.seconds;local+=r.local;plays+=r.plays;daily.set(r.day,(daily.get(r.day)||0)+r.seconds);for(const name of canonicalArtists(r,labels)){const key=nameKey(name),artist=artists.get(key)||{name,seconds:0,plays:0};artist.name=preferredName(artist.name,name);artist.seconds+=r.seconds;artist.plays+=r.plays;artists.set(key,artist)}const countedGenres=new Set();for(const name of statGenres(r)){const key=musicGenreKeys({genres:[name]})[0];if(!key||countedGenres.has(key))continue;countedGenres.add(key);const g=genres.get(key)||{name,seconds:0,plays:0};g.seconds+=r.seconds;g.plays+=r.plays;genres.set(key,g)}const song=songs.get(r.id)||{id:r.id,name:r.title,artist:canonicalArtists(r,labels).join(', '),seconds:0,plays:0};song.seconds+=r.seconds;song.plays+=r.plays;songs.set(r.id,song)}
 const rank=m=>[...m.values()].sort((a,b)=>b.seconds-a.seconds||b.plays-a.plays).slice(0,10);
 return {seconds,local,plays,artists:artists.size,offline:seconds?Math.round(local/seconds*100):0,topArtists:rank(artists),topSongs:rank(songs),topGenres:rank(genres),daily:dates.map(day=>({day,seconds:daily.get(day)||0}))};
}
const statKey=r=>JSON.stringify([r.device,r.day,r.id]);
export const LIBRARY_SYNC_INTERVAL=300000;
export function createSync({getLibrary,applyLibrary,onChange,canSync=()=>navigator.onLine,remoteSync=cloud.libraryDelta,remoteVersion=cloud.libraryVersion}){
 let probe=null,uid=null,j=null,timer=0,inflight=null,epoch=0,status='local',lastError='',lastSynced=0,dirty=new Set(),statIndex=new Map(),retryDelay=1000,hydrating=null,diskReady=false,monthDirty=new Set(),cutoff='',diskWrite=Promise.resolve();
 const reindex=()=>{statIndex=new Map(j?.stats.map(r=>[statKey(r),r])||[])};
 function prune(){
  if(!j)return false;const next=statsCutoff();if(cutoff===next)return false;cutoff=next;
  const previous=j.stats.length;j.stats=retainStats(j.stats);if(previous!==j.stats.length){reindex();dirty=new Set([...dirty].filter(k=>statIndex.has(k)));for(const m of monthDirty)if(m<cutoff.slice(0,7))monthDirty.delete(m)}return true
 }
 function persist(){
  if(!j||!uid)return true;prune();j.dirty=[...dirty];
  if(hydrating)return true;
  if(!diskReady){try{localStorage.setItem(storageKey(uid),JSON.stringify(j));return true}catch{status='error';lastError='No hay espacio para guardar los cambios pendientes';return false}}
  const myUid=uid,myEpoch=epoch,months=[...monthDirty],{stats,...meta}=j;monthDirty.clear();
  const sets=new Map(months.map(m=>[m,[]]));for(const row of stats){const m=row.day.slice(0,7);if(sets.has(m))sets.get(m).push({...row})}
  const snapshot=copy(meta),oldCutoff=cutoff;
  diskWrite=diskWrite.catch(()=>{}).then(()=>putWrappedJournal(myUid,snapshot,[...sets],oldCutoff)).then(()=>{try{localStorage.removeItem(storageKey(myUid))}catch{}},()=>{
   if(uid===myUid&&epoch===myEpoch){for(const m of months)monthDirty.add(m);status='error';lastError='No se pudo guardar el historial local';try{localStorage.setItem(storageKey(myUid),JSON.stringify(j))}catch{}}
  });
  return true
 }
 function deviceId(){let id;try{id=sessionStorage.getItem('sonora.stats.device')}catch{}if(!safeId(id)){id=crypto.randomUUID();try{sessionStorage.setItem('sonora.stats.device',id)}catch{}}return id}
 const device=deviceId();
 function init(account,seed=false){
  clearTimeout(timer);epoch++;inflight=null;uid=account||null;lastError='';lastSynced=0;dirty=new Set();statIndex=new Map();retryDelay=1000;hydrating=null;diskReady=false;monthDirty=new Set();cutoff='';
  if(!uid){j=null;status='local';onChange?.();return}
  const saved=read(storageKey(uid)),initial=normalized(seed?getLibrary():blank());
  j=saved&&saved.view&&Array.isArray(saved.pending)?saved:{view:initial,pending:changes(blank(),initial).map(op=>({...op,seed:true})),stats:[]};
  j.stats=retainStats(mergeStats([],j.stats));j.pending=j.pending.map(op=>({...op,...(op.kind==='p'&&op.value?{value:withoutPlaylistAuto(op.value)}:{}),rev:op.rev||crypto.randomUUID()}));j.view=normalized(j.view);
  // Migrate existing account-scoped markers before replacing the local library.
  const local=getLibrary();if(own(local,'bookmarks')){
   if(!own(j.view,'bookmarks')){
    const rows=bookmarkRows(local.bookmarks);j.view.bookmarks=rows;
    for(const b of rows)j.pending.push({kind:'b',id:b.id,value:b,seed:true,rev:crypto.randomUUID()});

   }
  }
  reindex();
  const upgraded=j.syncProtocol===1&&Array.isArray(j.dirty)&&Object.hasOwn(j,'version');dirty=new Set(upgraded?j.dirty.filter(k=>statIndex.has(k)):[...statIndex.keys()]);j.version=upgraded?j.version:null;j.syncProtocol=1;
  status='pending';applyLibrary(copy(j.view));const myEpoch=epoch,myUid=uid;
  const ready=diskWrite.catch(()=>{}).then(()=>getWrappedJournal(myUid)).then(savedDisk=>{
   if(epoch!==myEpoch||uid!==myUid)return;
   if(savedDisk?.view&&Array.isArray(savedDisk.pending)){
    const local=j,pending=new Map([...savedDisk.pending,...local.pending.filter(op=>!op.seed)].map(op=>[op.rev,op]));
    const base=normalized(savedDisk.view);j={...savedDisk,view:apply(base,[...pending.values()]),pending:[...pending.values()].map(op=>op.kind==='p'&&op.value?{...op,value:withoutPlaylistAuto(op.value)}:op),stats:retainStats(mergeStats(savedDisk.stats,local.stats))};
    reindex();dirty=new Set([...(savedDisk.dirty||[]),...dirty].filter(k=>statIndex.has(k)));if(local.stats.length)for(const row of local.stats)monthDirty.add(row.day.slice(0,7));
   }else for(const row of j.stats)monthDirty.add(row.day.slice(0,7));
   diskReady=true;cutoff='';prune();applyLibrary(copy(j.view));
  }).catch(()=>{}).finally(()=>{if(epoch!==myEpoch||uid!==myUid)return;hydrating=null;persist();schedule(0);onChange?.()});
  hydrating=ready;
 }
 function capture({defer=false}={}){
  if(!j||!uid)return true;
  const view=normalized(getLibrary()),ops=changes(j.view,view);if(!ops.length)return lastError==='No hay espacio para guardar los cambios pendientes'?persist():true;
  const pending=new Map(j.pending.map(op=>[op.kind+':'+op.id,op]));
  for(const op of ops){const key=op.kind+':'+op.id;if(op.kind==='p'){pending.delete('m:'+op.id);if(!op.value)pending.delete('o:'+op.id)}if(op.kind==='m'){const prev=pending.get(key);if(prev)op.value={...prev.value,...op.value,pairs:{...prev.value.pairs,...op.value.pairs}}}if(op.kind==='o'){const prev=pending.get(key);if(prev)op.value=mergePlaylistOrder({libraryOrder:prev.value},{libraryOrder:op.value})}pending.set(key,{...op,rev:crypto.randomUUID()})}
  j.pending=[...pending.values()];j.view=copy(view);status='pending';const stored=persist();if(!defer)schedule(900);return stored;
 }
 function record(track,seconds,local,plays,day=dayKey(),loopMax=0,signal=null){
  if(!j||!uid||!track||!safeId(track.id))return;prune();if(day<cutoff)return;
  const key=statKey({device,day,id:track.id});let row=statIndex.get(key);
  if(!row){row={device,day,id:track.id,title:track.title,artist:track.artist,seconds:0,local:0,plays:0};j.stats.push(row);statIndex.set(key,row)}
  if(Array.isArray(track.artists)&&track.artists.length)row.artists=artistNames(track);const genres=statGenres(track);if(genres.length&&!statGenres(row).length)row.genres=genres;row.seconds+=seconds;row.local+=local?seconds:0;row.plays+=plays;if(dnaFields.includes(signal))row[signal]=dnaCount((row[signal]||0)+1);if(loopMax>0)row.loopMax=Math.max(Number(row.loopMax)||0,Number(loopMax)||0);dirty.add(key);monthDirty.add(day.slice(0,7));status='pending';persist();
 }
 function annotate(tracks){if(!j)return;const by=new Map(tracks.map(t=>[t.id,t]));let changed=false;for(const row of j.stats){const t=by.get(row.id);if(!t)continue;let update=false;if(Array.isArray(t.artists)&&t.artists.length&&!same(row.artists,t.artists)){row.artists=copy(t.artists);update=true}const genres=statGenres(t);if(genres.length&&!statGenres(row).length){row.genres=genres;update=true}if(update){dirty.add(statKey(row));monthDirty.add(row.day.slice(0,7));changed=true}}if(changed){status='pending';persist()}}
 function schedule(delay=900){clearTimeout(timer);if(uid&&navigator.onLine&&canSync())timer=setTimeout(()=>flush(),delay)}
 async function flush({force=false}={}){
  if(!uid||!j||!navigator.onLine||!canSync())return false;
  const hydrationEpoch=epoch;if(hydrating)await hydrating;if(!uid||!j||epoch!==hydrationEpoch)return false;if(prune())persist();
  if(inflight)return inflight;
  capture();clearTimeout(timer);
  const myUid=uid,myEpoch=epoch,current=()=>uid===myUid&&epoch===myEpoch;
  const task=(async()=>{
   try{
    // Do not fetch remote data on every pause, focus or route change.
    if(!force&&!j.pending.length&&!dirty.size&&lastSynced&&Date.now()-lastSynced<LIBRARY_SYNC_INTERVAL)return true;
    status='syncing';onChange?.();
    for(let attempt=0;attempt<20;attempt++){
     if(!current()||!navigator.onLine||!canSync())return false;
     capture();const sent=copy(j.pending),version=j.version;
     const changed=[...dirty].slice(0,250).map(k=>statIndex.get(k)).filter(Boolean);
     const raw=copy(changed),patch=mergeStats([],raw);
     const library=sent.length?copy(j.view):null;
     const result=await remoteSync(myUid,version,patch,library);
     if(!current())return false;
     capture();prune();
     let artChanged=false;
     for(const c of result.coverChanges||[]){
      const p=j.view.playlists.find(p=>p.id===c.id);if(p?.cover===c.previous){p.cover=c.ref;artChanged=true}
      for(const op of j.pending)if(op.kind==='p'&&op.id===c.id&&op.value?.cover===c.previous)op.value={...op.value,cover:c.ref};
     }
     if(artChanged)applyLibrary(copy(j.view));
     if(own(result,'snapshot')){
      const remote=obj(result.snapshot);
      if(own(remote,'wrapped')){
       const month=result.statsMonth,remoteRows=retainStats(mergeStats([],remote.wrapped)),remoteByKey=new Map(remoteRows.map(r=>[statKey(r),r]));
       if(month){
        const local=j.stats.filter(r=>r.day.startsWith(month+'-')),others=j.stats.filter(r=>!r.day.startsWith(month+'-'));
        const merged=mergeStats(remoteRows,local);j.stats=[...others,...merged];for(const row of local)dirty.delete(statKey(row));for(const row of merged)if(!same(remoteByKey.get(statKey(row)),row))dirty.add(statKey(row));monthDirty.add(month)
       }else{
        j.stats=retainStats(mergeStats(remoteRows,j.stats));dirty=new Set(j.stats.filter(r=>!same(remoteByKey.get(statKey(r)),r)).map(statKey));for(const row of j.stats)monthDirty.add(row.day.slice(0,7))
       }
       reindex();
      }
      if(own(remote,'playlists')||own(remote,'favorites')||own(remote,'bookmarks')){const lib=normalized(remote);if(own(j.view,'bookmarks')&&!own(lib,'bookmarks'))lib.bookmarks=[];j.view=apply(lib,j.pending)}
      for(const p of j.view.playlists)if(typeof p.cover==='string'&&p.cover.startsWith('data:image/jpeg;')&&!j.pending.some(op=>op.kind==='p'&&op.id===p.id))j.pending.push({kind:'p',id:p.id,value:copy(p),rev:crypto.randomUUID()});
      j.version=result.version;applyLibrary(copy(j.view));persist();continue;
     }
     const ack=new Set(sent.map(op=>op.rev));j.pending=j.pending.filter(op=>!ack.has(op.rev));
     // Playback may have added more seconds while the request was in flight.
     for(const row of raw){const key=statKey(row);if(same(statIndex.get(key),row))dirty.delete(key)}
     j.version=result.version;lastSynced=Date.now();lastError='';retryDelay=1000;
     status=j.pending.length||dirty.size?'pending':'synced';persist();
     if(!dirty.size&&!j.pending.length){onChange?.();return true}
     if(raw.length===250||sent.length&&j.pending.length)continue;
     // Newly accumulated listening counters wait for the next regular interval.
     if(j.pending.length)schedule(1200);onChange?.();return true;
    }
    status='pending';persist();schedule(2000);onChange?.();return true;
   }catch(e){if(current()){status='error';lastError=e.message||'No se pudo sincronizar';persist();onChange?.();if(navigator.onLine&&canSync()){schedule(retryDelay);retryDelay=Math.min(300000,retryDelay*2)}}return false}
  })();inflight=task;try{return await task}finally{if(current()&&inflight===task)inflight=null}
 }
 async function checkRemote(){
  if(!uid||!j||hydrating||inflight||probe||!navigator.onLine||!canSync())return;
  const myUid=uid,myEpoch=epoch;
  const task=(async()=>{try{
   const remote=await remoteVersion(myUid);
   if(epoch!==myEpoch||uid!==myUid||!j||inflight)return;
   let local=j.version;
   if(typeof local==='string'&&local.startsWith('r2v1:')){try{local=JSON.parse(local.slice(5)).library}catch{local=null}}
   if(remote!==local||j.pending.length)await flush({force:true});
  }catch{/* Keep the durable journal; regular sync retries on reconnect. */}})();
  probe=task;try{await task}finally{if(probe===task)probe=null}
 }
 function leave(){capture();if(hydrating&&uid&&j)try{j.dirty=[...dirty];localStorage.setItem(storageKey(uid),JSON.stringify(j))}catch{}persist();clearTimeout(timer);epoch++;uid=null;j=null;dirty.clear();statIndex.clear();inflight=null;status='local';onChange?.()}
 return {init,capture,record,annotate,flush,checkRemote,leave,ready:()=>hydrating||Promise.resolve(),pendingMembership:(kind,id)=>!!j?.pending.some(op=>op.kind===kind&&op.id===id),stats:()=>{if(prune())persist();return j?.stats||[]},info:()=>({status,lastError,lastSynced,pending:(j?.pending.length||0)+dirty.size}),device};
}
// Measure media advancement, not time spent on the page or jumps on the seek bar.
export function listenTracker(player,record,{onDecision=()=>{},onListen=()=>{},scope=()=>null}={}){
 let prev=null,session='',listened=0,counted=false,heard=false,buffer=null,loopId='',loopDay='',loopCount=0;
 let audio=player.audio,decision=null;
 function finishDecision(reason){const d=decision;decision=null;if(!d||d.scope!==scope()||d.failed)return;const duration=d.duration;if(!(duration>0)||d.seconds<1)return;
  const coverage=d.intervals.reduce((n,v)=>n+v[1]-v[0],0)/duration;
  const kind=coverage>=.90?'completed':reason==='switch'&&coverage<.20&&d.seconds<30?'skipped':'partial';
  onDecision(d.track,kind,d.day)
 }
 function cover(from,to){if(!decision||to<=from)return;const ranges=decision.intervals;let a=Math.max(0,from),b=Math.min(decision.duration,to);if(b<=a)return;let i=0;while(i<ranges.length&&ranges[i][1]<a)i++;let j=i;while(j<ranges.length&&ranges[j][0]<=b){a=Math.min(a,ranges[j][0]);b=Math.max(b,ranges[j][1]);j++}ranges.splice(i,j-i,[a,b])}
 function flush(){if(buffer){const b=buffer;buffer=null;if(b.scope!==scope())return;record(b.track,b.seconds,b.local,b.plays,b.day,b.loopMax||0,b.slot,b.entryKey)}}
 function reset(){prev=null}
 function sample(){
  const pcm=player.bufferTail?.pcmOwner,t=player.track,now=performance.now(),position=pcm?player.position:audio.currentTime,key=t?player.generation+':'+t.id:'';
  if(key!==session){flush();finishDecision('switch');if(t?.id!==loopId){loopId=t?.id||'';loopCount=0}session=key;listened=0;counted=false;heard=false;prev=null}
  if(!t||(pcm?!player.playing||player.context?.state!=='running':audio.paused||audio.seeking||audio.readyState<2)||!Number.isFinite(position)){prev=null;return}
  const clock=new Date(),date=dayKey(clock),slot=Math.floor(clock.getHours()/6),local=!!player.url;
  const duration=pcm?player.duration:Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:Number(t.duration)||0;if(!decision&&duration>0)decision={track:t,scope:scope(),day:date,duration,seconds:0,intervals:[],failed:false};
  if(prev){
   const wall=(now-prev.now)/1000,delta=position-prev.position,rate=pcm?(Math.abs(player.playbackRate)||1):Math.abs(audio.playbackRate)||1;
   // Long background intervals and seeks are bounded by elapsed wall time.
   if(wall>0&&delta>0&&delta<=wall*rate+1.0&&wall<=120){
    const seconds=Math.min(delta/rate,wall+.15);listened+=seconds;if(!heard&&listened>=1){heard=true;onListen(t,key)}if(decision){decision.seconds+=seconds;cover(prev.position,position)}
    const play=!counted&&listened>=Math.min(30,Math.max(1,(Number(t.duration)||30)*.8))?1:0;if(play){counted=true;if(loopDay!==date||loopId!==t.id){loopDay=date;loopId=t.id;loopCount=0}loopCount++}
    if(buffer&&(buffer.track.id!==t.id||buffer.day!==date||buffer.slot!==slot||buffer.local!==local||buffer.scope!==scope()))flush();
    if(!buffer)buffer={track:t,day:date,slot,local,seconds:0,plays:0,entryKey:key,scope:scope()};
    buffer.seconds+=seconds;buffer.plays+=play;if(play)buffer.loopMax=Math.max(buffer.loopMax||0,loopCount);if(buffer.seconds>=5||play)flush();
   }
  }
  prev={now,position};
 }
 const bound=new WeakSet();function bind(a){
  if(bound.has(a))return;bound.add(a);
  a.addEventListener('timeupdate',()=>{if(a===audio&&!player.bufferTail?.pcmOwner)sample()});
  for(const event of ['seeking','waiting','pause','emptied','error'])a.addEventListener(event,()=>{if(a===audio&&!player.bufferTail?.pcmOwner){if(event==='error'&&decision)decision.failed=true;if(event==='pause')heard=false;flush();reset()}});
  a.addEventListener('playing',()=>{if(a===audio&&!player.bufferTail?.pcmOwner){reset();sample()}});
  a.addEventListener('ended',()=>{if(a===audio&&!player.bufferTail?.pcmOwner){flush();finishDecision('ended');reset();session='';listened=0;counted=false}});
 }
 bind(audio);
 player.addEventListener('iospcmupdate',sample);
 player.addEventListener('iospcmdiscontinuity',()=>{flush();reset()});
 player.addEventListener('iospcmended',()=>{sample();flush();finishDecision('ended');reset();session='';listened=0;counted=false});
 player.addEventListener('beforeaudiochange',()=>{flush();reset()});player.addEventListener('audiochange',()=>{audio=player.audio;bind(audio);reset()});
 player.addEventListener('track',()=>{flush();finishDecision('switch');reset();if(player.track?.id!==loopId){loopId=player.track?.id||'';loopCount=0}session='';listened=0;counted=false});
 return {flush,reset(){flush();decision=null;prev=null;session='';listened=0;counted=false;heard=false;loopId='';loopDay='';loopCount=0}};
}
