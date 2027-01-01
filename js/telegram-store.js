import {storeDiskAudio,diskKey,removeDiskAudio,pruneDiskAudio} from './large-audio.js';
import {extractTags} from './audio-processing.js';
import {storeDeviceProfile,storeProcessLimit,storeDiskRoute} from './import-pipeline.js';
import {spotifyClientId} from './spotify-import.js';
import {mountSpotifyStore,spotifyIdentityMatch,spotifyTitleKey,storeConfirm} from './spotify-store.js';
import {nameKey,artistNames} from './music-metadata.js';
const BOT='DeezLoadApp',MAX=25*1024*1024;
// One isolated two-attempt recovery. The parent owns the queue until it settles.
export async function runConflictRetry({canContinue=()=>true,attempt,onAttempt=()=>{}}){
 for(const mode of ['stage','full']){
  if(!canContinue())return {ok:false,stopped:true,mode};
  onAttempt(mode);let ok=false,error=null;
  try{ok=await attempt(mode)}catch(e){error=e}
  if(ok)return {ok:true,mode};
  if(mode==='full')return {ok:false,mode,error};
 }
}
export function spotifyStoreLink(value){
 const v=String(value||'').trim(),uri=v.match(/^spotify:(track|playlist|album):([A-Za-z0-9]{22})$/);
 if(uri)return {kind:uri[1],id:uri[2],url:'https://open.spotify.com/'+uri[1]+'/'+uri[2]};
 try{const u=new URL(v);if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.port||u.username||u.password)return null;const match=u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?(track|playlist|album)\/([A-Za-z0-9]{22})\/?$/);return match?{kind:match[1],id:match[2],url:'https://open.spotify.com/'+match[1]+'/'+match[2]}:null}catch{return null}
}
export function catalogStoreLink(value){const spotify=spotifyStoreLink(value);if(spotify)return spotify;try{const u=new URL(String(value||'').trim());if(u.protocol!=='https:'||!['www.deezer.com','deezer.com'].includes(u.hostname)||u.username||u.password||u.port)return null;const m=u.pathname.match(/^\/(?:[a-z]{2}\/)?(track|album|playlist)\/(\d{1,20})\/?$/i);return m?{kind:m[1].toLowerCase(),id:'d'+m[2],url:'https://www.deezer.com/'+m[1].toLowerCase()+'/'+m[2]}:null}catch{return null}}
// Only the configured Spotify flow validates/canonicalizes a pasted URL. Without
// a Client ID, recognition is just for tracking bot replies, never a gate.
export function pastedStoreRequest(value,clientId){
 const raw=String(value||'').trim();if(!raw)return null;
 const known=catalogStoreLink(raw);
 if(!clientId)return {link:{...(known||{kind:'link',id:raw}),url:raw},preparePlaylist:false};
 if(!known)return null;
 return {link:known,preparePlaylist:known.kind==='playlist'&&!/^d\d{1,20}$/.test(known.id)};
}
export function spotifyTrackId(value){const link=spotifyStoreLink(value);return link?.kind==='track'?link.id:null}
// The server resolves the exact requested alias; the primary username may differ.
export function resolvedBotUser(resolved){
 const id=resolved?.peer?.userId;
 if(id==null)throw Error('El nombre consultado no corresponde a una cuenta de usuario de Telegram.');
 const user=resolved.users?.find(u=>u?.id!=null&&String(u.id)===String(id));
 if(!user)throw Error('Telegram no devolvió el perfil del destinatario.');
 if(user.bot!==true||user.deleted)throw Error('Telegram no identifica al destinatario como un bot activo.');
 if(user.accessHash==null)throw Error('Telegram no devolvió la autorización del destinatario.');
 return user;
}
export async function resolveStorePeer(client,api){
 const resolved=await client.invoke(new api.contacts.ResolveUsername({username:BOT.toLowerCase()}));
 const user=resolvedBotUser(resolved);
 return {peer:new api.InputPeerUser({userId:user.id,accessHash:user.accessHash}),username:user.username||user.usernames?.find(x=>x.active)?.username||BOT};
}
export function freshResponses(messages,after){
 return Array.from(messages||[]).filter(m=>!m.out&&Number.isSafeInteger(Number(m.id))&&Number(m.id)>after).sort((a,b)=>Number(a.id)-Number(b.id));
}
export function audioInfo(m){
 const d=m?.media?.document;if(!d)return null;
 const attrs=d.attributes||[],file=attrs.find(x=>typeof x.fileName==='string')?.fileName||'',audio=attrs.find(x=>typeof x.duration==='number'&&('title'in x||'performer'in x)&&!x.voice);
 const mime=String(d.mimeType||'').toLowerCase(),ext=file.match(/\.(mp3|m4a|flac|ogg|opus|wav|aac)$/i)?.[1]?.toLowerCase();
 if(!/^audio\//.test(mime)&&!ext)return null;
 if(!ext&&!/^audio\/(?:mpeg|mp3|mp4|x-m4a|flac|x-flac|ogg|opus|wav|x-wav|aac)$/.test(mime))return null;
 const size=Number(d.size);if(!Number.isSafeInteger(size)||size<=0)return null;
 const extension=ext||({'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/flac':'flac','audio/x-flac':'flac','audio/ogg':'ogg','audio/opus':'opus','audio/wav':'wav','audio/x-wav':'wav','audio/aac':'aac'}[mime]);
 const type=/^audio\//.test(mime)?mime:({mp3:'audio/mpeg',m4a:'audio/mp4',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',aac:'audio/aac'}[extension]);
 return {file,extension,type,size,duration:Number(audio?.duration)||0,title:audio?.title||'',artist:audio?.performer||''};
}

const PAGE=10,MAX_BATCH=50*1024*1024,MAX_HISTORY=500;
export function pageResults(rows,page=0){const total=Math.max(1,Math.ceil(rows.length/PAGE)),index=Math.max(0,Math.min(total-1,Number(page)||0));return {index,total,items:rows.slice(index*PAGE,(index+1)*PAGE)}}
export function oldStoreHistoryIds(rows,boundary,limit=MAX_HISTORY){const old=[...rows.keys()].filter(id=>id<=boundary).sort((a,b)=>b-a);return old.slice(Math.max(0,limit-(rows.size-old.length)))}
export function pollFloor(after,cursor){return Math.max(after,Math.max(0,cursor-50))}
export function botCallbackData(button){
 const raw=button?.button||button,type=raw?.type;
 if(!raw||raw.requiresPassword||type?.requiresPassword||button?.requiresPassword)return null;
 const data=type?.data??raw.data??button?.data;
 return data&&typeof data!=='string'&&Number.isSafeInteger(data.length??data.byteLength)&&(data.length??data.byteLength)>0?data:null;
}
export function storeBotChoices(m){
 if(!m||m.out||getAllButton(m)||audioInfo(m))return [];
 const choices=[];for(const [row,group] of (m.replyMarkup?.rows||[]).entries())for(const [col,b] of (group.buttons||[]).entries()){
  const label=String(b.text||'').trim();if(!label||!botCallbackData(b)||/^(?:cancel|back|go back|return|download zip|zip|menu|atrás|volver)(?:\s|$)/i.test(botButtonLabel(label))||/^(?:❌|✖️?)$/.test(label))continue;
  choices.push({key:row+':'+col,label:label.slice(0,160),button:b})
 }return choices
}
export function singleAlbumButton(m){if(m?.out||audioInfo(m)||collectionExpected(m.message)!==1||!/(?:^|\n)[^\p{L}\p{N}\n]*Album\s*:/iu.test(String(m.message||'')))return null;const choices=storeBotChoices(m);return choices.length===1&&/^\d{1,3}:\d{2}(?::\d{2})?\s*\|\s*\S/.test(choices[0].label)?choices[0].button:null}
const botButtonLabel=v=>String(v||'').normalize('NFKC').replace(/^[^\p{L}\p{N}]+/u,'').trim();
export function getAllButton(m){if(m?.out)return null;for(const row of m?.replyMarkup?.rows||[])for(const b of row.buttons||[])if(/^(?:get\s+all|download\s+all|all\s+tracks|obtener\s+todo|descargar\s+todo)(?:\b|$)/i.test(botButtonLabel(b.text))&&!/\bzip\b/i.test(String(b.text||''))&&botCallbackData(b))return b;return null}
export function splitUploadBatches(items,limit=MAX_BATCH){const batches=[];let batch=[],used=0;for(const m of items){const size=audioInfo(m)?.size;if(!Number.isFinite(size)||size<=0||size>limit)continue;if(batch.length&&used+size>limit){batches.push(batch);batch=[];used=0}batch.push(m);used+=size}if(batch.length)batches.push(batch);return batches}
export function earlyLikeMatches(entries,candidates,requestedIds,seen=new Set()){
 const result=new Map(),groups=new Map();for(const e of entries)if(e.track&&requestedIds.has(e.track.id)){if(!groups.has(e.track.id))groups.set(e.track.id,[]);groups.get(e.track.id).push(e)}
 const titles=new Map();for(const entry of groups){const key=spotifyTitleKey(entry[1][0].track.name);if(!titles.has(key))titles.set(key,[]);titles.get(key).push(entry)}
 const byTrack=new Map();for(const m of candidates){const id=Number(m.id);if(seen.has(id))continue;const info=audioInfo(m);if(!info)continue;const matches=(titles.get(spotifyTitleKey(info.title))||[]).filter(([,es])=>spotifyIdentityMatch(es[0].track,info));if(matches.length!==1)continue;const [key,es]=matches[0];if(!es.some(e=>!e.outcome))continue;if(!byTrack.has(key))byTrack.set(key,[]);byTrack.get(key).push([id,es.filter(e=>!e.outcome)])}
 for(const group of byTrack.values())if(group.length===1){const [id,es]=group[0];result.set(id,es)}return result;
}
// An explicit failure is a terminal attempt, not an invitation to
// download the same original again each time the PWA is reloaded.
export function storeFailureCheckpoint(states,refs){
 return refs.flatMap(id=>{const row=states.get(id);return row?.failed&&['download','compress','upload'].includes(row.failedStage)&&!row.skipped&&!row.complete?[[id,{failed:true,failedStage:row.failedStage,error:String(row.error||'Error de procesamiento').slice(0,300),title:String(row.title||'').slice(0,120),obtained:!!row.obtained,compressed:!!row.compressed}]]:[]}).slice(0,1000);
}
export function restoreStoreFailures(value,refs){
 const allowed=new Set(refs),result=new Map();if(!Array.isArray(value))return result;
 for(const pair of value.slice(0,1000)){if(!Array.isArray(pair)||!allowed.has(pair[0])||!pair[1]?.failed||!['download','compress','upload'].includes(pair[1].failedStage))continue;
  const [id,row]=pair;result.set(id,{failed:true,failedStage:row.failedStage,error:String(row.error||'Error de procesamiento').slice(0,300),title:String(row.title||'').slice(0,120),obtained:!!row.obtained,compressed:!!row.compressed,complete:false,skipped:false,uploaded:false});
 }return result;
}
export function storeStageCounts(states){let total=0,obtained=0,compressed=0,uploaded=0,complete=0,skipped=0,failed=0;for(const s of states.values()){if(s.skipped){skipped++;continue}total++;if(s.obtained)obtained++;if(s.compressed)compressed++;if(s.uploaded)uploaded++;if(s.complete)complete++;if(s.failed)failed++}return {total,obtained,compressed,uploaded,complete,skipped,failed}}
export function storeBatchCounts(states,{expected=null,missing=0,finished=false,unconfirmedCount=null}={}){
 let uploaded=0,skipped=0,failed=0,obtained=0,compressed=0;
 for(const s of states.values()){
  if(s.uploaded){uploaded++;obtained++;compressed++;continue}
  if(s.skipped){skipped++;continue}
  if(s.failed)failed++;
  if(s.obtained)obtained++;if(s.compressed)compressed++;
 }
 const total=Math.max(Number(expected)||0,states.size+missing+(finished?unconfirmedCount||0:0));
 const unconfirmed=finished?(unconfirmedCount??Math.max(0,total-states.size-missing)):0;
 failed+=missing+unconfirmed;
 const complete=uploaded+skipped+failed,pending=Math.max(0,total-complete);
 return {total,uploaded,skipped,failed,obtained,compressed,complete,pending,workTotal:Math.max(0,total-skipped-missing-unconfirmed),missing,unconfirmed};
}
// Bounded per-stage telemetry. Network rate is measured from byte deltas;
// encoding rate is measured in seconds of source audio per wall-clock second.
export function createStoreTelemetry(clock=()=>performance.now()){
 const stages=new Map(['obtained','compressed','uploaded'].map(k=>[k,{files:new Map(),buckets:new Map(),started:null}]));
 function update(key,id,patch){
  const stage=stages.get(key);if(!stage)return;
  const now=clock(),old=stage.files.get(id)||{},next={...old,...patch};
  if(patch.active&&!old.active){next.started=now;next.amount=Number(patch.amount)||0}
  const delta=Math.max(0,(Number(next.amount)||0)-(patch.active&&!old.active?0:Number(old.amount)||0));
  if(delta){const bucket=Math.floor(now/1000);stage.buckets.set(bucket,(stage.buckets.get(bucket)||0)+delta)}
  if(stage.started===null&&next.active)stage.started=now;
  for(const b of stage.buckets.keys())if(b<Math.floor(now/1000)-5)stage.buckets.delete(b);
  stage.files.set(id,next);
 }
 function snapshot(key){
  const stage=stages.get(key);if(!stage)return null;
  const now=clock(),files=[...stage.files.values()],active=files.filter(x=>x.active);
  let recent=0;for(const [b,n] of stage.buckets)if(b>=Math.floor(now/1000)-4)recent+=n;
  const elapsed=stage.started===null?0:Math.max(0,(now-stage.started)/1000);
  return {active,files,elapsed,rate:elapsed>0&&active.length?recent/Math.max(1,Math.min(5,elapsed)):0,amount:files.reduce((n,x)=>n+(Number(x.amount)||0),0),total:files.reduce((n,x)=>n+(Number(x.total)||0),0),output:files.reduce((n,x)=>n+(Number(x.output)||0),0),input:files.reduce((n,x)=>n+(Number(x.input)||0),0)};
 }
 function stop(id){for(const key of stages.keys()){const row=stages.get(key).files.get(id);if(row?.active)update(key,id,{active:false})}}
 function stopAll(){for(const [key,s] of stages)for(const [id,row] of s.files)if(row.active)update(key,id,{active:false})}
 function reset(){for(const s of stages.values()){s.files.clear();s.buckets.clear();s.started=null}}
 return {update,snapshot,stop,stopAll,reset,percent:(key,id)=>stages.get(key)?.files.get(id)?.percent??0,active:(key,id)=>!!stages.get(key)?.files.get(id)?.active};
}
export function storeRingProgress(value,total){
 const max=Math.max(0,Number(total)||0),n=Math.max(0,Math.min(max,Number(value)||0)),ratio=max?n/max:0;
 return {value:n,total:max,percent:Math.round(ratio*100),offset:2*Math.PI*20*(1-ratio),label:max?n+' de '+max+' ('+Math.round(ratio*100)+'%)':'0 de 0 (0%)'}
}
export const STORE_DOWNLOAD_CONCURRENCY=storeProcessLimit();
export async function runStoreDownloadPool(items,work,canContinue=()=>true,lowConsumption=true){
 let cursor=0;const results=new Array(items.length);
 async function worker(){while(canContinue()){const i=cursor++;if(i>=items.length)return;results[i]=await work(items[i],i)}}
 await Promise.all(Array.from({length:Math.min(storeProcessLimit(lowConsumption),items.length)},worker));return results.filter(Boolean);
}
export function storeUploadChunks(items,maxBytes=32*1024*1024,maxItems=10){const chunks=[];for(const group of splitUploadBatches(items,maxBytes))for(let i=0;i<group.length;i+=maxItems)chunks.push(group.slice(i,i+maxItems));return chunks}
export function collectionExpected(text){const m=String(text||'').match(/(?:^|\n)[^\p{L}\p{N}\n]*total\s+(?:tracks|songs)\s*:\s*(\d{1,6})\b/iu);return m?Number(m[1]):null}
export function missingTrack(text){return /\b(?:no\s+(?:suitable\s+|available\s+|matching\s+)?alternatives?\b|(?:could\s+not|couldn't|cannot|can't|unable\s+to|failed\s+to)\s+(?:find|locate|match)\s+(?:an?\s+)?(?:alternative|(?:this\s+|the\s+)?(?:track|song))\b|(?:alternative|track|song)\s+(?:was\s+|is\s+)?not\s+found\b|no\s+(?:matching\s+)?(?:track|song)\s+found\b)/iu.test(String(text||''))}
export function playlistConfirmation(text,link){const raw=String(text||'');const count=collectionExpected(raw);if(!link||link.kind!=='playlist'||!(count>0)||!/(?:^|\n)[^\p{L}\p{N}\n]*Playlist\s*:/iu.test(raw)||!/(?:^|\n)[^\p{L}\p{N}\n]*Date\s*:/iu.test(raw))return false;return (raw.match(/https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]{22}\b/g)||[]).some(url=>spotifyStoreLink(url)?.id===link.id)}
export function playlistLinkError(text){return /could\s+not\s+retrieve\s+playlist\s+information\b/i.test(String(text||''))}
export function finishedResponse(text){return /^\s*(?:finished|completed|done)[.!]?\s*$/i.test(String(text||''))}
export function collectionJob(kind){return kind==='playlist'||kind==='album'||kind==='link'}
// Numbered bot captions are additional evidence of the expected total, not proof that an audio exists.
export function audioOrdinal(text){const m=String(text||'').match(/\b(?:audio|track|song|canci[oó]n)\s*(?:#\s*)?(\d{1,6})\s*(?:\/|of\b|de\b)\s*(\d{1,6})\b/iu);if(!m)return null;const index=Number(m[1]),total=Number(m[2]);return index>=1&&total>=index?{index,total}:null}
export function queryOutcome(expected,results,finished=false,requireFinished=false,positions=null){let received=0,missing=0;const slots=new Map();for(const [id,type] of results){if(type!=='audio'&&type!=='missing')continue;const n=positions?.get(id),key=n?'slot:'+n:'message:'+id;if(!slots.has(key)||type==='audio')slots.set(key,type)}for(const type of slots.values()){if(type==='audio')received++;else missing++}const processed=received+missing;return {received,missing,processed,done:finished||!requireFinished&&expected>0&&processed>=expected,unconfirmed:expected===null?0:Math.max(0,expected-processed)}}
// Albums can finish by count; playlists retain the explicit Finished protocol.
export function storeJobOutcome(j){return queryOutcome(j.expected,j.results,j.finished||['album','link'].includes(j.kind)&&j.albumTimedOut===true,j.kind==='playlist',j.positions)}
const jobOutcome=storeJobOutcome;
export function integratedImportProgress({expected=null,processed=0,waiting=false,recovering=false,rows=[],done=false}={}){
 const clamp=n=>Math.max(0,Math.min(100,Number(n)||0));
 const total=Number.isFinite(expected)&&expected>0?expected:null;
 if(done)return {phase:'upload',percent:100,completed:rows.length,total:rows.length};
 if(waiting||recovering||!total&&!rows.length)return {phase:'bot',percent:total?clamp(100*processed/total):null,completed:processed,total};
 const work=rows.filter(r=>!r.skipped&&!r.unsupported);
 for(const phase of ['download','compress','upload']){
  const terminal=r=>r.confirmed||r[phase]===true;
  const finished=work.filter(terminal).length;
  const amount=work.reduce((n,r)=>n+(terminal(r)?1:clamp(r[phase+'Percent'])/100),0);
  if(finished<work.length||phase==='upload')return {phase,percent:work.length?clamp(100*amount/work.length):null,completed:finished,total:work.length};
 }
}
export const ALBUM_REPLY_IDLE_MS=180000;
export function albumReplyTimedOut(job,idleMs){
 return ['album','link'].includes(job?.kind)&&job.clicked===true&&!job.needsUser&&!job.stopped&&!job.finished&&!job.albumTimedOut&&job.expected>0&&!storeJobOutcome(job).done&&idleMs>=ALBUM_REPLY_IDLE_MS
}
// A short/unrecognized link may be a single recording without a total. Give
// the bot the same idle window used for album recovery before settling it.
export function unknownLinkReplyTimedOut(job,idleMs){
 return job?.kind==='link'&&job.expected===null&&!job.clicked&&!job.needsUser&&!job.stopped&&!job.finished&&storeJobOutcome(job).processed>0&&idleMs>=ALBUM_REPLY_IDLE_MS;
}
export function albumTrackFailure(text){
 const value=String(text||'').trim();if(!value||collectionExpected(value)!==null)return false;
 return missingTrack(value)||/\b(?:failed to (?:download|retrieve|load) (?:this |the )?(?:track|song|audio)|(?:track|song|audio) (?:is |was )?(?:unavailable|not available|failed)|(?:track|song) (?:download|retrieval) failed)\b/iu.test(value)
}
export function storeRecoveryNeeded(outcome,unavailable=0){return !!outcome?.done&&(outcome.unconfirmed>0||unavailable>0)}

export function existingStoreTrack(info,candidates){
 if(!info?.title||!info.artist||!(info.duration>0))return null;
 const title=nameKey(info.title),artist=nameKey(info.artist);
 if(!title||!artist||['unknown','desconocido'].includes(artist))return null;
 const matches=candidates.filter(t=>t.id!=null&&nameKey(t.title)===title&&Number(t.duration)>0&&Math.abs(Number(t.duration)-info.duration)<=2&&(nameKey(t.artist)===artist||nameKey(artistNames(t).join(', '))===artist));
 return matches.length===1?matches[0]:null
}
// Normalize the catalog once; each incoming message searches only its title/artist bucket.
export function createStoreDuplicateIndex(catalog){
 const keys=new Map(),remasters=new Map(),byId=new Map();
 for(const track of catalog){
  if(track.id==null)continue;byId.set(track.id,track);
  const title=nameKey(track.title),duration=Number(track.duration);if(!title||!(duration>0))continue;
  for(const artist of new Set([nameKey(track.artist),nameKey(artistNames(track).join(', '))])){
   if(!artist||['unknown','desconocido'].includes(artist))continue;
   const key=JSON.stringify([title,artist]);if(!keys.has(key))keys.set(key,[]);keys.get(key).push({track,duration});
   const alternate=JSON.stringify([spotifyTitleKey(track.title),artist]);if(!remasters.has(alternate))remasters.set(alternate,[]);remasters.get(alternate).push({track,duration});
  }
 }
 function find(info,{retry=false}={}){
  if(!info?.title||!info.artist||!(info.duration>0))return null;
  const artist=nameKey(info.artist),bucket=keys.get(JSON.stringify([nameKey(info.title),artist]))||[];
  const close=bucket.filter(entry=>Math.abs(entry.duration-info.duration)<=2);
  if(close.length===1)return close[0].track;
  if(!retry)return null;
  // If the same recording is already stored multiple times, its presence is
  // sufficient to skip downloading it yet again. Keep album variants ambiguous.
  const candidates=close.length?close:(remasters.get(JSON.stringify([spotifyTitleKey(info.title),artist]))||[]).filter(entry=>Math.abs(entry.duration-info.duration)<=2);
  if(candidates.length===1)return candidates[0].track;
  if(candidates.length>1&&new Set(candidates.map(x=>nameKey(x.track.album))).size===1)return candidates[0].track;
  return null;
 }
 return {find,byId};
}
export function eligibleUpload(info){return !!info&&['mp3','m4a','wav'].includes(info.extension)&&Number.isFinite(info.size)&&info.size>0}
export function sourceFromMessage(message){
 const text=String(message?.message||''),entities=Array.isArray(message?.entities)?message.entities:[];
 const candidates=[...entities.map(e=>e.url||((Number.isInteger(e.offset)&&Number.isInteger(e.length))?text.slice(e.offset,e.offset+e.length):'')),...(text.match(/https?:\/\/[^\s<>"']+/gi)||[])];
 for(const raw of candidates){try{const u=new URL(String(raw).replace(/[),.;]+$/,''));if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['deezer.com','www.deezer.com','open.spotify.com'].includes(u.hostname)&&/\/track\/[A-Za-z0-9]+\/?$/.test(u.pathname))return u.href}catch{}}
 return '';
}
export function audioStages({analyzed=false,downloaded=false,imported=false}={}){
 return [true,analyzed||imported,downloaded||imported,imported];
}
const storageKey=uid=>'noise.telegram.local.v2.'+encodeURIComponent(uid);
function stored(uid){try{const v=JSON.parse(localStorage.getItem(storageKey(uid))||'null');return v&&typeof v.session==='string'&&v.session&&Number.isSafeInteger(v.apiId)&&/^[a-f0-9]{32}$/i.test(v.apiHash)?v:null}catch{return null}}
export function telegramCredentials(uid){const v=stored(uid);return v?{apiId:v.apiId,apiHash:v.apiHash,connected:true}:null}
export function sessionOnly(value){return {apiId:value.apiId,apiHash:value.apiHash,session:value.session}}
function put(uid,value){try{localStorage.setItem(storageKey(uid),JSON.stringify(sessionOnly(value)));return true}catch{return false}}
function remove(uid){try{localStorage.removeItem(storageKey(uid))}catch{}}
function make(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
function button(text,cls='secondary'){const b=make('button',text,cls);b.type='button';return b}
function errorText(e){const msg=String(e?.errorMessage||e?.message||'');if(/FLOOD_WAIT|FloodWait/i.test(msg))return 'Telegram limitó las consultas. Intenta más tarde.';if(/PASSWORD|PHONE_CODE|API_ID/i.test(msg))return 'Telegram rechazó los datos de acceso o el código.';return msg.replace(/[\r\n]/g,' ').slice(0,160)||'No se pudo completar la operación.'}
export function mountTelegramStore({host,account,catalogProvider=()=> 'spotify',deezerCatalog=null,importStoreStream,lowConsumption=()=>true,adaptiveMode=()=>true,getCatalog=()=>[],refreshCatalog,canImport=()=>true,spotifyAccount=()=>null,playCatalogTrack,openTrackMenu,coverForTrack=t=>t?.cover||'',onNotice=()=>false,onTransferProgress=()=>{},onIntegratedState=()=>{},onIntegratedReceipt=()=>true,integratedQueueActive=()=>false,integratedQueueMarkup=()=>({summary:'Cola de descargas',rows:'',retry:false}),onClearIntegrated=()=>{},mode='store'}){
 const uid=account();if(!host||!uid)return ()=>{};
 let client=null,api=null,peer=null,closed=false,busy=false,pending=null,timer=0,searchTimer=0,polling=false,cooldown=0,inlineEnabled=true,searchSerial=0,searchBusy=false,after=0,cursor=0,rows=new Map(),page=0,submitted=new Set(),record=stored(uid),urls=[],previewId=null;
 let suggestions=[],suggestionsPage=0,suggestionOffset='',suggestionQuery='',comboIndex=-1,comboOpen=false;const expanded=new Set(),sections=new Map(),details=new Map();
 let uploadPaused=false,recoveryTimer=0,cancelHold=false,cancelInFlight=false;const taskKey='noise.store.task.v1.'+encodeURIComponent(uid),sendKey=taskKey+'.sending';try{cancelHold=JSON.parse(localStorage.getItem(taskKey)||'null')?.cancelled===true}catch{}
 function forgetTask(){clearTimeout(recoveryTimer);recoveryTimer=0;try{localStorage.removeItem(taskKey)}catch{}}
 function saveTask(){try{if(!job||job.cancelled||cancelHold||likesActive||likesPending||job.recoveryDone)return;const ids=[...job.results].filter(([id,type])=>type==='audio'&&Number.isSafeInteger(id)).map(([id])=>id);const refs=[...new Set([...ids,...(job.recoveryIds||[])])];const confirmed=refs.filter(id=>submitted.has(id));const imported=confirmed.map(id=>[id,importedIds.get(id)]).filter(([,id])=>typeof id==='string');const storageIds=refs.filter(id=>!alreadyThere(id)).map(id=>[id,stageRows.get(id)?.storageId||job.storageIds?.get(id)]).filter(([,id])=>typeof id==='string');const value={kind:job.kind,link:job.link?{kind:job.link.kind,id:job.link.id,url:job.link.url,...(job.link.queueKey?{queueKey:job.link.queueKey}:{})}:null,after:job.after,peerId:String(peer?.userId||''),paused:uploadPaused||job.stopped,needsUser:!!job.needsUser,needsUserAt:job.needsUserAt||0,choiceAnswered:job.choiceAnswered||0,clicked:!!job.clicked,autoSelectedAt:job.autoSelectedAt||0,clickUncertain:!!job.clickUncertain,clickReceived:job.clickReceived||0,finishedAt:job.finishedAt||0,expected:job.expected,recoveryAttempts:job.recoveryAttempts||0,ids:refs,submitted:confirmed,imported,storageIds,failures:storeFailureCheckpoint(stageRows,refs)};localStorage.setItem(taskKey,JSON.stringify(value))}catch(e){console.warn('Store references',e)}}
 let spotifyStore=null;let requested=false,lastActivity=0,previewTimer=0,job=null,likesActive=false,likesImportPolicy=null,likesImporterOpened=false,likesPending=null,directAutoTask=null,uploadRetryTimer=0;
 if(record){record=sessionOnly(record);put(uid,record)}
 host.innerHTML='<section class="tg-store"><div data-spotify-connect></div><div class="tg-intro"><span class="tg-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M21 3 3 10l7 3 3 7 8-17ZM10 13l11-10" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg></span><div><h2>Telegram</h2><p class="sub" data-tg-connection>Conectando…</p></div><button type="button" class="secondary" data-tg-disconnect hidden>Desconectar</button></div><form data-tg-login class="settings-card tg-form" hidden><h3>Conectar cuenta</h3><label>API ID<input name="apiId" class="field" inputmode="numeric" autocomplete="off" required></label><label>API Hash<input name="apiHash" class="field" type="password" autocomplete="off" required></label><label>Teléfono<input name="phone" class="field" type="tel" autocomplete="off" placeholder="+52…" required></label><p class="sub"><a href="https://my.telegram.org/apps" target="_blank" rel="noopener noreferrer">Obtener credenciales</a></p><button type="submit" class="primary">Conectar Telegram</button></form><div data-tg-credential class="settings-card" hidden></div><div class="settings-card" data-tg-resolve hidden><button type="button" class="primary" data-tg-retry>Reintentar conexión</button><button type="button" class="secondary" data-tg-forget>Olvidar sesión local</button></div><div data-tg-main hidden><form data-tg-query class="tg-search"><label for="tg-query">Buscar canciones</label><div class="tg-combo"><div class="tg-searchbar tg-combo-field"><svg aria-hidden="true"><use href="#i-search"/></svg><input id="tg-query" class="field" name="search" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="tg-options" autocomplete="off" placeholder="Canción o artista" maxlength="160"><button type="button" class="tg-combo-toggle icon-btn" data-tg-combo-toggle aria-label="Mostrar sugerencias"><svg aria-hidden="true"><use href="#i-down"/></svg></button></div><div data-tg-suggestions class="tg-combo-popup" hidden><div id="tg-options" role="listbox" aria-label="Resultados del bot"></div><div data-tg-combo-pager></div></div></div><p class="sub" data-tg-search-hint>Escribe para buscar sugerencias del bot.</p></form><form data-tg-link-form class="tg-search tg-link-form"><label for="tg-link">Enviar enlace</label><div class="tg-searchbar"><input id="tg-link" class="field" name="link" type="text" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="Canción, playlist o álbum de Spotify o Deezer" required maxlength="4096"><button type="submit" class="primary">Enviar</button></div></form></div><div data-spotify-tabs></div><div data-spotify-content></div><div data-store-downloads><div class="tg-results-head"><div><h2>Descargas</h2></div><button type="button" class="secondary" data-tg-refresh>Actualizar</button></div><details class="tg-integrated-queue settings-card"><summary data-integrated-queue-summary>Cola de descargas</summary><div class="tg-integrated-queue-scroll" data-integrated-queue-rows></div><button type="button" class="secondary" data-action="integrated-resume-queue" data-integrated-queue-retry hidden>Reintentar tarea</button></details><section class="tg-dashboard-wrap" data-tg-dashboard aria-label="Estado de descargas"><div class="tg-dashboard-head"><h3>Estado de descargas</h3><p class="sub" data-tg-count>0 audios</p><p class="sub" data-tg-idle>Sin descargas activas</p></div><div class="tg-query-meter" data-tg-meter hidden><div class="tg-query-meter-head"><span data-tg-meter-label role="status"></span><button type="button" class="secondary" data-tg-stop>Dejar de esperar</button></div><progress data-tg-meter-bar></progress><button type="button" class="secondary tg-wide" data-tg-resend hidden>Reenviar link</button></div><p class="sub" data-tg-status role="status" aria-live="polite"></p><progress data-tg-progress hidden style="width:100%"></progress><div data-tg-stages class="tg-dashboard"></div><div data-tg-duplicate-notices class="tg-duplicate-notices" role="status" aria-live="polite" aria-atomic="false"></div></section><div data-tg-responses class="tg-messages"></div><div data-tg-results class="tg-audio-list"></div><div data-tg-pager></div><div data-tg-preview></div><button type="button" class="primary tg-wide" data-tg-all>Subir todos</button><button type="button" class="secondary tg-wide" data-tg-cancel-current hidden>Cancelar descarga actual</button><button type="button" class="secondary tg-wide" data-tg-release-cancel hidden>Continuar cola</button><button type="button" class="secondary tg-wide" data-tg-clear-tasks>Borrar tareas</button><p class="sub tg-footnote">Solo audio con permiso de descarga e importación. <a href="https://t.me/DeezLoadApp" target="_blank" rel="noopener noreferrer">Abrir chat</a></p></div><p data-tg-global class="sub" role="status" aria-live="polite"></p></section>';
 // Compact provider controls; keep the live login, session and import elements mounted.
 const spotifyCard=host.querySelector('[data-spotify-connect]'),telegramCard=host.querySelector('.tg-intro'),providers=document.createElement('div'),providerRow=document.createElement('div'),telegramPanel=document.createElement('section');
 providers.className='noise-provider-switch';providerRow.className='noise-provider-buttons';providerRow.setAttribute('aria-label','Conexiones');telegramPanel.className='noise-provider-panel noise-telegram-panel';telegramPanel.id='noise-telegram-panel';spotifyCard.id='noise-spotify-panel';
 spotifyCard.before(providers);providers.append(providerRow,spotifyCard,telegramPanel);telegramPanel.append(telegramCard,...['[data-tg-login]','[data-tg-credential]','[data-tg-resolve]'].map(selector=>host.querySelector(selector)));
 providerRow.remove();
 const banner=document.createElement('div');banner.className='store-connect-banner';banner.innerHTML='<div class="store-connect-symbol" aria-hidden="true">♪</div><h2>Conecta tu telegram y spotify en servicios.</h2><p>Personaliza tu tienda y accede a tus conexiones desde un mismo lugar.</p><button type="button" class="primary" data-nav="services">Ir a Servicios</button><button type="button" class="secondary" data-store-connect-spotify hidden>Conectar Spotify en otra pestaña</button><p class="sub" data-store-spotify-status role="status" hidden></p>';providers.before(banner);
 const spotifyRetry=banner.querySelector('[data-store-connect-spotify]'),spotifyStatus=banner.querySelector('[data-store-spotify-status]');spotifyRetry.onclick=()=>spotifyStore?.connect?.();
 function refreshBanner(){const deezer=mode==='store'&&spotifyStore?.usingDeezer?.(),configured=!!spotifyClientId(),connected=!!spotifyStore?.connected?.(),connecting=!!spotifyStore?.connecting?.();banner.hidden=mode!=='store'||!!peer&&(deezer||!configured||connected);banner.querySelector('h2').textContent=deezer||!configured?'Conecta Telegram para importar.':'Conecta tus servicios para importar.';spotifyRetry.hidden=deezer||!configured||connected;spotifyRetry.disabled=connecting;spotifyStatus.hidden=deezer||!configured||connected;spotifyStatus.textContent=connecting?'Conectando a Spotify en otra pestaña…':'Si no se abrió Spotify, pulsa el botón para iniciar sesión sin salir de Nøise.'; }
 function openProvider(id){if(mode==='store'){banner.querySelector('[data-nav="services"]').click();return}setMode(id)}
 function setMode(value){mode=value;host.dataset.storeMode=value;spotifyCard.hidden=value!=='spotify';telegramPanel.hidden=value!=='telegram';refreshBanner();if(value==='spotify'||value==='store')spotifyStore?.resume();if(value!=='spotify'&&record&&!client&&!busy)void connect(record)}
 const q=s=>host.querySelector(s),login=q('[data-tg-login]'),credential=q('[data-tg-credential]'),main=q('[data-tg-main]'),query=q('[data-tg-query]'),input=q('#tg-query'),linkForm=q('[data-tg-link-form]'),linkInput=q('#tg-link'),global=q('[data-tg-global]'),status=q('[data-tg-status]'),connection=q('[data-tg-connection]'),resolvePanel=q('[data-tg-resolve]'),suggest=q('[data-tg-suggestions]'),progress=q('[data-tg-progress]'),preview=q('[data-tg-preview]');
 // The same gesture controller as Biblioteca drives this drawer through the app.
 const drawer=document.createElement('div'),drawerInner=document.createElement('div'),drawerClose=document.createElement('button'),drawerToggle=document.createElement('button');
 drawer.className='noise-store-search-drawer';drawerInner.className='noise-store-search-inner';drawer.id='noise-store-search-drawer';drawerToggle.type='button';drawerToggle.className='noise-store-search-handle';drawerToggle.setAttribute('aria-controls',drawer.id);drawerToggle.setAttribute('aria-expanded','false');drawerToggle.setAttribute('aria-label','Mostrar buscador y enviar enlace');drawerToggle.innerHTML='<svg aria-hidden="true"><use href="#i-search"/></svg><span>Buscar o enviar enlace</span><svg aria-hidden="true"><use href="#i-down"/></svg>';
 drawerClose.type='button';drawerClose.className='noise-store-search-close secondary';drawerClose.textContent='Cerrar búsqueda';drawer.append(drawerInner);drawerInner.append(main,drawerClose);providers.before(q('[data-spotify-tabs]'),drawerToggle,drawer);let searchOpen=false;
 function searchHeight(){return drawerInner.offsetHeight}
 function previewSearch(distance){if(searchOpen||main.hidden)return;const full=searchHeight();drawer.style.setProperty('--store-full',full+'px');drawer.style.setProperty('--store-visible',Math.min(full,Math.max(0,distance))+'px');drawer.classList.add('is-pulling')}
 function settleSearch(open){if(open&&main.hidden){openProvider('telegram');if(resolvePanel.hidden&&credential.hidden)login.hidden=false;telegramPanel.scrollIntoView({block:'nearest'});return}searchOpen=!!open;const full=searchHeight();drawer.style.setProperty('--store-full',full+'px');void drawer.offsetHeight;drawer.classList.remove('is-pulling');drawer.classList.toggle('is-open',searchOpen);drawer.style.removeProperty('--store-visible');drawer.toggleAttribute('inert',!searchOpen);drawer.setAttribute('aria-hidden',String(!searchOpen));drawerToggle.setAttribute('aria-expanded',String(searchOpen));drawerToggle.classList.toggle('is-open',searchOpen);if(!searchOpen){input.blur();linkInput.blur();closeCombo()}}
 drawerToggle.onclick=()=>settleSearch(!searchOpen);drawerClose.onclick=()=>settleSearch(false);drawer.setAttribute('inert','');drawer.setAttribute('aria-hidden','true');
 const live=()=>!closed&&account()===uid;
 const duplicates=new Map(),importedIds=new Map(),stageRows=new Map();let catalogSnapshot=null,duplicateIndex=null,catalogById=new Map(),stageOwner=null,uploadInProgress=false;
 const telemetry=createStoreTelemetry();
 const duplicateNotices=new Map(),duplicateResults=new Map();let duplicateNoticeTimer=0,duplicateNoticeQueue=[];
 const dashboardKey='noise.store.last-progress.v3.'+encodeURIComponent(uid);let lastDashboard=null;
 try{const saved=JSON.parse(localStorage.getItem(dashboardKey)||'null');if(saved&&['total','obtained','compressed','uploaded','complete','failed'].every(k=>Number.isSafeInteger(saved[k])&&saved[k]>=0&&saved[k]<=saved.total)&&Number.isSafeInteger(saved.skipped)&&saved.skipped>=0&&Number.isSafeInteger(saved.workTotal)&&Number.isSafeInteger(saved.pending)&&saved.total>0)lastDashboard=saved}catch{}
 function resetDashboard(){conflictRetryNote='';conflictVisible=30;clearDuplicateNotices();telemetry.reset();closeStageTooltip();lastDashboard=null;try{localStorage.removeItem(dashboardKey)}catch{}stageRows.clear();stageOwner=null}
 function dashboardCounts(){const outcome=job?jobOutcome(job):null;return storeBatchCounts(stageRows,{expected:job?.expected??null,missing:outcome?.missing||0,finished:!!outcome?.done,unconfirmedCount:outcome?.unconfirmed??null})}
 function rememberDashboard(){const counts=dashboardCounts();if(!counts.total&&!counts.skipped)return;lastDashboard=counts;try{localStorage.setItem(dashboardKey,JSON.stringify(counts))}catch{}}
 function clearDuplicateNotices(){clearTimeout(duplicateNoticeTimer);duplicateNoticeTimer=0;duplicateNoticeQueue=[];for(const [node,timer] of duplicateNotices){clearTimeout(timer);node.remove()}duplicateNotices.clear()}
 function showDuplicateNotice(title){duplicateNoticeQueue.push(title||'Audio');if(!duplicateNoticeTimer)duplicateNoticeTimer=setTimeout(flushDuplicateNotices,120)}
 function flushDuplicateNotices(){
  duplicateNoticeTimer=0;const names=duplicateNoticeQueue;duplicateNoticeQueue=[];
  const region=q('[data-tg-duplicate-notices]');if(!live()||!region||!names.length)return;
  const title=names[names.length-1];
  // Bounded transient notifications: no permanent log and no long backlog.
  if(duplicateNotices.size>=3){const [first,timer]=duplicateNotices.entries().next().value;clearTimeout(timer);first.remove();duplicateNotices.delete(first)}
  const item=make('div',undefined,'tg-duplicate-notice');item.append(glyph('check'),make('span',title+' duplicada · omitida'+(names.length>1?' (+'+(names.length-1)+' omitidas)':'')));
  region.append(item);const timer=setTimeout(()=>{item.remove();duplicateNotices.delete(item)},3500);duplicateNotices.set(item,timer);
 }
 function markStoreDuplicate(m,trackId,title){
  const id=Number(m?.id);if(!Number.isSafeInteger(id)||!trackId)return;
  duplicates.set(id,trackId);
  // Only count duplicates from the current download, never from unrelated history.
  if(!stageRows.has(id)&&(!job||stageOwner!==job||id<=job.after||!eligibleUpload(audioInfo(m))))return;
  if(stageRows.get(id)?.skipped)return;
  stageRows.set(id,{...stageRows.get(id),complete:true,skipped:true,failed:false,preparing:null});
  telemetry.stop(id);showDuplicateNotice(title||audioInfo(m)?.title||audioInfo(m)?.file);scheduleStagePaint();
 }
 function ensureDuplicateIndex(catalog=getCatalog()){
  if(catalogSnapshot!==catalog||!duplicateIndex){catalogSnapshot=catalog;duplicateIndex=createStoreDuplicateIndex(catalog);catalogById=duplicateIndex.byId;duplicateResults.clear()}
  return duplicateIndex;
 }
 function checkDuplicate(m,catalog,{retry=false}={}){
  const info=audioInfo(m);if(!info)return false;const id=Number(m.id);
  if(submitted.has(id)){duplicates.delete(id);return true}
  const verified=stageRows.get(id);if(!retry&&verified?.complete&&verified.skipped&&duplicates.has(id))return true;
  const index=ensureDuplicateIndex(catalog),signature=JSON.stringify([info.title,info.artist,info.duration,retry]);
  const cached=duplicateResults.get(id);
  const match=cached?.signature===signature?cached.match:index.find(info,{retry:true});
  if(cached?.signature!==signature)duplicateResults.set(id,{signature,match});
  if(match){markStoreDuplicate(m,match.id,info.title);return true}
  duplicates.delete(id);if(retry&&verified?.skipped)stageRows.set(id,{obtained:false,compressed:false,uploaded:false,complete:false,skipped:false,failed:false});return false
 }
 const alreadyThere=id=>submitted.has(id)||duplicates.has(id);
 function noticeOnce(current,event,title,body){if(!live()||!current)return;const key=current.after+':'+event,storage='noise.store.notices.v1.'+encodeURIComponent(uid);let seen=[];try{seen=JSON.parse(localStorage.getItem(storage)||'[]');if(!Array.isArray(seen))seen=[]}catch{}current.notices??=new Set();if(current.notices.has(key)||seen.includes(key))return;current.notices.add(key);try{localStorage.setItem(storage,JSON.stringify([...seen,key].slice(-80)))}catch{}onNotice(event,title,body)}
 const note=s=>{if(live()){const message=String(s||'');if(main.hidden){global.textContent=message;return}global.textContent='';status.textContent=message}};
 function persist(){return record?put(uid,record):false}
 function clearPreview(){clearTimeout(previewTimer);previewTimer=0;previewId=null;host.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load()});preview.replaceChildren();host.querySelectorAll('[data-tg-inline-preview]').forEach(el=>el.replaceChildren());for(const u of urls)URL.revokeObjectURL(u);urls=[];previewId=null}
 function clearDetails(){for(const d of details.values())if(d.coverUrl)URL.revokeObjectURL(d.coverUrl);details.clear()}
 function dropDetails(id){const d=details.get(id);if(d?.coverUrl)URL.revokeObjectURL(d.coverUrl);details.delete(id)}
 function clearView(){clearTimeout(recoveryTimer);recoveryTimer=0;clearDuplicateNotices();telemetry.reset();closeStageTooltip();stageRows.clear();stageOwner=null;status.textContent='';importedIds.clear();paintStages();clearTimeout(uploadRetryTimer);uploadRetryTimer=0;clearPreview();clearDetails();rows.clear();submitted.clear();duplicates.clear();duplicateIndex=null;duplicateResults.clear();catalogById.clear();catalogSnapshot=null;expanded.clear();sections.clear();suggestions=[];suggestionOffset='';suggestionQuery='';page=0;requested=false;lastActivity=0;job=null;likesPending=null;stopPoll();paintQuery();closeCombo();paintSuggestions()}
 function rememberAudio(m,file,tags={}){const id=Number(m.id),old=details.get(id)||{};const next={...old,downloaded:true,analyzed:true,size:file.size,title:tags.title||old.title||'',artist:tags.artist||old.artist||'',album:tags.album||old.album||'',date:tags.year||tags.date||old.date||''};if(tags.cover instanceof Blob){if(old.coverUrl)URL.revokeObjectURL(old.coverUrl);next.coverUrl=URL.createObjectURL(tags.cover)}details.set(id,next);return next}
 function refreshControls(){if(!live())return;for(const el of host.querySelectorAll('[data-tg-upload],[data-tg-all],[data-tg-refresh],[data-tg-query] button,[data-tg-link-form] button,[data-tg-disconnect]'))el.disabled=busy||!peer;const available=job?autoCandidates(job):[...rows.values()],n=available.filter(m=>eligibleUpload(audioInfo(m))&&!alreadyThere(Number(m.id))).length;for(const el of host.querySelectorAll('[data-tg-upload],[data-tg-all]'))el.disabled=parentBusy()||!!conflictRetry||!n;q('[data-tg-all]').textContent=uploadInProgress?(uploadPaused?'Pausando…':'Pausar'):uploadPaused?'Reanudar':'Subir audios'+(n?' ('+n+')':'');if(uploadInProgress&&!likesActive)q('[data-tg-all]').disabled=uploadPaused;else if(uploadPaused&&peer&&!busy&&!likesActive)q('[data-tg-all]').disabled=false;linkForm.querySelector('button').disabled=busy||!peer;for(const el of host.querySelectorAll('[data-tg-query] button,[data-tg-upload],[data-tg-all],[data-tg-disconnect]'))if(likesActive)el.disabled=true;const resend=q('[data-tg-resend]');resend.disabled=busy||!peer||!requested||!job?.linkError||!job?.link;const clear=q('[data-tg-clear-tasks]');if(clear)clear.disabled=cancelHold||busy||likesActive||!!directAutoTask||uploadInProgress||retryUnansweredBusy||!!conflictRetry;const cancel=q('[data-tg-cancel-current]'),resume=q('[data-tg-release-cancel]');cancel.hidden=!(job&&!job.link?.queueKey&&!job.recoveryDone&&!likesActive&&!likesPending&&!cancelHold);cancel.disabled=cancelInFlight;resume.hidden=!cancelHold;resume.disabled=cancelInFlight||busy||polling||!peer;if(cancelHold){q('[data-tg-all]').disabled=true;linkForm.querySelector('button').disabled=true;for(const el of host.querySelectorAll('[data-tg-upload],[data-tg-query] button'))el.disabled=true}onIntegratedState(integratedState())}
 function setBusy(value){busy=value;refreshControls();if(!value)progress.hidden=true;paintStages()}
 function stopPoll(){clearTimeout(timer);timer=0}
 function paintQuery(){paintStages();const box=q('[data-tg-meter]');box.hidden=!job;if(!job)return;const resend=q('[data-tg-resend]');resend.hidden=!(requested&&job.linkError&&job.link);resend.disabled=busy||!peer||!requested;const o=jobOutcome(job),bar=q('[data-tg-meter-bar]');q('[data-tg-meter-label]').textContent=(job.paused?'Consulta en pausa':job.stopped?'Espera detenida':job.linkError&&requested?'El bot no pudo leer la playlist':o.done&&o.unconfirmed?'Recuperando respuestas':o.done?'Consulta terminada':job.zeroReported&&job.expected===null?'El bot aún no ve las canciones':job.kind==='playlist'&&job.expected>0&&o.processed>=job.expected?'Esperando Finished…':job.kind==='album'&&!job.clicked?'Esperando GET ALL…':'Recibiendo respuestas')+' · '+o.received+' audios'+(o.missing?' · '+o.missing+' no encontrados':'')+(job.expected!==null?' · '+Math.min(o.processed,job.expected)+' / '+job.expected:'')+(o.done&&o.unconfirmed?' · '+o.unconfirmed+' sin confirmar':'');q('[data-tg-stop]').hidden=!requested;bar.hidden=!requested&&job.expected===null;if(job.expected===null){bar.max=1;bar.removeAttribute('value')}else{bar.max=Math.max(1,job.expected);bar.value=job.expected===0?1:Math.min(o.processed,job.expected)}}
 function beginJob(kind,boundary,link=null){retryUnansweredResult='';resetDashboard();paintStages();job={kind,link,linkError:false,after:boundary,expected:kind==='track'||kind==='inline'?1:kind==='album'&&Number.isSafeInteger(link?.expected)&&link.expected>0?link.expected:null,results:new Map(),positions:new Map(),finished:false,zeroReported:false,totalMessageId:0,stopped:false,clicked:false};stageOwner=job;requested=true;lastActivity=Date.now();uploadPaused=false;saveTask();paintQuery();refreshControls()}
 function observe(m){if(!job||!requested||Number(m.id)<=job.after)return;const text=String(m.message||'');if(!m.out){const auto=getAllButton(m)||(['album','link'].includes(job.kind)?singleAlbumButton(m):null),manual=!auto&&storeBotChoices(m).length>0;if(Number(m.id)>=(job.needsUserAt||0)){if(!auto&&(manual||/\b(?:please (?:choose|select|confirm|reply|log in|sign in)|verification required|requires? (?:a )?(?:response|confirmation)|captcha)\b/i.test(text))&&job.choiceAnswered!==Number(m.id)){job.needsUser=true;job.needsUserAt=Number(m.id)}else if(audioInfo(m)||finishedResponse(text)||auto){job.needsUser=false;job.needsUserAt=Number(m.id)}}if(['playlist','link'].includes(job.kind)&&playlistLinkError(text)){job.linkError=true;noticeOnce(job,'notifyStoreResend','Nøise · Reenviar link','El bot no pudo leer la playlist. Abre Tienda y pulsa Reenviar link.');note('El bot no pudo obtener la playlist. Puedes reenviar el mismo enlace.')}if(!job.clicked&&playlistConfirmation(text,job.link))noticeOnce(job,'notifyStoreConfirm','Nøise · Confirmación del bot','El bot recibió la playlist de '+collectionExpected(text)+' canciones. Revisa la confirmación en Tienda.');const ordinal=audioOrdinal(text);if(ordinal&&collectionJob(job.kind)){job.positions??=new Map();job.positions.set(Number(m.id),ordinal.index);job.expected=Math.max(job.expected||0,ordinal.total)}const n=collectionExpected(text);if(collectionJob(job.kind)&&n!==null){if(n===0)job.zeroReported=true;else if(Number(m.id)>=job.totalMessageId){job.expected=Math.max(job.expected||0,n);job.totalMessageId=Number(m.id)}}if(finishedResponse(text))job.finished=true}if(audioInfo(m))job.results.set(Number(m.id),'audio');else if(!m.out&&(missingTrack(text)||['album','link'].includes(job.kind)&&albumTrackFailure(text)))job.results.set(Number(m.id),'missing');else job.results.delete(Number(m.id))}
 function finishJob(){if(!job||!requested)return false;if((albumReplyTimedOut(job,Date.now()-lastActivity)||unknownLinkReplyTimedOut(job,Date.now()-lastActivity))&&navigator.onLine&&!document.hidden){job.albumTimedOut=true;job.finishedAt=0}const o=jobOutcome(job);if(!o.done)return false;requested=false;job.finishedAt=o.unconfirmed?0:cursor;stopPoll();saveTask();if(o.unconfirmed)scheduleIncompleteRecovery(job);rememberDashboard();paintQuery();refreshControls();if(!busy)note((job.kind==='album'&&o.unconfirmed?'Álbum incompleto · recuperando respuestas':'Consulta finalizada')+' · '+o.received+' audios'+(o.missing?' · '+o.missing+' no encontrados':'')+(o.unconfirmed?' · '+o.unconfirmed+' sin confirmar':''));return true}
 async function selectAll(c,current){
  if(!requested||job!==current||!collectionJob(current.kind)||current.clickPending||current.finished||current.linkError)return;
  // Accept GET ALL, or the unique audio option in an explicit one-track album reply.
  const selection=m=>getAllButton(m)||(['album','link'].includes(current.kind)?singleAlbumButton(m):null);
  const m=[...rows.values()].filter(m=>Number(m.id)>current.after&&Number(m.id)>(current.autoSelectedAt||0)&&selection(m)&&collectionExpected(m.message)!==0).sort((a,b)=>Number(b.id)-Number(a.id))[0];if(!m||current.clicked&&(!current.autoSelectedAt||jobOutcome(current).received>0))return;
  if(current.clickUncertain&&jobOutcome(current).received>(current.clickReceived||0)){
   current.clicked=true;current.autoSelectedAt=Number(m.id);current.needsUser=false;current.onClicked?.();saveTask();return
  }
  if(current.clickRetryAt>Date.now())return;
  current.clickPending=true;current.clickReceived=jobOutcome(current).received;if(!busy)note('GET ALL detectado · enviando selección automáticamente…');
  try{
   await timedTelegram(c.invoke(new api.messages.GetBotCallbackAnswer({peer,msgId:Number(m.id),data:botCallbackData(selection(m))})),20000,'Telegram no confirmó GET ALL');
   if(live()&&job===current){current.clicked=true;current.autoSelectedAt=Number(m.id);current.clickUncertain=false;current.needsUser=false;current.needsUserAt=Math.max(current.needsUserAt||0,Number(m.id));lastActivity=Date.now();current.onClicked?.();saveTask();if(requested&&!busy)note('Selección automática. Esperando audios…')}
  }catch(e){if(live()&&job===current){current.clickUncertain=true;current.clickRetryAt=Date.now()+15000;if(floodWait(e))cooldown=Math.max(cooldown,Date.now()+Math.max(30,Number(e.seconds)||60)*1000);saveTask();if(requested&&!busy)note('No se confirmó GET ALL. Se comprobarán las respuestas antes de reintentar.')}}
  finally{current.clickPending=false}
 }
 q('[data-tg-resend]').onclick=async()=>{
  const current=job;if(!live()||busy||!peer||!requested||!current?.linkError||!current.link)return;
  const c=client;setBusy(true);stopPoll();note('Reenviando el mismo enlace…');
  try{
   const sent=await c.sendMessage(peer,{message:current.link.url});
   if(!live()||client!==c||job!==current)return;
   const boundary=Number(sent.id);if(!Number.isSafeInteger(boundary)||boundary<=current.after)throw Error('Telegram no devolvió un nuevo ID de consulta.');
   // Keep the job object: the Likes importer is already waiting on it.
   // Ignore messages from the rejected attempt and persist the new boundary.
   after=boundary;cursor=boundary;Object.assign(current,{after:boundary,expected:null,results:new Map(),positions:new Map(),recoveryAttempts:0,finished:false,zeroReported:false,totalMessageId:0,stopped:false,clicked:false,linkError:false});
   current.recoveryIds=[];current.storageIds=new Map();current.finishedAt=0;resetDashboard();paintStages();current.onResent?.(boundary);saveTask();lastActivity=Date.now();note('Enlace reenviado. Esperando respuesta del bot…');
  }catch(e){if(live()&&job===current)note(errorText(e)+' · Puedes reenviar el enlace nuevamente.')}
  finally{if(live()&&job===current){setBusy(false);paint();if(requested)void refresh()}}
 };
 q('[data-tg-stop]').onclick=()=>{if(likesActive){spotifyStore?.pause();return}if(!requested||!job)return;requested=false;job.stopped=true;stopPoll();saveTask();paintQuery();refreshControls();note('Se detuvo la espera local; no se canceló el bot.')};
 function schedule(delay=Date.now()-lastActivity<120000?4500:15000){stopPoll();if(live()&&peer&&requested&&!document.hidden)timer=setTimeout(()=>void refresh(),Math.max(delay,cooldown-Date.now()))}
 function rememberSession(){if(!client||!record)return;const saved=client.session.save();if(typeof saved==='string'&&saved){record.session=saved;if(!persist())note('No se pudo guardar la sesión en este dispositivo.')}}
 function ask(label,type='text'){
  return new Promise((resolve,reject)=>{
   if(!live())return reject(Error('Cancelado'));openProvider('telegram');credential.replaceChildren();credential.hidden=false;
   const form=make('form'),l=make('label',label),i=make('input'),ok=make('button','Continuar','primary'),cancel=button('Cancelar');i.className='field';i.type=type;i.required=true;i.autocomplete=type==='password'?'off':'one-time-code';l.append(i);form.append(l,ok,cancel);credential.append(form);i.focus();pending={reject};
   cancel.onclick=()=>{pending=null;i.value='';credential.hidden=true;reject(Error('Cancelado'))};
   form.onsubmit=e=>{e.preventDefault();e.stopPropagation();const v=i.value;i.value='';pending=null;credential.hidden=true;resolve(v)};
  })
 }
 async function disconnect(revoke=false,forget=false){
  stopPoll();clearTimeout(searchTimer);searchSerial++;pending?.reject(Error('Cancelado'));pending=null;credential.hidden=true;const old=client;client=null;peer=null;
  clearView();after=0;cursor=0;if(forget){remove(uid);record=null;forgetTask()}refreshBanner();
  if(old){if(revoke)try{await old.invoke(new api.auth.LogOut())}catch{}try{await old.disconnect()}catch{}}
  if(live()){settleSearch(false);main.hidden=true;login.hidden=false;resolvePanel.hidden=true;q('[data-tg-disconnect]').hidden=true;connection.textContent='Sin conexión';login.reset();login.querySelector('button').disabled=false;setBusy(false)}
 }
 async function connect(saved,phone=''){
  if(busy||!live())return;setBusy(true);login.querySelector('button').disabled=true;global.textContent='Conectando a Telegram…';resolvePanel.hidden=true;
  try{
   const lib=await import('../vendor/telegram-browser.mjs');if(!live())return;
   api=lib.Api;const c=new lib.TelegramClient(new lib.StringSession(saved.session||''),saved.apiId,saved.apiHash,{connectionRetries:2,reconnectRetries:2,floodSleepThreshold:0});client=c;
   await c.start({phoneNumber:async()=>{if(!phone)throw Error('SESSION_EXPIRED');return phone},phoneCode:async()=>{if(!phone)throw Error('SESSION_EXPIRED');return ask('Código de Telegram')},password:async()=>ask('Contraseña de verificación en dos pasos','password'),emailAddress:async()=>ask('Correo de verificación','email'),emailVerification:async()=>ask('Código de correo'),onError:e=>{throw e}});
   if(!live()||client!==c){await c.disconnect();return}
   record={...saved,session:c.session.save()};rememberSession();
   const resolved=await resolveStorePeer(c,api);if(!live()||client!==c)return;
   peer=resolved.peer;clearView();let savedTask;try{savedTask=JSON.parse(localStorage.getItem(taskKey)||'null')}catch{}const latest=Array.from(await c.getMessages(peer,{limit:1})||[]);if(!live()||client!==c)return;after=Math.max(0,...latest.map(m=>Number(m.id)).filter(Number.isSafeInteger));cursor=after;cancelHold=savedTask?.cancelled===true;if(savedTask&&!cancelHold&&['track','inline','playlist','album','link'].includes(savedTask.kind)&&Number.isSafeInteger(savedTask.after)&&savedTask.after>0&&(!savedTask.peerId||savedTask.peerId===String(peer?.userId||''))){after=cursor=savedTask.after;beginJob(savedTask.kind,after,savedTask.link);job.clicked=!!savedTask.clicked;job.autoSelectedAt=Number(savedTask.autoSelectedAt)||0;job.clickUncertain=!!savedTask.clickUncertain;job.clickReceived=Number(savedTask.clickReceived)||0;job.needsUser=!!savedTask.needsUser;job.needsUserAt=Number(savedTask.needsUserAt)||0;job.choiceAnswered=Number(savedTask.choiceAnswered)||0;if(Number.isSafeInteger(savedTask.expected)&&savedTask.expected>0)job.expected=savedTask.expected;job.finishedAt=0;job.recoveryAttempts=Math.min(3,Math.max(0,Number(savedTask.recoveryAttempts)||0));job.recoveryIds=(Array.isArray(savedTask.ids)?savedTask.ids:[]).filter(id=>Number.isSafeInteger(id)&&id>after);job.storageIds=new Map((Array.isArray(savedTask.storageIds)?savedTask.storageIds:[]).filter(x=>Array.isArray(x)&&Number.isSafeInteger(x[0])&&typeof x[1]==='string'));const failed=restoreStoreFailures(savedTask.failures,job.recoveryIds);for(const [id,row] of failed)stageRows.set(id,row);job.autoSeen=new Set(failed.keys());for(const id of savedTask.submitted||[])if(Number.isSafeInteger(id))submitted.add(id);for(const pair of savedTask.imported||[])if(Array.isArray(pair)&&Number.isSafeInteger(pair[0])&&typeof pair[1]==='string')importedIds.set(pair[0],pair[1]);uploadPaused=!!savedTask.paused;saveTask()}
   connection.textContent='Conectado · @'+resolved.username;refreshBanner();login.reset();login.hidden=true;main.hidden=false;q('[data-tg-disconnect]').hidden=false;global.textContent='';note(job?'Consulta recuperada. Buscando las respuestas originales…':'Tienda limpia. Envía un enlace para empezar.');paint();
  }catch(e){const msg=errorText(e),invalid=/SESSION_EXPIRED|AUTH_KEY_UNREGISTERED|SESSION_REVOKED/i.test(msg);await disconnect(false,invalid);if(live()){if(record&&!invalid){login.hidden=true;resolvePanel.hidden=false}note(invalid?'La sesión caducó. Conecta Telegram otra vez.':msg)}}
  finally{if(live()){login.querySelector('button').disabled=false;setBusy(false);if(requested)void refresh()}}
 }
 login.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();if(busy)return;const id=Number(login.elements.apiId.value),hash=login.elements.apiHash.value.trim(),phone=login.elements.phone.value.trim();if(!Number.isSafeInteger(id)||id<=0||!/^[a-f0-9]{32}$/i.test(hash)||!/^\+[1-9]\d{6,14}$/.test(phone)){note('Revisa las credenciales y el teléfono.');return}login.elements.apiHash.value='';void connect({apiId:id,apiHash:hash,session:''},phone)});
 q('[data-tg-retry]').onclick=()=>{if(record&&!busy)void connect(record)};
 q('[data-tg-forget]').onclick=()=>{if(!busy)void disconnect(false,true)};
 q('[data-tg-disconnect]').onclick=async()=>{if(!busy&&await storeConfirm('Desconectar Telegram','¿Cerrar la sesión de Telegram en este dispositivo?','Desconectar')&&live()&&!busy){clearPreview();void disconnect(true,true)}};
 function pager(container,n,current,change){container.replaceChildren();if(n<=1)return;const bar=make('div',undefined,'tg-pager'),prev=button('Anterior'),next=button('Siguiente');prev.disabled=current===0;next.disabled=current===n-1;prev.onclick=()=>change(current-1);next.onclick=()=>change(current+1);bar.append(prev,make('span',(current+1)+' / '+n,'sub'),next);container.append(bar)}
 function glyph(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+name);svg.append(use);return svg}
 function catalogTrack(m){const id=Number(m.id),known=importedIds.get(id)||duplicates.get(id),catalog=getCatalog();if(catalogSnapshot!==catalog)checkDuplicate(m);const actual=importedIds.get(id)||duplicates.get(id)||known;return actual?catalogById.get(actual)||catalog.find(t=>t.id===actual):null}
 function artOf(info,d,t){const el=make('span',undefined,'tg-art'),src=t?coverForTrack(t)||d?.coverUrl:d?.coverUrl;if(src){const img=make('img');img.src=src;img.alt='';img.loading='lazy';img.decoding='async';img.onerror=()=>el.replaceChildren(glyph('music'));el.append(img)}else el.append(glyph('music'));return el}
 const stageTiles=[['complete','Total','download'],['obtained','Audio obtenido','music'],['compressed','Compresión','library'],['uploaded','Subida','cloud'],['sent','Subidos','check'],['skipped','Repetidos','copy'],['failed','Conflictos','info']];
 let stageTooltip=null,stageAnchor=null,tooltipKey='',tooltipTimer=0;
 const mb=n=>(n/1000000).toFixed(2)+' MB',speed=n=>(n*8/1000000).toFixed(2)+' Mbps';
 const elapsedText=n=>Math.floor(n/60)+'m '+Math.floor(n%60)+'s';
 function closeStageTooltip(){
  clearInterval(tooltipTimer);tooltipTimer=0;
  stageAnchor?.setAttribute('aria-expanded','false');stageTooltip?.remove();stageTooltip=null;stageAnchor=null;tooltipKey='';
 }
 function positionStageTooltip(){
  if(!stageTooltip||!stageAnchor?.isConnected)return;
  const wrap=q('[data-tg-dashboard]'),w=wrap.getBoundingClientRect(),a=stageAnchor.getBoundingClientRect(),h=stageTooltip.offsetHeight;
  const available=(window.visualViewport?.height||window.innerHeight);
  const above=a.top-h-8;
  const y=a.bottom+h+8<available-90||above<8?a.bottom+6:above;
  stageTooltip.style.top=(Math.max(8,Math.min(y,available-h-8))-w.top)+'px';
 }
 const rowsById=id=>rows.get(id);
 let retryUnansweredBusy=false,retryUnansweredResult='',conflictRetry=null,conflictRetryNote='',conflictVisible=30;
 const parentBusy=()=>!!(busy||polling||requested||likesActive||directAutoTask||uploadRetryTimer||uploadInProgress||retryUnansweredBusy);
 function currentBotChoices(){
  if(!job||!requested||!job.needsUser||job.choicePending||job.needsUserAt<=job.after)return null;
  const m=rows.get(job.needsUserAt);if(!m||job.choiceAnswered===Number(m.id))return null;
  if(getAllButton(m)||job.kind==='album'&&singleAlbumButton(m))return null;const choices=storeBotChoices(m);return choices.length?{messageId:Number(m.id),options:choices.map(({key,label})=>({key,label}))}:null
 }
 async function selectIntegratedChoice(messageId,key){
  const current=job,c=client,choice=currentBotChoices();if(!live()||!c||!peer||!choice||choice.messageId!==messageId||!navigator.onLine||Date.now()<cooldown)return false;
  const m=rows.get(messageId),selected=storeBotChoices(m).find(x=>x.key===key);if(!selected)return false;
  current.choicePending=true;refreshControls();
  try{await timedTelegram(c.invoke(new api.messages.GetBotCallbackAnswer({peer,msgId:messageId,data:botCallbackData(selected.button)})),20000,'Telegram no confirmó la selección');
   if(!live()||job!==current||client!==c)return false;
   current.choiceAnswered=messageId;if(current.needsUserAt<=messageId)current.needsUser=false;lastActivity=Date.now();saveTask();note('Opción seleccionada. Esperando respuesta…');return true
  }catch(e){if(live()&&job===current){if(floodWait(e))cooldown=Math.max(cooldown,Date.now()+Math.max(30,Number(e.seconds)||60)*1000);note(errorText(e))}return false}
  finally{current.choicePending=false;if(live()&&job===current){refreshControls();schedule(0)}}
 }
 function integratedState(){
  const pending=!!job&&!job.recoveryDone&&!job.stopped;
  const outcome=job?jobOutcome(job):null;
  const tracks=job&&['album','track'].includes(job.kind)?[...job.results].filter(([,type])=>type==='audio').map(([id])=>{
   const r=stageRows.get(id)||{},confirmed=submitted.has(id),m=rows.get(id),info=audioInfo(m),source=sourceFromMessage(m);
   return {messageId:id,spotifyId:source.match(/^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})(?:[/?#]|$)/)?.[1]||'',deezerId:source.match(/^https:\/\/(?:www\.)?deezer\.com\/track\/(\d{1,20})(?:[/?#]|$)/)?.[1]||'',title:info?.title||'',artist:info?.artist||'',duration:info?.duration||0,confirmed,trackId:importedIds.get(id)||duplicates.get(id)||null,skipped:duplicates.has(id)||!!r.skipped,unsupported:!!info&&!eligibleUpload(info)&&!confirmed,failed:!!r.failed,failedStage:r.failedStage||'',download:!!r.obtained,compress:!!r.compressed,upload:!!r.uploaded,downloadActive:telemetry.active('obtained',id),compressActive:telemetry.active('compressed',id),uploadActive:telemetry.active('uploaded',id),downloadPercent:telemetry.percent('obtained',id),compressPercent:telemetry.percent('compressed',id),uploadPercent:telemetry.percent('uploaded',id)}
  }):[];
  const progress=job&&['album','track'].includes(job.kind)?integratedImportProgress({expected:job.expected,processed:outcome.processed,waiting:requested&&!outcome.done,recovering:!requested&&outcome.unconfirmed>0,done:!!job.recoveryDone,rows:tracks}):null;
  return {ready:!!peer&&!!client,locked:cancelHold||cancelInFlight||parentBusy()||!!conflictRetry||pending||!!spotifyStore?.hasPending?.(),link:job?.link||null,done:!!job?.recoveryDone,needsUser:!!job?.needsUser&&pending,paused:!!uploadPaused||!!job?.stopped,partial:job?.kind==='album'&&!requested&&jobOutcome(job).unconfirmed>0,received:job?jobOutcome(job).received:0,expected:job?.expected??null,recoveryExhausted:(job?.recoveryAttempts||0)>=3,progress,tracks,choices:currentBotChoices(),choosing:!!job?.choicePending}
 }
 const retryLocked=()=>parentBusy()||!!conflictRetry||!peer||!canImport();
 const stageLabel=s=>({download:'Descarga',compress:'Compresión',upload:'Subida a R2'})[s]||'Procesamiento';
 async function retryConflict(id){
  const original=stageRows.get(id),m=rows.get(id),current=job;
  if(!live()||retryLocked()||!original?.failed||!original.failedStage||!eligibleUpload(audioInfo(m)))return;
  conflictRetry={id,title:original.title||audioInfo(m)?.title||'Audio',mode:'stage',stage:original.failedStage,progress:0};conflictRetryNote='';refreshControls();paintStageTooltip();
  const valid=()=>live()&&job===current&&!!peer;
  try{
   const result=await runConflictRetry({canContinue:valid,onAttempt:mode=>{conflictRetry.mode=mode;conflictRetry.progress=0;conflictRetry.status='Recuperando el archivo original desde Telegram';paintStageTooltip()},attempt:async mode=>{
    const latest=stageRows.get(id);await upload([m],{retry:true,retryMode:'full',retryState:{...original,storageId:latest?.storageId||original.storageId},shouldStop:()=>!valid(),onConfirmed:(mid,outcome)=>{if(current)spotifyStore.confirmRecovered(current.after,audioInfo(rows.get(mid)),outcome)}});
    return valid()&&(alreadyThere(id)||stageRows.get(id)?.uploaded===true);
   }});
   if(valid()){if(result.ok)conflictRetryNote=conflictRetry.title+' · recuperada correctamente.';else{const last=stageRows.get(id);setStage(id,{failed:true,failedStage:last?.failedStage||original.failedStage,error:last?.error||result.error?.message||'No se pudo completar el reintento',storageId:last?.storageId||original.storageId});conflictRetryNote=conflictRetry.title+' · no se pudo recuperar tras dos intentos.'}}
  }finally{conflictRetry=null;if(valid()){rememberDashboard();paint();if(tooltipKey==='failed')paintStageTooltip()}}
 }
 async function retryUnanswered(){
  const current=job,c=client;
  if(!live()||!current||!c||retryLocked()||(!dashboardCounts().unconfirmed&&!missingRecoveryRefs(current).length))return;
  retryUnansweredBusy=true;retryUnansweredResult='Revisando respuestas…';paintStageTooltip();
  const original=new Map(current.results),recovered=[];let offsetId=0,newest=cursor;
  try{
   if(!navigator.onLine)throw Error('Sin conexión a internet');
   if(Date.now()<cooldown)throw Error('Telegram limitó las consultas. Intenta más tarde.');
   // Re-read the original request boundary, not merely the last 50 messages.
   // Keep existing results and never resend the whole playlist.
   requested=true;polling=true;
   try{
    for(;;){
     const batch=Array.from(await timedTelegram(c.getMessages(peer,{limit:100,minId:current.after,...(offsetId?{offsetId}:{})}),40000,'Telegram no respondió en 40 segundos')||[]);
     if(!live()||client!==c||job!==current||current.cancelled)return;
     for(const m of batch){capture(m);const id=Number(m.id);if(Number.isSafeInteger(id))newest=Math.max(newest,id)}
     if(batch.length<100)break;
     const next=Math.min(...batch.map(m=>Number(m.id)).filter(Number.isSafeInteger));
     if(!Number.isFinite(next)||next<=current.after)break;
     if(offsetId&&next>=offsetId)throw Error('Telegram no avanzó la consulta. Reintenta.');
     offsetId=next;
    }
    cursor=newest;
   }finally{if(job===current){requested=false;polling=false;stopPoll()}}
   if(!live()||job!==current||current.cancelled)return;
   for(const [id,type] of current.results){if(type!=='audio'||original.get(id)==='audio')continue;const m=rows.get(id);if(m&&eligibleUpload(audioInfo(m)))recovered.push(m)}
   const remaining=dashboardCounts().unconfirmed+missingRecoveryRefs(current).length;current.finishedAt=remaining?0:cursor;saveTask();
   retryUnansweredResult=recovered.length?recovered.length+' audios recuperados.':remaining?'Telegram no devolvió nuevas respuestas.':'Respuestas recuperadas.';
   rememberDashboard();paint();
   if(recovered.length){
    if(canImport())await upload(recovered,{fromLikes:!!likesPending,retry:true,onConfirmed:(id,outcome)=>spotifyStore.confirmRecovered(current.after,audioInfo(rows.get(id)),outcome)});
    else retryUnansweredResult+=' Usa Subir audios cuando termine la operación activa.';
   }
   if(live()&&job===current)note(retryUnansweredResult);
  }catch(e){if(floodWait(e))cooldown=Date.now()+Math.max(30,Number(e.seconds)||60)*1000;retryUnansweredResult=errorText(e);if(live()&&job===current)note(retryUnansweredResult)}
  finally{retryUnansweredBusy=false;if(live()&&job===current){rememberDashboard();paint();notifyDirectCompletion(current);if(tooltipKey==='failed')paintStageTooltip()}}
 }
 function paintStageTooltip(){
  if(!stageTooltip||!stageAnchor?.isConnected){closeStageTooltip();return}
  const key=tooltipKey,counts=dashboardCounts(),s=job||stageRows.size?counts:lastDashboard||counts;
  const outcomeKey=key==='sent'?'uploaded':key,summary=['complete','sent','skipped','failed'].includes(key),snap=telemetry.snapshot(key),progress=storeRingProgress(s[outcomeKey]||0,summary?s.total:s.workTotal);
  const title=stageTiles.find(x=>x[0]===key)?.[1]||'Progreso';
  const pending=summary?s.pending:stageRows.size?[...stageRows.values()].filter(row=>!row[key]&&!row.skipped&&!row.failed).length:Math.max(0,s.workTotal-(s[key]||0));
  const metrics=[['Resultado',progress.label],['Pendientes',String(pending)]];
  if(key==='sent'||key==='skipped'||key==='failed'){metrics.push(['Total de la tanda',String(s.total)]);if(key==='failed')metrics.push(['No encontrados',String(s.missing||0)],['Sin respuesta',String(s.unconfirmed||0)]);}
  else if(key==='complete'){
   metrics.push(['Audios obtenidos',String(s.obtained)],['Comprimidos',String(s.compressed)],['Subidos',String(s.uploaded)],['Omitidos',String(s.skipped)],['Fallidos',String(s.failed)]);
  }else{
   const profile=storeDeviceProfile(navigator,lowConsumption),baseLimit=key==='obtained'?profile.downloadLimit:key==='compressed'?profile.encodeLimit:profile.uploadLimit,limit=uploadInProgress&&Number.isFinite(queueState?.adaptiveLimit)?Math.min(baseLimit,queueState.adaptiveLimit):baseLimit;
   metrics.push(['Procesos activos',snap.active.length+' / '+limit]);
   if(uploadInProgress&&queueState?.adaptiveLimited)metrics.push(['Modo inteligente',(queueState.adaptiveCritical?'Un proceso total · ':'')+(queueState.adaptiveReason||'Recuperación gradual')]);
   if(key==='obtained'){metrics.push(['Motivo',queueReason||'Sin actividad'],['En cola',String(queueState?.queued||0)],['Reconexiones',String(telegramRecoveryCount)],['Grandes reservados',String(queueState?.deferred||0)]);if(queueState?.blocked==='memory')metrics.push(['Memoria de originales',mb(queueState.rawBytes)])}
   if(key==='uploaded')metrics.push(['Comprimidos esperando',String(Math.max(0,[...stageRows.values()].filter(x=>x.compressed&&!x.uploaded&&!x.skipped&&!x.failed).length-snap.active.length))]);
   if(key==='compressed'){
    metrics.push(['Leyendo metadatos',String([...stageRows.values()].filter(x=>x.preparing==='metadata').length)],['Esperando decodificación',String([...stageRows.values()].filter(x=>x.preparing==='decode-wait').length)]);
    metrics.push(['Velocidad de proceso',snap.active.length?snap.rate.toFixed(1)+'× tiempo real':'—'],['Formato','MP3 · 128 kbps']);
    if(snap.output>0){metrics.push(['Tamaño generado',mb(snap.output)]);if(snap.input>0)metrics.push(['Reducción',(100*(1-snap.output/snap.input)).toFixed(1)+'%'])}
   }else{
    metrics.push(['Velocidad de transferencia',snap.active.length?speed(snap.rate):'—'],['Transferidos',snap.amount||snap.total?mb(snap.amount):'—']);
    if(snap.total)metrics.push(['Tamaño conocido',mb(snap.total)]);
   }
   if(snap.elapsed)metrics.push(['Tiempo transcurrido',elapsedText(snap.elapsed)]);
  }
  const partial=snap?.active||[];
  const status=partial.length?'En proceso':s.total?(pending===0?'Completado':uploadInProgress?'En cola':requested?'Recibiendo audios':s.failed?'Conflictos registrados':'Sin actividad'):'Sin descargas';
  stageTooltip.querySelector('.tg-tech-title').textContent=title;
  stageTooltip.querySelector('.tg-tech-state').textContent=status;
  const grid=stageTooltip.querySelector('.tg-tech-grid'),canRetry=!!job&&!!peer&&s.unconfirmed>0,disabled=retryLocked();
  const signature=JSON.stringify([metrics,canRetry,disabled,retryUnansweredBusy,key==='failed'?[retryUnansweredResult,conflictRetryNote,!!conflictRetry]:'' ]);
  if(grid.dataset.signature!==signature){
   grid.dataset.signature=signature;
   grid.replaceChildren(...metrics.flatMap(([label,value])=>{
    if(label!=='Sin respuesta'||key!=='failed'||!canRetry)return [make('span',label),make('strong',value)];
    const actions=make('div',undefined,'tg-tech-retry-row'),retry=button(retryUnansweredBusy?'Revisando…':'Reintentar','tg-tech-retry');retry.disabled=disabled;retry.onclick=()=>void retryUnanswered();actions.append(make('strong',value),retry);return [make('span',label),actions];
   }));
   if(key==='failed'&&retryUnansweredResult)grid.append(make('small',retryUnansweredResult,'tg-tech-retry-note'));
   if(key==='failed'&&conflictRetryNote)grid.append(make('small',conflictRetryNote,'tg-tech-retry-note'));
   if(key==='failed'&&disabled&&!conflictRetry&&!retryUnansweredBusy)grid.append(make('small','Reintentos disponibles al terminar la tanda principal.','tg-tech-retry-note'));
  }
  const rows=stageTooltip.querySelector('.tg-tech-active');
  const outcomes=['sent','skipped','failed'].includes(key);
  const shown=outcomes?[...stageRows].reverse().filter(([id,state])=>key==='sent'?state.uploaded:key==='skipped'?state.skipped:state.failed||conflictRetry?.id===id):[];
  const limit=key==='failed'?conflictVisible:30;
  const missing=key==='failed'&&job?[...job.results].filter(([,type])=>type==='missing').map(([id])=>String(rowsById(id)?.message||'El bot no encontró el audio').slice(0,180)):[];
  const listSignature=JSON.stringify([key,partial.slice(0,5).map(x=>[x.title,x.percent]),shown.slice(0,limit).map(([id,s])=>[id,s.title,s.error,s.failedStage,s.failed]),shown.length,missing,disabled,conflictRetry,limit]);
  if(rows.dataset.signature!==listSignature){
   rows.dataset.signature=listSignature;const scroll=stageTooltip.scrollTop;rows.replaceChildren();
   for(const item of partial.slice(0,5)){
    const row=make('div',undefined,'tg-tech-file'),name=make('span',item.title||'Audio'),percent=Number.isFinite(item.percent)?Math.round(item.percent)+'%':'…';
    row.append(name,make('strong',percent));const meter=make('progress');meter.max=100;if(Number.isFinite(item.percent))meter.value=item.percent;row.append(meter);rows.append(row);
   }
   for(const [id,state] of shown.slice(0,limit)){
    const item=make('div',undefined,'tg-tech-outcome'),head=make('div',undefined,'tg-tech-outcome-heading'),title=state.title||details.get(id)?.title||audioInfo(rowsById(id))?.title||'Audio';
    head.append(make('strong',title));
    if(key==='failed'&&state.failedStage&&eligibleUpload(audioInfo(rowsById(id)))){
     const b=button(conflictRetry?.id===id?'Reintentando…':'Reintentar','tg-tech-retry');b.disabled=disabled;b.onclick=()=>void retryConflict(id);head.append(b);
    }
    item.append(head,make('small',key==='failed'?state.error||'Error de procesamiento':key==='skipped'?'Omitida · ya existe':'Subida confirmada','sub'));
    if(key==='failed'&&conflictRetry?.id===id){item.append(make('small','Intento '+(conflictRetry.mode==='stage'?'1':'2')+' de 2 · '+(conflictRetry.status||stageLabel(conflictRetry.stage)),'tg-conflict-attempt'));const meter=make('progress');meter.max=100;if(Number.isFinite(conflictRetry.progress))meter.value=conflictRetry.progress;item.append(meter)}
    rows.append(item);
   }
   if(key==='failed'){for(const msg of missing.slice(0,Math.max(0,limit-shown.length)))rows.append(make('small',msg,'sub'));if(shown.length+missing.length>limit){const more=button('Mostrar más','tg-tech-retry');more.onclick=()=>{conflictVisible+=30;paintStageTooltip()};rows.append(more)}}
   stageTooltip.scrollTop=scroll;
  }
  rows.hidden=!rows.children.length;positionStageTooltip();
 }
 function openStageTooltip(tile,key){
  if(stageAnchor===tile){closeStageTooltip();return}
  closeStageTooltip();stageAnchor=tile;tooltipKey=key;tile.setAttribute('aria-expanded','true');
  const panel=make('section',undefined,'tg-tech-tooltip'),head=make('div',undefined,'tg-tech-head'),titles=make('div'),close=button('','tg-tech-close');
  panel.id='tg-stage-technical';panel.setAttribute('role','region');panel.setAttribute('aria-label','Detalles técnicos de '+stageTiles.find(x=>x[0]===key)[1]);close.setAttribute('aria-label','Cerrar detalles');close.append(glyph('close'));close.onclick=closeStageTooltip;
  titles.append(make('strong','','tg-tech-title'),make('small','','tg-tech-state'));head.append(titles,close);panel.append(head,make('div',undefined,'tg-tech-grid'),make('div',undefined,'tg-tech-active'));
  q('[data-tg-dashboard]').append(panel);stageTooltip=panel;paintStageTooltip();tooltipTimer=setInterval(paintStageTooltip,750);
 }
 const tooltipOutside=e=>{if(stageTooltip&&!stageTooltip.contains(e.target)&&!stageAnchor?.contains(e.target))closeStageTooltip()};
 const tooltipEscape=e=>{if(e.key==='Escape'&&stageTooltip){const anchor=stageAnchor;closeStageTooltip();anchor?.focus()}};
 document.addEventListener('pointerdown',tooltipOutside);document.addEventListener('keydown',tooltipEscape);

 function paintStages(){
  clearTimeout(stagePaintTimer);stagePaintTimer=0;if(!live())return;const box=q('[data-tg-stages]'),wrap=q('[data-tg-dashboard]');if(!box||!wrap)return;
  const active=!!(requested||likesActive||directAutoTask||uploadInProgress||uploadRetryTimer);
  const actual=dashboardCounts(),s=job||stageRows.size?actual:lastDashboard||actual;
  onTransferProgress({total:s.total||0,complete:s.complete||0,percent:s.total?100*s.complete/s.total:0,active:!!active});onIntegratedState(integratedState());
  if(!host.isConnected||document.hidden)return;
  wrap.dataset.empty=String(!s.total);wrap.dataset.uploading=String(uploadInProgress);
  const idle=q('[data-tg-idle]');idle.hidden=active;idle.textContent=s.total?(s.pending?'Pendientes de procesar · '+s.pending:s.failed?'Tanda procesada · '+s.failed+' conflictos':'Tanda completada'):'Sin descargas activas';
  if(!box.firstChild){
   const summary=make('div',undefined,'tg-batch-summary'),outcomes=make('div',undefined,'tg-batch-outcomes'),phases=make('div',undefined,'tg-batch-phases');
   function tile(key,title,ico,compact=false){
    const tile=button('','tg-stat-tile'+(compact?' tg-outcome-tile':key==='complete'?' tg-total-tile':'')),copy=make('div',undefined,'tg-stat-copy'),value=make('small',undefined,'tg-stat-value');
    tile.dataset.stage=key;tile.setAttribute('aria-expanded','false');tile.setAttribute('aria-controls','tg-stage-technical');tile.onclick=()=>openStageTooltip(tile,key);
    if(compact){tile.append(glyph(ico),make('strong',title),value);return tile}
    const ring=make('div',undefined,'tg-stat-ring'),inner=make('span',undefined,'tg-stat-icon');ring.setAttribute('role','progressbar');ring.setAttribute('aria-label',title);ring.setAttribute('aria-valuemin','0');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('class','tg-ring-svg');svg.setAttribute('aria-hidden','true');
    for(const cls of ['tg-ring-track','tg-ring-fill']){const circle=document.createElementNS(ns,'circle');circle.setAttribute('class',cls);circle.setAttribute('cx','24');circle.setAttribute('cy','24');circle.setAttribute('r','20');circle.setAttribute('fill','none');circle.setAttribute('stroke-width','5');if(cls==='tg-ring-fill'){circle.setAttribute('stroke-dasharray',String(2*Math.PI*20));circle.style.strokeDashoffset=String(2*Math.PI*20);circle.setAttribute('transform','rotate(-90 24 24)')}svg.append(circle)}
    inner.append(glyph(ico));ring.append(svg,inner);copy.append(make('strong',title),value);tile.append(ring,copy);return tile;
   }
   for(const [key,title,ico] of stageTiles){const compact=['sent','skipped','failed'].includes(key),element=tile(key,title,ico,compact);if(compact)outcomes.append(element);else if(key==='complete')summary.append(element);else phases.append(element)}
   summary.append(outcomes);box.append(summary,phases);
  }
  for(const tile of box.querySelectorAll('[data-stage]')){
   const key=tile.dataset.stage,value=tile.querySelector('.tg-stat-value'),metric=key==='sent'?'uploaded':key;
   if(['sent','skipped','failed'].includes(key)){value.textContent=String(s[metric]||0);continue}
   const f=storeRingProgress(s[key]||0,key==='complete'?s.total:s.workTotal),ring=tile.querySelector('.tg-stat-ring'),arc=ring.querySelector('.tg-ring-fill'),offset=String(f.offset);
   if(arc.style.strokeDashoffset!==offset)arc.style.strokeDashoffset=offset;
   ring.setAttribute('aria-valuemax',String(f.total||1));ring.setAttribute('aria-valuenow',String(f.value));ring.setAttribute('aria-valuetext',f.total?f.label:'Sin descargas');
   const label=key==='complete'?f.label+' · '+s.pending+' pendientes':f.label;if(value.textContent!==label)value.textContent=label;
  }
  box.dataset.failed=String(s.failed);
 }
 let stagePaintTimer=0,listPaintTimer=0;
 function scheduleStagePaint(){if(!stagePaintTimer)stagePaintTimer=setTimeout(()=>{stagePaintTimer=0;paintStages()},250)}
 function scheduleListPaint(){if(!listPaintTimer)listPaintTimer=setTimeout(()=>{listPaintTimer=0;if(live())paint()},uploadInProgress?1000:250)}
 function setStage(id,patch){if(!stageRows.has(id))return;const prior=stageRows.get(id),next={...prior,...patch};if(Object.keys(patch).every(k=>prior[k]===next[k]))return;stageRows.set(id,next);scheduleStagePaint()}
 function botActivity(messages,all){
  messages.replaceChildren();const latest=all.filter(m=>!m.out&&!audioInfo(m)&&(m.message||m.replyMarkup)).slice(0,3);if(!latest.length)return;
  const log=make('details',undefined,'tg-log tg-activity');log.open=sections.get('log')!==false;log.addEventListener('toggle',()=>sections.set('log',log.open));
  const header=make('summary'),icon=make('span',undefined,'tg-bot-symbol');icon.append(glyph('disc'));header.append(icon,make('strong','Actividad del bot'),glyph('down'));log.append(header);
  const timeline=make('div',undefined,'tg-bot-timeline');let options=false;
  for(const m of latest){const raw=String(m.message||'Respuesta interactiva del bot').slice(0,500),item=make('div',undefined,'tg-bot-event');options||=!!m.replyMarkup;const playlist=(raw.match(/https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]{22}\b/)||[])[0];
   if(playlist&&spotifyStoreLink(playlist)){item.append(make('strong','Playlist detectada','tg-bot-chip'));const link=make('a',undefined,'tg-bot-link');link.href=playlist;link.target='_blank';link.rel='noopener noreferrer';link.append(glyph('spotify'),make('span',playlist),glyph('external'));item.append(link);for(const line of raw.split('\n'))if(!line.includes(playlist)&&!/^\W*Playlist\s*:/i.test(line)&&line.trim())item.append(make('p',line,'sub'))}
   else if(finishedResponse(raw)){item.append(make('span',raw,'tg-bot-chip'))}
   else{item.append(make('p',raw,'sub'))}
   timeline.append(item);
  }
  log.append(timeline);if(options){const link=make('a','Abrir en Telegram','secondary tg-bot-open');link.href='https://t.me/DeezLoadApp';link.target='_blank';link.rel='noopener noreferrer';log.append(link)}messages.append(log)
 }
 function section(id,key,title,sub,iconName,body,defaultOpen=false){
  const el=make('details',undefined,'tg-detail'),stateKey=id+':'+key;el.open=sections.has(stateKey)?sections.get(stateKey):defaultOpen;
  const summary=make('summary'),icon=make('span',undefined,'tg-section-icon'),copy=make('span',undefined,'tg-detail-copy'),chevron=glyph('down');icon.append(glyph(iconName));copy.append(make('strong',title),make('small',sub,'sub'));chevron.classList.add('tg-chevron');summary.append(icon,copy,chevron);el.append(summary,body);el.addEventListener('toggle',()=>{sections.set(stateKey,el.open)});return el
 }
 function metaLine(list,name,value){const row=make('div'),label=make('dt',name),val=make('dd',value||'No disponible');row.append(label,val);list.append(row)}
 function makeCard(m){
  const info=audioInfo(m),id=Number(m.id),d=details.get(id)||{},imported=alreadyThere(id),card=make('article',undefined,'tg-audio-card'),top=button('','tg-card-heading'),copy=make('span',undefined,'tg-copy'),state=make('span',duplicates.has(id)?'Ya existe':imported?'Importado':stageRows.get(id)?.failed?'Conflicto':stageRows.get(id)?.compressed?'Comprimido':d.downloaded?'Descargado':'Recibido','tg-state'+(imported?' complete':'')),chevron=glyph('down');
  const matched=catalogTrack(m),title=matched?.title||d.title||info.title||info.file||'Audio',artist=matched?.artist||d.artist||info.artist||'Artista no disponible',opened=expanded.has(id),quality=matched?.quality||d.quality,album=matched?.album||d.album,description=[quality?quality+' kbps':'',artist,album].filter(Boolean).join(' · ');
  copy.append(make('strong',title),make('small',description,'sub'));chevron.classList.add('tg-chevron');top.setAttribute('aria-expanded',String(opened));top.append(artOf(info,d,matched),copy,state,chevron);top.onclick=()=>{if(expanded.has(id))expanded.delete(id);else expanded.add(id);paint()};const heading=make('div',undefined,'tg-row-heading');heading.append(top);if(matched&&openTrackMenu){const more=button('','tg-row-more');more.setAttribute('aria-label','Opciones de '+title);more.append(glyph('more'));more.onclick=()=>openTrackMenu(matched.id);heading.append(more)}card.append(heading);card.classList.toggle('tg-open',opened);
  if(!opened)return card;
  const stages=make('ol',undefined,'tg-stages'),done=audioStages({analyzed:d.analyzed,downloaded:d.downloaded,imported});['Recibido','Analizado','Descargado','Importado'].forEach((label,i)=>{const step=make('li',undefined,done[i]?'done':''),mark=make('span',done[i]?'✓':String(i+1));step.append(mark,make('small',label));stages.append(step)});card.append(stages);
  const meta=make('dl',undefined,'tg-meta-list');metaLine(meta,'Canción',title);metaLine(meta,'Artista',artist);if(album)metaLine(meta,'Álbum',album);else metaLine(meta,'Álbum','Pendiente de lectura');if(d.date)metaLine(meta,'Fecha',String(d.date));if(info.duration)metaLine(meta,'Duración',Math.floor(info.duration/60)+':'+String(Math.floor(info.duration%60)).padStart(2,'0'));
  card.append(section(id,'meta','Metadatos','Información del audio','edit',meta,true));
  const source=sourceFromMessage(m),src=make('div',undefined,'tg-detail-body');if(source){const a=make('a',source);a.href=source;a.target='_blank';a.rel='noopener noreferrer';const copyLink=button('Copiar');copyLink.onclick=async()=>{try{await navigator.clipboard.writeText(source);note('Enlace copiado.')}catch{note('No se pudo copiar el enlace.')}};src.append(a,copyLink)}else src.append(make('p','El bot no adjuntó un enlace de origen verificable.','sub'));
  card.append(section(id,'source','Fuente original','Enlace proporcionado por el bot','link',src,false));
  const file=make('dl',undefined,'tg-meta-list'),size=((d.size||info.size)/1e6).toFixed(2)+' MB';metaLine(file,'Formato',info.extension.toUpperCase());metaLine(file,'Tamaño',size);if(info.file)metaLine(file,'Archivo',info.file);if(info.duration)metaLine(file,'Bitrate aproximado',Math.round((d.size||info.size)*8/info.duration/1000)+' kbps');metaLine(file,'Estado',imported||d.downloaded?'Descargado':'Disponible en Telegram');
  card.append(section(id,'file','Archivo '+(imported||d.downloaded?'descargado':'recibido'),info.extension.toUpperCase()+' · '+size,'download',file,false));
  const result=make('div',undefined,'tg-result-body'),resultRow=make('div',undefined,'tg-result-row'),resultCopy=make('div',undefined,'tg-copy'),actions=make('div',undefined,'tg-row-actions'),play=button('Escuchar'),up=button(duplicates.has(id)?'Ya existe':imported?'Importado':'Subir','primary');
  resultCopy.append(make('strong',title),make('small',artist+' · '+size,'sub'));play.disabled=matched?false:busy||likesActive||info.size>MAX||imported;up.disabled=parentBusy()||!!conflictRetry||imported||!eligibleUpload(info);play.onclick=()=>matched?playCatalogTrack?.(matched.id):void listen(m);up.onclick=()=>{if(!parentBusy()&&!conflictRetry)void upload([m]).catch(e=>note(errorText(e)))};actions.append(play,up);resultRow.append(artOf(info,d,matched),resultCopy,actions);const inline=make('div');inline.dataset.tgInlinePreview=String(id);result.append(resultRow,inline);
  if(d.error)result.append(make('p',d.error,'sub'));if(!eligibleUpload(info))result.append(make('p','Formato no compatible con el importador.','sub'));
  card.append(section(id,'result','Resultado',imported?'Audio incorporado a tu biblioteca.':'Audio disponible para revisar e importar.','check',result,true));return card
 }
 function paint(){
  clearTimeout(listPaintTimer);listPaintTimer=0;if(!live())return;if(!host.isConnected||document.hidden){paintStages();return}const all=[...rows.values()].sort((a,b)=>Number(b.id)-Number(a.id)),files=all.filter(m=>audioInfo(m)),view=pageResults(files,page);page=view.index;
  q('[data-tg-count]').textContent=files.length+' '+(files.length===1?'audio':'audios')+' · '+files.filter(m=>submitted.has(Number(m.id))).length+' importados'+(files.some(m=>duplicates.has(Number(m.id)))?' · '+files.filter(m=>duplicates.has(Number(m.id))).length+' ya existentes':'');
  botActivity(q('[data-tg-responses]'),all);
  const list=q('[data-tg-results]'),playing=host.querySelector('.tg-preview audio')?.parentElement;list.replaceChildren();if(!files.length)list.append(make('p','Los audios aparecerán aquí cuando el bot responda.','tg-empty sub'));
  if(files.length===1&&!sections.has('initial-open')){expanded.add(Number(files[0].id));sections.set('initial-open',true)}
  for(const m of view.items)list.append(makeCard(m));
  if(playing&&previewId!=null){const el=list.querySelector('[data-tg-inline-preview="'+previewId+'"]');if(el)el.append(playing);else preview.append(playing)}
  pager(q('[data-tg-pager]'),view.total,page,i=>{page=i;paint()});paintQuery();refreshControls()
 }
 function capture(m,allowOutgoing=false){const id=Number(m?.id);if(!Number.isSafeInteger(id)||id<=after||m.out&&!allowOutgoing&&String(m.viaBotId||'')!==String(peer?.userId||''))return false;const prev=rows.get(id),wasDuplicate=duplicates.has(id);rows.set(id,m);observe(m);const info=audioInfo(m);if(info&&job&&status.textContent==='Tienda limpia. Envía un enlace para empezar.')note('');if(info&&job&&stageOwner===job&&job.results.get(id)==='audio'){if(!stageRows.has(id))stageRows.set(id,{title:info.title||info.file,obtained:false,compressed:false,uploaded:false,skipped:false,failed:!eligibleUpload(info),error:eligibleUpload(info)?'':'Formato incompatible'});checkDuplicate(m);}else if(info)checkDuplicate(m);return wasDuplicate!==duplicates.has(id)||!prev||prev.message!==m.message||!!audioInfo(prev)!==!!audioInfo(m)||!!getAllButton(prev)!==!!getAllButton(m)}
 async function refresh(){
  if(!live()||!peer||!client||!requested||polling||document.hidden||Date.now()<cooldown){schedule();return}
  polling=true;const c=client,base=after,current=job,floor=pollFloor(base,cursor);
  try{
   let offsetId=0,changed=false,newest=cursor;for(;;){const batch=await timedTelegram(c.getMessages(peer,{limit:50,minId:floor,...(current?.finishedAt?{maxId:current.finishedAt+1}:{}),...(offsetId?{offsetId}:{})}),40000,'Telegram no respondió a la consulta en 40 segundos');if(!live()||client!==c||base!==after||job!==current||!requested)return;const arr=Array.from(batch||[]);for(const m of arr){changed=capture(m)||changed;if(Number.isSafeInteger(Number(m.id)))newest=Math.max(newest,Number(m.id))}if(arr.length<50)break;const next=Math.min(...arr.map(x=>Number(x.id)).filter(Number.isSafeInteger));if(!Number.isFinite(next)||next<=floor)break;if(offsetId&&next>=offsetId)throw Error('Telegram no avanzó la paginación. Reintentando…');offsetId=next}
   cursor=newest;saveTask();if(rows.size>MAX_HISTORY){const ids=oldStoreHistoryIds(rows,current?.after??after);for(const id of ids){if(previewId===id)clearPreview();rows.delete(id);dropDetails(id);expanded.delete(id);submitted.delete(id);duplicates.delete(id);duplicateResults.delete(id);importedIds.delete(id);for(const key of ['meta','source','file','result'])sections.delete(id+':'+key)}changed=true}
   if(changed){lastActivity=Date.now();paint()}else paintQuery();await selectAll(c,current);if(!live()||client!==c||job!==current||!requested)return;const finished=finishJob();if(!likesActive&&!likesPending){void autoUploadDirect(current);if(finished)notifyDirectCompletion(current)}
  }catch(e){if(live()){if(/FLOOD_WAIT|FloodWait/i.test(String(e?.errorMessage||e?.message)))cooldown=Date.now()+Math.max(30,Number(e.seconds)||60)*1000;note(errorText(e))}}
  finally{polling=false;refreshControls();schedule()}
 }
 q('[data-tg-refresh]').onclick=()=>{if(!requested){note(job?'La consulta terminó o se detuvo. Envía otra solicitud.':'Envía un enlace o selecciona una canción primero.');return}void refresh()};
 function onVisible(){if(document.hidden){stopPoll();clearPreview()}else if(peer){if(host.isConnected)paint();if(requested)void refresh();if(job&&!likesActive&&!likesPending){if(!job.link?.queueKey)job.recoveryAttempts=0;void autoUploadDirect(job);if(storeRecoveryNeeded(jobOutcome(job),missingRecoveryRefs(job).length))scheduleIncompleteRecovery(job)}}}
 document.addEventListener('visibilitychange',onVisible);window.addEventListener('online',onVisible);
 void pruneDiskAudio();
 const largeKey=m=>diskKey(JSON.stringify([uid,String(peer?.userId||'bot'),String(m?.media?.document?.id||m?.id),audioInfo(m)?.size]));
 const clearLargeFile=m=>{if(m)void largeKey(m).then(removeDiskAudio).catch(()=>{})};
 const STORE_STALL_MS=40000;let telegramRecovery=null,lastTelegramByte=0,lastTelegramRecovery=0,telegramRecoveryCount=0,queueState=null,queueReason='',idleQueueSince=0;
 const downloadTransfers=new Map();
 function timedTelegram(task,ms,label){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(label)),ms);Promise.resolve(task).then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})})}
 function floodWait(e){return /FLOOD_WAIT|FloodWait/i.test(String(e?.errorMessage||e?.message||''))}
 async function recoverTelegram(c,reason){
  if(telegramRecovery)return telegramRecovery;if(!live()||client!==c||!navigator.onLine)throw Error('Telegram sin conexión');
  if(Date.now()<cooldown)throw Error('Telegram está limitando las consultas');
  if(lastTelegramRecovery&&Date.now()-lastTelegramRecovery<STORE_STALL_MS)return;
  lastTelegramRecovery=Date.now();telegramRecoveryCount++;queueReason='Reconectando Telegram · '+reason;note(queueReason);
  const task=(async()=>{try{await timedTelegram(c.disconnect(),10000,'Telegram no cerró la conexión');if(!live()||client!==c)throw Error('Sesión interrumpida');await timedTelegram(c.connect(),20000,'Telegram no respondió al reconectar');if(!live()||client!==c)throw Error('Sesión interrumpida');rememberSession();lastTelegramByte=Date.now();queueReason='Telegram reconectado · reanudando audios';note(queueReason);if(requested)schedule(0)}catch(e){if(floodWait(e))cooldown=Date.now()+Math.max(30,Number(e.seconds)||60)*1000;queueReason=errorText(e);throw e}})();
  telegramRecovery=task;try{await task}finally{if(telegramRecovery===task)telegramRecovery=null}
 }
 async function downloadWithWatchdog(m,report,stopped){
  const id=Number(m.id);let lastError;
  for(let attempt=0;attempt<3;attempt++){
   if(!live()||stopped())throw Error('Descarga interrumpida');if(telegramRecovery)await telegramRecovery;
   if(Date.now()<cooldown)throw Error('Telegram está limitando las consultas. Reintentar.');
   const c=client;if(!c)throw Error('Telegram desconectado');
   const state={last:Date.now(),bytes:0,cancelled:false,finalizing:false,localBusy:false,controller:new AbortController()};downloadTransfers.set(id,state);
   let timer,task;
   try{
    task=fileFrom(m,(n,total)=>{if(state.cancelled)return;if(n>state.bytes){state.bytes=n;state.last=lastTelegramByte=Date.now()}report(n,total)},state);
    const stalled=new Promise((_,reject)=>{timer=setInterval(()=>{if(!live()||stopped()){state.cancelled=true;state.controller.abort();reject(Error('Descarga interrumpida'));return}if(!state.finalizing&&!state.localBusy&&Date.now()-state.last>=STORE_STALL_MS){state.cancelled=true;state.controller.abort();reject(Error('Telegram sin bytes durante 40 segundos'))}},1000)});
    return await Promise.race([task,stalled]);
   }catch(e){lastError=e;state.cancelled=true;state.controller.abort();clearInterval(timer);
    // A watchdog rejection does not terminate downloadMedia. Keep its slot
    // until the underlying promise settles, even when pausing or leaving Tienda.
    if(task){let settled=false;const drained=task.then(()=>{settled=true},()=>{settled=true});await Promise.race([drained,wait(1500)]);if(!settled&&live()&&!stopped()&&navigator.onLine&&!floodWait(e)){try{await recoverTelegram(c,errorText(e))}catch(err){lastError=err}}await drained}
    if(!live()||stopped()||state.finalizing||floodWait(e)||['AUDIO_STORAGE_UNAVAILABLE','AUDIO_INVALID_SOURCE'].includes(e?.code)||['QuotaExceededError','NotSupportedError','NotAllowedError'].includes(e?.name)){if(floodWait(e))cooldown=Date.now()+Math.max(30,Number(e.seconds)||60)*1000;throw e}
    if(attempt===2)break;
    if(Date.now()-lastTelegramByte>=STORE_STALL_MS||!c.connected){try{await recoverTelegram(c,errorText(e))}catch(err){lastError=err}}
    await wait(1000*(attempt+1));
   }finally{clearInterval(timer);if(downloadTransfers.get(id)===state)downloadTransfers.delete(id)}
  }throw lastError||Error('No se pudo descargar el audio');
 }
 async function fileFrom(m,report,state){
  const info=audioInfo(m);if(!info||!eligibleUpload(info)||(!state&&info.size>MAX))throw Error('Audio no válido o demasiado grande para vista previa.');
  const c=client,progressCallback=(n,t)=>{if(state?.cancelled)throw Error('Descarga cancelada');if(live()&&report)report(Number(n),Number(t))};
  const name=(info.file||((info.artist?info.artist+' - ':'')+(info.title||'Audio')+'.'+info.extension)).replace(/[\\/:*?"<>|]/g,'_');
  if(state&&storeDiskRoute(info.size,info.duration,info.extension,storeDeviceProfile(navigator,lowConsumption))){
   if(typeof c.iterDownload!=='function')throw Error('Telegram no ofrece descarga por bloques.');
   const check=()=>{if(!live()||client!==c||state.cancelled)throw Error('Descarga interrumpida.')};
   return storeDiskAudio({key:await largeKey(m),name,type:info.type,size:info.size,resume:true,check,onProgress:progressCallback,signal:state.controller.signal,
    onStorageBusy:busy=>{state.localBusy=busy;if(!busy)state.last=Date.now()},
    onSourceComplete:()=>{state.finalizing=true;state.controller.abort();queueReason='Archivo recibido · guardando y verificando en el dispositivo';},
    iterate:offset=>c.iterDownload(m,{offset,limit:info.size-offset,requestSize:512*1024,signal:state.controller.signal})});
  }
  Object.defineProperty(progressCallback,'isCanceled',{get:()=>!!state?.cancelled});
  const bytes=await c.downloadMedia(m,{progressCallback,signal:state?.controller.signal});
  if(!live()||client!==c||state?.cancelled)throw Error('Sesión interrumpida.');
  if(!bytes||typeof bytes==='string'||!Number.isFinite(bytes.byteLength)||bytes.byteLength<=0||(!state&&bytes.byteLength>MAX))throw Error('Archivo no válido.');
  return new File([bytes],name,{type:info.type})
 }
 async function listen(m){
  if(busy||likesActive||!peer)return;if(checkDuplicate(m)){paint();note('Esta canción ya está en tu biblioteca. Reprodúcela desde allí.');return}setBusy(true);paint();clearPreview();progress.hidden=false;progress.removeAttribute('value');note('Descargando vista previa…');
  try{const file=await fileFrom(m,(n,t)=>{if(t>0){progress.max=t;progress.value=n}});const tags=await extractTags(file).catch(()=>({}));if(!live())return;rememberAudio(m,file,tags);const url=URL.createObjectURL(file);urls.push(url);previewId=Number(m.id);expanded.add(previewId);sections.set(previewId+':result',true);paint();const card=make('div',undefined,'tg-preview');const audio=make('audio');audio.controls=true;audio.src=url;audio.preload='metadata';const save=make('a','Guardar archivo','secondary');save.href=url;save.download=file.name;const close=button('Cerrar vista previa');close.onclick=()=>{clearPreview();paint()};audio.addEventListener('ended',()=>{clearPreview();paint()},{once:true});previewTimer=setTimeout(()=>{if(audio.paused){clearPreview();paint()}},60000);audio.addEventListener('pause',()=>{if(!live()||previewId!==Number(m.id)||!audio.isConnected)return;clearTimeout(previewTimer);previewTimer=setTimeout(()=>{if(audio.paused&&previewId===Number(m.id)){clearPreview();paint()}},60000)});audio.addEventListener('play',()=>{clearTimeout(previewTimer)});card.append(audio,save,close);const target=host.querySelector('[data-tg-inline-preview="'+previewId+'"]')||preview;target.append(card);note('Audio listo para escuchar.')}catch(e){note(errorText(e))}finally{setBusy(false);paint()}
 }
 async function upload(messages,{fromLikes=false,retry=false,retryMode='',retryState=null,shouldStop=()=>false,onConfirmed=()=>{},moreMessages=()=>[],keepOpen=()=>false}={}){
  if(busy||!peer||!live()||likesActive&&!fromLikes||conflictRetry&&!retryMode||!canImport())return false;const previousStop=shouldStop;shouldStop=()=>previousStop()||(!fromLikes&&uploadPaused);saveTask();
  const scope=job||null;if(stageOwner!==scope||!scope&&!stageRows.size){resetDashboard();stageOwner=scope}
  // One quick indexed check on Telegram metadata, including explicit retries.
  const local=getCatalog();ensureDuplicateIndex(local);
  for(const m of messages){if(!eligibleUpload(audioInfo(m))||submitted.has(Number(m.id)))continue;const id=Number(m.id);if(!stageRows.has(id))stageRows.set(id,{obtained:false,compressed:false,uploaded:false,complete:false,skipped:false,failed:false});if(checkDuplicate(m,local,{retry}))onConfirmed(id,'duplicate');}
  if(retry&&duplicateNoticeQueue.length){clearTimeout(duplicateNoticeTimer);flushDuplicateNotices();}
  const knownDocuments=new Map();for(const m of messages){const doc=String(m.media?.document?.id||''),target=duplicates.get(Number(m.id))||importedIds.get(Number(m.id));if(doc&&target&&alreadyThere(Number(m.id)))knownDocuments.set(doc,target)}
  for(const m of messages){const id=Number(m.id),doc=String(m.media?.document?.id||''),target=knownDocuments.get(doc);if(target&&!alreadyThere(id)){markStoreDuplicate(m,target);onConfirmed(id,'duplicate')}}
  const todo=messages.filter(m=>eligibleUpload(audioInfo(m))&&!alreadyThere(Number(m.id)));
  const followers=new Map(),documents=new Map(),leaders=[],enqueued=new Set(todo.map(m=>Number(m.id)));for(const [order,m] of todo.entries()){const doc=String(m.media?.document?.id||'');if(doc&&documents.has(doc)){const leader=documents.get(doc);if(!followers.has(leader))followers.set(leader,[]);followers.get(leader).push(order)}else{if(doc)documents.set(doc,order);leaders.push(order)}}
  if(!todo.length&&!keepOpen()){rememberDashboard();paint();if(retry)note('No quedan audios nuevos pendientes.');return true;}
  for(const m of todo){const id=Number(m.id);if(!stageRows.get(id)?.complete){const old=stageRows.get(id)||{};stageRows.set(id,{title:old.title||audioInfo(m)?.title,obtained:retryMode==='stage'&&retryState?.failedStage!=='download'?!!old.obtained:false,compressed:retryMode==='stage'&&retryState?.failedStage==='upload'?!!old.compressed:false,uploaded:false,complete:false,skipped:false,failed:false,failedStage:retryMode?retryState?.failedStage:undefined,storageId:retryState?.storageId||old.storageId})}}
  saveTask();paintStages();clearPreview();uploadInProgress=true;setBusy(true);paint();note('');
  let received=0,lastProgressPaint=0,skippedDuring=0;const active=new Map(),completed=new Set(),failed=new Set();
  const paintProgress=(force=false)=>{if(!live())return;const now=performance.now();if(!force&&now-lastProgressPaint<100)return;lastProgressPaint=now;scheduleStagePaint();progress.hidden=false;const skipped=skippedDuring,total=todo.length-skipped;progress.max=Math.max(1,total);progress.value=Math.max(0,Math.min(total,received-skipped+[...active.values()].reduce((sum,n)=>sum+n,0)))};
  function confirm(order,{duplicate=false,id:trackId}={}){
   const id=Number(todo[order]?.id);if(!Number.isSafeInteger(id)||completed.has(id)||!live())return;
   completed.add(id);clearLargeFile(todo[order]);if(trackId)importedIds.set(id,trackId);if(duplicate){skippedDuring++;markStoreDuplicate(todo[order],trackId,details.get(id)?.title);}else{submitted.add(id);duplicates.delete(id);setStage(id,{complete:true,skipped:false,failed:false})}onConfirmed(id,duplicate?'duplicate':'imported');for(const follower of followers.get(order)||[]){const m=todo[follower],fid=Number(m.id),target=trackId||importedIds.get(id)||duplicates.get(id);if(target){markStoreDuplicate(m,target);completed.add(fid);skippedDuring++;onConfirmed(fid,'duplicate')}}saveTask();scheduleStagePaint();scheduleListPaint();
  }
  const itemFor=order=>{const m=todo[order];return {m,order,sourceId:String(m.id),durationHint:audioInfo(m)?.duration||0,retryStage:retryState?.failedStage,retryStorageId:retryState?.storageId||stageRows.get(Number(m.id))?.storageId||scope?.storageIds?.get(Number(m.id))}};
  function pull(){const incoming=moreMessages()||[],out=[],catalog=getCatalog();if(!incoming.length)return out;ensureDuplicateIndex(catalog);
   for(const m of incoming){const id=Number(m.id);if(enqueued.has(id)||!eligibleUpload(audioInfo(m)))continue;enqueued.add(id);
    if(!stageRows.has(id))stageRows.set(id,{title:audioInfo(m)?.title,obtained:false,compressed:false,uploaded:false,failed:false,skipped:false});
    if(submitted.has(id)){onConfirmed(id,'imported');continue}if(checkDuplicate(m,catalog)){onConfirmed(id,'duplicate');continue}
    const order=todo.length;todo.push(m);const doc=String(m.media?.document?.id||'');
    if(doc&&documents.has(doc)){const leader=documents.get(doc),lid=Number(todo[leader].id),target=importedIds.get(lid)||duplicates.get(lid);
     if(completed.has(lid)&&target){markStoreDuplicate(m,target);completed.add(id);skippedDuring++;onConfirmed(id,'duplicate');continue}
     if(!failed.has(lid)){if(!followers.has(leader))followers.set(leader,[]);followers.get(leader).push(order);continue}
    }
    if(doc)documents.set(doc,order);setStage(id,{failed:false,error:'',complete:false});out.push(itemFor(order));
   }if(incoming.length)scheduleStagePaint();return out;
  }
  try{
   const ok=await importStoreStream(leaders.map(itemFor),{
    lowConsumption,adaptiveMode,pull,keepOpen,onQueue:s=>{queueState=s;if(telegramRecovery){queueReason='Reconectando Telegram';return}if(s.serial){idleQueueSince=0;queueReason=s.down?'Archivo grande · guardando por bloques':s.encoding?'Archivo grande · preparando y comprimiendo':s.up?'Archivo grande · subiendo a R2':'Archivo grande · procesamiento individual'}else if(s.down){idleQueueSince=0;queueReason='Descargando audios'}else if(s.blocked==='deferred'||s.blocked==='heavy'){idleQueueSince=0;queueReason='Archivos grandes en espera de liberar memoria'}else if(s.blocked==='memory'){idleQueueSince=0;queueReason='Esperando liberar memoria para descargar'}else if(s.queued){queueReason='Audios pendientes de iniciar';if(!idleQueueSince)idleQueueSince=Date.now();if(Date.now()-idleQueueSince>=STORE_STALL_MS&&client&&navigator.onLine&&!document.hidden){idleQueueSince=Date.now();void recoverTelegram(client,'Hay audios pendientes sin descarga activa').catch(e=>{queueReason=errorText(e)})}}else{idleQueueSince=0;queueReason=s.encoding||s.up||s.ready?'Procesando archivos ya recibidos':requested?'Esperando nuevas respuestas válidas':'Cola de descarga vacía'}},localFirst:true,retryMode,sourceScope:JSON.stringify([uid,String(peer?.userId||'bot'),scope?.after??'history']),
    preflight:(items,fresh)=>{if(fresh===local)return items;ensureDuplicateIndex(fresh);const pending=[];for(const item of items){if(checkDuplicate(item.m,fresh,{retry})){received++;confirm(item.order,{duplicate:true,id:duplicates.get(Number(item.m.id))})}else pending.push(item)}paintStages();return pending},
    shouldStop:()=>!live()||shouldStop(),
    sizeOf:({m})=>audioInfo(m)?.size||8*1024*1024,
    estimateOutput:({m})=>Math.max(1024*1024,(audioInfo(m)?.duration||240)*16000+65536),
    download:async({m,order})=>{
     const id=Number(m.id);
     if(alreadyThere(id)){received++;if(duplicates.has(id))confirm(order,{duplicate:true,id:duplicates.get(id)});paintProgress(true);return null}
     if(conflictRetry?.id===id){conflictRetry.status='Descargando audio';conflictRetry.progress=0;}active.set(id,0);telemetry.update('obtained',id,{active:true,title:audioInfo(m)?.title||audioInfo(m)?.file,amount:0,total:audioInfo(m)?.size||0,percent:0});paintProgress();
     try{
      const file=await downloadWithWatchdog(m,(n,total)=>{if(total>0&&active.has(id)){active.set(id,Math.max(0,Math.min(1,n/total)));if(conflictRetry?.id===id)conflictRetry.progress=100*active.get(id);telemetry.update('obtained',id,{amount:n,total,percent:100*active.get(id)});paintProgress()}},shouldStop);
      if(!live())return null;
      details.set(id,{...(details.get(id)||{}),downloaded:true,size:file.size});telemetry.update('obtained',id,{active:false,amount:file.size,total:file.size,percent:100});setStage(id,{obtained:true});return file;
     }finally{telemetry.update('obtained',id,{active:false});active.delete(id);received++;paintProgress(true)}
    },
    onConfirmed:confirm,
    onStage:(order,stage)=>{
     const id=Number(todo[order]?.id);if(!live()||!Number.isSafeInteger(id))return;const prev=details.get(id)||{};
     if(stage.id)importedIds.set(id,stage.id);if(stage.storageId&&stageRows.get(id)?.storageId!==stage.storageId){setStage(id,{storageId:stage.storageId});if(scope){scope.storageIds??=new Map();scope.storageIds.set(id,stage.storageId)}saveTask()}
     if(conflictRetry?.id===id&&stage.status!=='error'){conflictRetry.status=({metadata:'Leyendo metadatos','decode-wait':'Esperando decodificación',decoding:'Decodificando',encoding:'Comprimiendo',pending:'Audio preparado',cover:'Preparando portada',uploading:'Subiendo a R2',completed:'Subida confirmada',duplicate:'Ya existe'})[stage.status]||stage.status;conflictRetry.progress=['encoding','uploading','pending','completed','duplicate'].includes(stage.status)?Number(stage.progress)||0:null;}
     const title=stage.title||prev.title||audioInfo(todo[order])?.title||'Audio';
     if(stage.status==='metadata'||stage.status==='decode-wait')setStage(id,{preparing:stage.status});else if(['decoding','encoding','pending','cover','uploading','completed','duplicate','error','invalid'].includes(stage.status))setStage(id,{preparing:null});
     if(stage.status==='metadata'||stage.status==='decode-wait'||stage.status==='decoding'||stage.status==='encoding'||stage.status==='error')details.set(id,{...prev,stage:stage.status,error:stage.error||'',title:stage.title||prev.title});
     const p=Math.max(0,Math.min(100,Number(stage.progress)||0));
     if(stage.status==='encoding')telemetry.update('compressed',id,{active:true,title,percent:p,amount:p/100*(stage.duration||0),total:stage.duration||0});
     else if(stage.status==='decoding')telemetry.update('compressed',id,{active:true,title,percent:0,amount:0,total:stage.duration||0});
     else if(stage.status==='pending'&&p===100||['cover','uploading','completed'].includes(stage.status)){
      telemetry.update('compressed',id,{active:false,title,percent:100,amount:stage.duration||0,total:stage.duration||0,...(stage.outputBytes>0?{input:stage.inputBytes||0,output:stage.outputBytes}:{})});
     }
     if(stage.status==='uploading')telemetry.update('uploaded',id,{active:true,title,percent:stage.transferTotal?100*stage.transferBytes/stage.transferTotal:p,...(Number.isFinite(stage.transferBytes)?{amount:stage.transferBytes}:{}),...(stage.transferTotal>0?{total:stage.transferTotal}:{})});
     if(stage.status==='completed'){telemetry.update('uploaded',id,{active:false,title,percent:100,...(stage.transferTotal>0?{amount:stage.transferTotal,total:stage.transferTotal}:{})})}
     if(['error','invalid','duplicate'].includes(stage.status))telemetry.stop(id);scheduleStagePaint();
     if(stage.status==='completed'||stage.status==='duplicate'||stage.status==='ready'){details.set(id,{...prev,stage:stage.status,error:'',title:stage.title||prev.title,artist:stage.artist||prev.artist,album:stage.album||prev.album,...(stage.status==='completed'?{quality:stage.quality}:{})})}
     if(['cover','uploading','completed'].includes(stage.status)||(stage.status==='pending'&&stage.progress===100))setStage(id,{obtained:true,compressed:true});
     if(stage.status==='completed')setStage(id,{uploaded:true,complete:true,failed:false,failedStage:null,error:''});
     if(stage.status==='duplicate')markStoreDuplicate(todo[order],stage.id,title);
     if(['error','invalid'].includes(stage.status)){failed.add(id);setStage(id,{failed:true,failedStage:stage.failedStage||'download',storageId:stage.storageId||stageRows.get(id)?.storageId,error:stage.error||'Error de procesamiento'});for(const follower of followers.get(order)||[]){const fid=Number(todo[follower].id);failed.add(fid);setStage(fid,{failed:true,failedStage:'download',error:'El archivo equivalente no pudo subirse. Reintentar.'})}if(navigator.onLine&&!shouldStop())saveTask();scheduleListPaint()}
    }
   });
   if(live()){const first=[...failed].map(id=>stageRows.get(id)?.error).find(Boolean);note((ok?'Audios procesados':'Importación interrumpida')+' · '+completed.size+' de '+todo.length+' confirmados'+(failed.size?' · '+failed.size+' fallidos':'')+(first?' · '+first:'')+'.')}
   return ok;
  }catch(e){if(e?.code==='STORE_CATALOG_RETRY')throw e;note(errorText(e));return false}
  finally{uploadInProgress=false;idleQueueSince=0;queueState=null;telemetry.stopAll();if(live()){rememberDashboard();setBusy(false);notifyDirectCompletion(scope);paint()}}
 }
 // Keep the checkpoint until all bot responses have been accounted for.
 function missingRecoveryRefs(current){return (current?.recoveryIds||[]).filter(id=>!rows.has(id)&&!submitted.has(id))}
 function scheduleIncompleteRecovery(current){
  if(!current||job!==current||current.stopped||uploadPaused||likesActive||likesPending||current.recoveryDone||recoveryTimer||!live())return;
  const attempts=current.recoveryAttempts||0;if(attempts>=3)return;
  const delay=[15000,45000,120000][attempts];
  recoveryTimer=setTimeout(()=>{recoveryTimer=0;if(!live()||job!==current||current.stopped||uploadPaused||document.hidden||!navigator.onLine)return;if(retryLocked()){scheduleIncompleteRecovery(current);return}if(!storeRecoveryNeeded(jobOutcome(current),missingRecoveryRefs(current).length))return;current.recoveryAttempts=attempts+1;saveTask();void retryUnanswered()},Math.max(delay,cooldown-Date.now()));
 }
 function notifyDirectCompletion(current){if(!live()||job!==current||likesActive||likesPending||!current||current.recoveryDone||current.stopped||requested||uploadPaused||busy||directAutoTask||uploadInProgress||retryUnansweredBusy||uploadRetryTimer||!navigator.onLine)return;
  const outcome=jobOutcome(current),audios=autoCandidates(current),uploaded=audios.filter(m=>submitted.has(Number(m.id))).length,missing=missingRecoveryRefs(current);
  if(!outcome.done)return;
  if(storeRecoveryNeeded(outcome,missing.length)&&(!current.link?.queueKey||(current.recoveryAttempts||0)<3)){saveTask();scheduleIncompleteRecovery(current);if(!busy)note('Respuestas incompletas · '+outcome.processed+' / '+(current.expected??outcome.processed)+((current.recoveryAttempts||0)>=3?' · Revisa los conflictos y reintenta desde Tienda.':' · recuperando consulta original.'));return}
  // A completed attempt can fail without a per-file status. Never settle unseen work.
  if(current.link?.queueKey)for(const m of audios){const id=Number(m.id);if(current.autoSeen?.has(id)&&eligibleUpload(audioInfo(m))&&!alreadyThere(id)&&!stageRows.get(id)?.failed)setStage(id,{failed:true,error:'No se confirmó la subida del audio',failedStage:'upload'})}
  const allSettled=audios.every(m=>!eligibleUpload(audioInfo(m))||alreadyThere(Number(m.id))||current.link?.queueKey&&stageRows.get(Number(m.id))?.failed);
  if(!allSettled&&audios.some(m=>stageRows.get(Number(m.id))?.failed)){const failure=audios.map(m=>stageRows.get(Number(m.id))).find(r=>r?.failed);note('Importación detenida · '+(failure?.error||'Revisa Conflictos y reintenta.'));saveTask()}
  if(allSettled){
   if(current.link?.queueKey){
    const uploaded=audios.filter(m=>submitted.has(Number(m.id))).map(m=>({trackId:importedIds.get(Number(m.id))||null,title:stageRows.get(Number(m.id))?.title||audioInfo(m)?.title||'Audio',artist:audioInfo(m)?.artist||''}));
    const errors=audios.filter(m=>!alreadyThere(Number(m.id))).map(m=>({title:stageRows.get(Number(m.id))?.title||audioInfo(m)?.title||'Audio',artist:audioInfo(m)?.artist||'',error:stageRows.get(Number(m.id))?.error||'Formato incompatible o audio no procesado'}));
    const unresolved=outcome.missing+outcome.unconfirmed+missing.length;
    if(unresolved)errors.push({title:current.link.id,error:unresolved+' respuestas sin audio confirmado'});
    const confirmed=audios.some(m=>alreadyThere(Number(m.id))),result=errors.length?(confirmed?'partial':'failed'):confirmed?'confirmed':'unavailable';
    if(!onIntegratedReceipt({id:current.link.id,kind:current.kind,queueKey:current.link.queueKey,outcome:result,uploaded,errors})){note('No se pudo guardar el avance. La tarea sigue pendiente.');return}
    try{localStorage.removeItem(sendKey)}catch{}
   }
   current.recoveryDone=true;forgetTask();current.recoveryIds=[];current.storageIds?.clear();clearPreview();clearDetails();if(uploaded&&!current.link?.queueKey)noticeOnce(current,'notifyStoreBatch','Nøise · Tanda subida',uploaded+' canciones subidas. La tanda de Tienda terminó.')
  }
 }

 function autoCandidates(current){return [...current.results].filter(([,type])=>type==='audio').map(([id])=>rows.get(id)).filter(Boolean)}
 function catalogRetryDelay(current){current.catalogFailures=(current.catalogFailures||0)+1;return Math.min(120000,10000*2**Math.min(4,current.catalogFailures-1))}
 function deferDirectUpload(current,delay){clearTimeout(uploadRetryTimer);uploadRetryTimer=setTimeout(()=>{uploadRetryTimer=0;if(live()&&job===current)void autoUploadDirect(current)},delay)}
 async function autoUploadDirect(current){
  if(!current||job!==current||likesActive||likesPending||busy||conflictRetry||retryUnansweredBusy||directAutoTask||!live()||current.stopped||uploadPaused||uploadRetryTimer||!canImport())return;
  const seen=current.autoSeen||=new Set();
  const task=(async()=>{
   while(live()&&job===current&&!current.stopped&&!likesActive&&!uploadPaused){
    const candidates=autoCandidates(current).filter(m=>!seen.has(Number(m.id))&&!stageRows.get(Number(m.id))?.failed&&eligibleUpload(audioInfo(m))&&!alreadyThere(Number(m.id)));
    if(!candidates.length||!canImport())break;
    const take=()=>{const next=autoCandidates(current).filter(m=>!seen.has(Number(m.id))&&!stageRows.get(Number(m.id))?.failed&&eligibleUpload(audioInfo(m))&&!alreadyThere(Number(m.id)));for(const m of next)seen.add(Number(m.id));return next};
    const chunk=take();
    try{if(!await upload(chunk,{shouldStop:()=>job!==current||current.stopped,moreMessages:take,keepOpen:()=>requested&&!document.hidden&&job===current}))break;current.catalogFailures=0}
    catch(e){if(e?.code!=='STORE_CATALOG_RETRY'){note(errorText(e));break}for(const m of chunk)if(!alreadyThere(Number(m.id)))seen.delete(Number(m.id));const delay=catalogRetryDelay(current);note('Catálogo no disponible. Los audios siguen pendientes; reintento en '+Math.ceil(delay/1000)+' s.');deferDirectUpload(current,delay);break}
   }
  })();
  directAutoTask=task;
  try{await task}finally{if(directAutoTask===task)directAutoTask=null;notifyDirectCompletion(current);paintStages();refreshControls()}
 }
 // Only early-upload an audio when it maps unambiguously to one requested recording.
 async function cancelCurrent(key=null,id=null){
  if(!live()||cancelInFlight||likesActive||likesPending)return false;
  const current=job;
  if(key&&current&&current.link?.queueKey!==key&&!current.recoveryDone)return false;
  if(!key&&id&&current&&current.link?.id!==id&&!current.recoveryDone)return false;
  let intent=null;try{intent=JSON.parse(localStorage.getItem(sendKey)||'null')}catch{}
  const matchesIntent=!!key&&intent?.queueKey===key;
  if(!current&&!matchesIntent)return true;
  const holdAfter=!!(current&&!current.recoveryDone&&(!jobOutcome(current).done||jobOutcome(current).unconfirmed))||matchesIntent&&!current;
  try{localStorage.setItem(taskKey,JSON.stringify({cancelled:true}));localStorage.removeItem(sendKey)}catch(e){note('No se pudo guardar la cancelación.');return false}
  cancelHold=cancelInFlight=true;requested=false;uploadPaused=true;
  if(current){current.cancelled=true;current.stopped=true}
  stopPoll();clearTimeout(recoveryTimer);recoveryTimer=0;clearTimeout(uploadRetryTimer);uploadRetryTimer=0;
  for(const transfer of downloadTransfers.values()){transfer.cancelled=true;transfer.controller?.abort()}
  note('Cancelando descarga…');refreshControls();paintQuery();
  try{
   while(live()&&(busy||polling||uploadInProgress||directAutoTask||retryUnansweredBusy||conflictRetry||current?.choicePending))await wait(150);
   if(!live())return false;
   const boundary=Math.max(after,cursor,...rows.keys());for(const m of rows.values())clearLargeFile(m);clearView();after=cursor=boundary;uploadPaused=false;
   if(!holdAfter){forgetTask();cancelHold=false}
   note(holdAfter?'Descarga cancelada. Cuando el bot termine de enviar audios, pulsa Continuar cola.':'Descarga cancelada.');paint();return true
  }finally{cancelInFlight=false;if(live())refreshControls()}
 }
 q('[data-tg-cancel-current]').onclick=async()=>{const current=job;if(!current||current.link?.queueKey||cancelHold)return;if(await storeConfirm('Cancelar descarga','Se conservarán las canciones ya subidas. Si Telegram sigue enviando audios, confirma cuándo continuar.','Cancelar descarga')&&job===current)await cancelCurrent()};
 q('[data-tg-release-cancel]').onclick=async()=>{if(!cancelHold||cancelInFlight||busy||polling)return;if(!await storeConfirm('Continuar cola','Comprueba en Telegram que el bot haya terminado de enviar los audios de la descarga cancelada para no mezclarlos con la siguiente.','Continuar')||!live()||cancelInFlight||busy||polling)return;try{localStorage.removeItem(taskKey);localStorage.removeItem(sendKey)}catch{note('No se pudo continuar la cola.');return}cancelHold=false;note('Cola lista para continuar.');refreshControls();paint()};
 const allUploads=()=>{if(cancelHold||cancelInFlight)return;if(uploadInProgress&&!likesActive){uploadPaused=true;saveTask();refreshControls();return}if(uploadPaused&&!busy&&!likesActive&&job){uploadPaused=false;job.stopped=false;job.autoSeen=new Set();saveTask();refreshControls();if(!job.finished){requested=true;lastActivity=Date.now();void refresh()}void autoUploadDirect(job);return}if(parentBusy()||conflictRetry)return;uploadPaused=false;saveTask();if(job)job.autoSeen=new Set();clearTimeout(uploadRetryTimer);uploadRetryTimer=0;void upload((job?autoCandidates(job):[...rows.values()]).sort((a,b)=>Number(a.id)-Number(b.id)),{retry:true}).catch(e=>note(errorText(e)+' · Pulsa Subir audios para reintentar.'))};
 q('[data-tg-all]').onclick=allUploads;
 q('[data-tg-clear-tasks]').onclick=async()=>{const locked=()=>cancelHold||busy||likesActive||!!directAutoTask||uploadInProgress||retryUnansweredBusy||!!conflictRetry;if(locked()||!live())return;if(!await storeConfirm('Borrar tareas','Se retirarán las tareas y resultados pendientes de la tienda, sin borrar canciones ni el avance confirmado de Likes. Si el bot sigue enviando archivos, espera a que termine antes de hacer una nueva consulta.','Borrar tareas')||locked()||!live())return;if(!spotifyStore.clearTasks()){note('Pausa o termina la operación de Spotify primero.');return}const boundary=Math.max(after,cursor,...rows.keys());requested=false;stopPoll();for(const m of rows.values())clearLargeFile(m);clearView();after=cursor=boundary;uploadPaused=false;forgetTask();try{localStorage.removeItem(sendKey)}catch{}onClearIntegrated();resetDashboard();retryUnansweredResult='';queueReason='';queueState=null;idleQueueSince=0;paintQuery();paint();note('Tienda limpia. Envía un enlace para empezar.');refreshControls()};
 async function submitLink(link,{fromLikes=false,onSent=()=>{},allowPendingPlaylist=false}={}){
  const fail=message=>{note(message);if(fromLikes||allowPendingPlaylist)throw Error(message);return false};if(cancelHold||cancelInFlight)return fail('Confirma Continuar cola cuando el bot termine.');if(integratedQueueActive()&&!link.queueKey)return fail('Termina o borra la cola de descargas antes de iniciar otra consulta.');if(!live()||!peer||!client)return fail('Telegram no está conectado.');if(busy||conflictRetry||retryUnansweredBusy||directAutoTask||uploadInProgress)return fail('Hay una transferencia de Telegram activa.');if(requested||likesActive&&!fromLikes)return fail('Hay una consulta de Telegram en curso.');if(!fromLikes&&job&&!job.stopped&&!job.recoveryDone&&storeRecoveryNeeded(jobOutcome(job),missingRecoveryRefs(job).length))return fail('Hay respuestas pendientes de la consulta anterior. Recupera o borra sus tareas primero.');if(!fromLikes&&!allowPendingPlaylist&&spotifyStore.hasPending())return fail('Termina o retira la tanda anterior antes de enviar otro enlace.');if(!link.queueKey)spotifyStore.selectTab('downloads');if(!fromLikes)likesPending=null;clearPreview();clearDetails();setBusy(true);paint();try{note('Enviando '+({track:'canción',playlist:'playlist',album:'álbum',link:'enlace'}[link.kind])+'…');let sent;if(link.queueKey){let intent;try{intent=JSON.parse(localStorage.getItem(sendKey)||'null')}catch{}if(intent?.queueKey===link.queueKey&&intent.id===link.id&&intent.url===link.url){const found=Array.from(await client.getMessages(peer,{limit:50,minId:intent.before})||[]).filter(m=>m.out&&Number(m.id)>intent.before);const same=found.filter(m=>String(m.message||'').trim()===link.url);if(same.length===1&&found.every(m=>Number(m.id)<=Number(same[0].id)))sent=same[0];else if(found.length)throw Error('La consulta anterior no se pudo identificar con seguridad. Revisa el chat.');else if(Number(intent.before)<0)throw Error('No se pudo recuperar el envío.')}else{const latest=Array.from(await client.getMessages(peer,{limit:1})||[]);const before=Math.max(0,...latest.map(m=>Number(m.id)).filter(Number.isSafeInteger));localStorage.setItem(sendKey,JSON.stringify({queueKey:link.queueKey,id:link.id,url:link.url,before}))}}if(!sent)sent=await client.sendMessage(peer,{message:link.url});if(!live())return;linkInput.value='';const boundary=Number(sent.id);if(!Number.isSafeInteger(boundary)||boundary<=0)throw Error('Telegram no devolvió el ID de consulta.');after=cursor=boundary;if(fromLikes)forgetTask();beginJob(link.kind,boundary,link);onSent(job);note('Enlace enviado al bot. '+(link.kind==='track'?'Esperando audio…':'Esperando las respuestas de la colección…'));void refresh();return true}catch(e){note(errorText(e));if(fromLikes||allowPendingPlaylist||link.queueKey)throw e;return false}finally{setBusy(false);paint()}
 }
 function closeCombo(){comboOpen=false;comboIndex=-1;suggest.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
 function paintSuggestions(){
  const list=q('#tg-options'),footer=q('[data-tg-combo-pager]');list.replaceChildren();footer.replaceChildren();const visible=comboOpen&&suggestions.length>0;suggest.hidden=!visible;input.setAttribute('aria-expanded',String(visible));input.removeAttribute('aria-activedescendant');if(!visible)return;
  const view=pageResults(suggestions,suggestionsPage);suggestionsPage=view.index;comboIndex=Math.min(comboIndex,view.items.length-1);
  for(let i=0;i<view.items.length;i++){const item=view.items[i],row=button('','tg-suggestion'),label=make('strong',String(item.title||item.result?.title||item.original?.title||item.description||'Resultado del bot')),desc=make('small',String(item.description||item.result?.description||item.original?.description||''),'sub');row.id='tg-option-'+i;row.setAttribute('role','option');row.setAttribute('aria-selected',String(i===comboIndex));row.tabIndex=-1;row.append(label,desc);row.onclick=()=>void choose(item);list.append(row);if(i===comboIndex)input.setAttribute('aria-activedescendant',row.id)}
  pager(footer,view.total,suggestionsPage,i=>{suggestionsPage=i;comboIndex=-1;paintSuggestions()});
  if(suggestionOffset){const more=button('Más resultados');more.onclick=()=>void find(suggestionQuery,true);footer.append(more)}
 }
 async function find(value,more=false){
  const term=value.trim();if(!live()||!peer||busy||likesActive||!inlineEnabled||term.length<3||catalogStoreLink(term)||searchBusy)return;
  const serial=++searchSerial;searchBusy=true;q('[data-tg-search-hint]').textContent='Consultando sugerencias…';
  try{const result=await client.inlineQuery(BOT,term,peer,more?suggestionOffset:'');if(!live()||serial!==searchSerial||input.value.trim()!==term)return;const found=Array.from(result||[]);suggestions=more?[...suggestions,...found]:found;suggestionQuery=term;suggestionOffset=String(result.nextOffset||result.result?.nextOffset||'');if(!more)suggestionsPage=0;comboIndex=-1;paintSuggestions();q('[data-tg-search-hint]').textContent=found.length?'Selecciona un resultado.':'Sin sugerencias. Puedes pegar un enlace de Spotify.'}
  catch(e){if(!live()||serial!==searchSerial)return;const msg=errorText(e);if(/BOT_INLINE_DISABLED|BOT_INVALID|INLINE_BOT_REQUIRED|BOT_METHOD_INVALID/i.test(msg))inlineEnabled=false;q('[data-tg-search-hint]').textContent='Búsqueda inline no disponible. Pega un enlace de Spotify.';suggestions=[];paintSuggestions()}
  finally{searchBusy=false;if(live()&&serial!==searchSerial&&!busy){clearTimeout(searchTimer);searchTimer=setTimeout(()=>void find(input.value),600)}}
 }
 async function choose(item){
  if(cancelHold||cancelInFlight){note('Confirma Continuar cola cuando el bot termine.');return}if(integratedQueueActive()){note('Termina o borra la cola de descargas primero.');return}if(busy||conflictRetry||retryUnansweredBusy||likesActive||!peer||!live()||requested)return;if(job&&!job.stopped&&!job.recoveryDone&&storeRecoveryNeeded(jobOutcome(job),missingRecoveryRefs(job).length)){note('Hay respuestas pendientes de la consulta anterior. Recupera o borra sus tareas primero.');return}if(spotifyStore.hasPending()){note('Termina o retira la tanda de Likes antes de consultar otra canción.');return}spotifyStore.selectTab('downloads');likesPending=null;clearPreview();clearDetails();setBusy(true);paint();try{note('Solicitando resultado al bot…');const latest=Array.from(await client.getMessages(peer,{limit:1})||[]);if(!live())return;const boundary=Math.max(after,cursor,...latest.map(m=>Number(m.id)).filter(Number.isSafeInteger));const sent=await item.click(peer);if(!live())return;beginJob('inline',boundary);if(sent?.id)capture(sent,true);for(const update of sent?.updates||[])if(update.message?.id)capture(update.message,true);suggestions=[];closeCombo();input.value='';paint();if(!finishJob()){void refresh();note('Resultado solicitado. Esperando audios…')}}catch(e){note(errorText(e))}finally{setBusy(false);paint();if(job?.kind==='inline'&&!likesActive)void autoUploadDirect(job)}
 }
 input.addEventListener('input',()=>{clearTimeout(searchTimer);searchSerial++;suggestions=[];suggestionOffset='';comboOpen=true;comboIndex=-1;paintSuggestions();const value=input.value.trim();if(catalogStoreLink(value)){q('[data-tg-search-hint]').textContent='Usa el campo Enviar enlace para Spotify o Deezer.';return}if(value.length>=3)searchTimer=setTimeout(()=>void find(value),650)});
 input.addEventListener('focus',()=>{comboOpen=true;paintSuggestions()});
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeCombo();return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!suggestions.length)return;e.preventDefault();comboOpen=true;const n=pageResults(suggestions,suggestionsPage).items.length;comboIndex=e.key==='ArrowDown'?Math.min(n-1,comboIndex+1):Math.max(0,comboIndex-1);paintSuggestions();q('#tg-option-'+comboIndex)?.scrollIntoView({block:'nearest'});return}if(e.key==='Enter'&&comboOpen&&comboIndex>=0){e.preventDefault();const item=pageResults(suggestions,suggestionsPage).items[comboIndex];if(item)void choose(item)}});
 q('[data-tg-combo-toggle]').onclick=()=>{if(comboOpen&&!suggest.hidden){closeCombo();return}comboOpen=true;input.focus();if(!suggestions.length&&input.value.trim().length>=3)void find(input.value);paintSuggestions()};
 const outside=e=>{if(!e.target.closest?.('.tg-combo'))closeCombo()};host.addEventListener('pointerdown',outside);
 query.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();clearTimeout(searchTimer);comboOpen=true;if(inlineEnabled)void find(input.value);else q('[data-tg-search-hint]').textContent='Búsqueda no disponible. Usa Enviar enlace.'});
 linkForm.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();const request=pastedStoreRequest(linkInput.value,spotifyClientId());if(!request){note('Introduce un enlace válido de canción, playlist o álbum de Spotify o Deezer.');return}const {link,preparePlaylist}=request;closeCombo();if(preparePlaylist){spotifyStore.selectTab('downloads');if(!requested&&!busy&&status.textContent==='Preparando enlace de playlist…')note('');void spotifyStore.importPlaylistLink(link.id).catch(e=>note(errorText(e)));return}void submitLink(link)});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function importLikedBatch(batch,shouldStop,persist){
  if(!live()||!peer||!client)throw Error('Telegram no está conectado.');if(busy||conflictRetry||retryUnansweredBusy||directAutoTask||uploadInProgress)throw Error('Hay una transferencia de Telegram activa.');
  let current;
  if(batch.boundary&&likesPending?.id===batch.id&&likesPending.job===job&&!job.stopped){current=job;if(current.paused||!requested&&batch.entries.some(e=>!e.outcome)){current.paused=false;current.finished=false;current.finishedAt=0;after=cursor=batch.boundary;requested=true;lastActivity=Date.now();paintQuery();refreshControls();void refresh()}}
  else if(Number.isSafeInteger(batch.boundary)&&batch.boundary>0){
   if(requested)throw Error('Hay una consulta distinta en curso.');
   // Recover only messages after the persisted request; never resend automatically.
   after=cursor=batch.boundary;beginJob('playlist',batch.boundary,{kind:'playlist',id:batch.id,url:'https://open.spotify.com/playlist/'+batch.id});current=job;current.clicked=!!batch.clicked;likesPending={id:batch.id,job:current};void refresh();
  }else{
   if(requested)throw Error('Hay una solicitud anterior en curso.');
   const prior=job;await submitLink({kind:'playlist',id:batch.id,url:'https://open.spotify.com/playlist/'+batch.id},{fromLikes:true,onSent:sentJob=>{current=sentJob;likesPending={id:batch.id,job:sentJob};batch.boundary=sentJob.after;sentJob.onClicked=()=>{batch.clicked=true;persist()};persist()}});if(!current||!job||job===prior)throw Error('No se pudo enviar la playlist.');
  }
  current.onClicked=()=>{batch.clicked=true;persist()};
  current.onResent=boundary=>{batch.boundary=boundary;batch.clicked=false;batch.finished=false;current.autoSeen=new Set();persist()};
  if(current.clicked&&batch.clicked){persist()}
  // Match incrementally as replies arrive. A confirmed conflict never blocks other files.
  const attempted=new Set(),seenMessages=new Set(),earlyEntries=new Map(),groups=new Map(),titles=new Map(),claimed=new Set();
  const sentIds=new Set(batch.requestedIds||batch.entries.filter(e=>e.track&&!e.outcome).map(e=>e.track.id));
  for(const e of batch.entries){if(!e.track||!sentIds.has(e.track.id))continue;const id=e.track.id;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(e)}
  for(const [id,es] of groups){const k=spotifyTitleKey(es[0].track.name);if(!titles.has(k))titles.set(k,[]);titles.get(k).push([id,es])}
  let earlyPersistTimer=0;
  const saveSoon=()=>{if(!earlyPersistTimer)earlyPersistTimer=setTimeout(()=>{earlyPersistTimer=0;persist()},250)};
  const confirmEarly=(id,outcome)=>{for(const e of earlyEntries.get(id)||[])if(!e.outcome)e.outcome=outcome;saveSoon()};
  function takeEarly(){
   if(!live()||job!==current)return [];
   const next=[];
   for(const m of autoCandidates(current)){
    const id=Number(m.id);if(seenMessages.has(id))continue;seenMessages.add(id);const info=audioInfo(m);if(!info)continue;
    const options=(titles.get(spotifyTitleKey(info.title))||[]).filter(([,es])=>spotifyIdentityMatch(es[0].track,info));
    if(options.length===1){const [trackId,es]=options[0];earlyEntries.set(id,es);claimed.add(trackId)}
    // Every valid audio in this bot request can be imported. A missing Spotify
    // association is not a reason to stall Telegram; only checkpoint it when known.
    if(submitted.has(id))confirmEarly(id,'imported');
    else if(checkDuplicate(m))confirmEarly(id,'duplicate');
    else if(eligibleUpload(info)){attempted.add(id);next.push(m)}
   }return next;
  }
  try{
   while(live()&&requested&&job===current){
    if(shouldStop()){requested=false;current.paused=true;stopPoll();persist();paintQuery();refreshControls();return}
    if(!canImport()){queueReason='Enlace enviado · esperando que el importador esté disponible';await wait(500);continue}
    const next=takeEarly();
    if(next.length){
     try{const ok=await upload(next,{fromLikes:true,shouldStop,moreMessages:takeEarly,keepOpen:()=>requested&&!document.hidden&&job===current,onConfirmed:confirmEarly});if(!ok&&!shouldStop()){for(const m of next){const id=Number(m.id);if(!alreadyThere(id)&&!stageRows.get(id)?.failed){attempted.delete(id);seenMessages.delete(id);for(const e of earlyEntries.get(id)||[])claimed.delete(e.track.id)}}await wait(500)}current.catalogFailures=0}
     catch(e){if(e?.code!=='STORE_CATALOG_RETRY')throw e;for(const m of next){attempted.delete(Number(m.id));seenMessages.delete(Number(m.id))}claimed.clear();await wait(Math.min(15000,catalogRetryDelay(current)))}
    }else{queueReason='Esperando audios nuevos de Telegram';await wait(500)}
   }
  }finally{clearTimeout(earlyPersistTimer);persist()}
  if(!live()||job!==current)throw Error('La sesión cambió.');
  if(shouldStop())return;
  if(!current.finished)throw Error('La consulta no recibió Finished. La tanda se conserva para continuar.');
  batch.finished=true;persist();
  const candidates=[...current.results].filter(([,type])=>type==='audio').map(([id])=>rows.get(id)).filter(Boolean);
  const pending=batch.entries.filter(e=>!e.outcome&&e.track),matched=new Map(),used=new Set(),requestedIds=new Set(batch.requestedIds||pending.map(e=>e.track.id));
  const candidateTitles=new Map();for(const m of candidates){const info=audioInfo(m);if(!info)continue;const key=spotifyTitleKey(info.title);if(!candidateTitles.has(key))candidateTitles.set(key,[]);candidateTitles.get(key).push({m,info})}
  const resolvedIds=new Map();for(const e of batch.entries.filter(e=>e.track&&requestedIds.has(e.track.id))){
   if(resolvedIds.has(e.track.id)){if(!e.outcome)matched.set(e,resolvedIds.get(e.track.id));continue}
   const options=(candidateTitles.get(spotifyTitleKey(e.track.name))||[]).filter(({m,info})=>!used.has(Number(m.id))&&spotifyIdentityMatch(e.track,info)).map(({m})=>m);
   if(options.length!==1)continue;const m=options[0];used.add(Number(m.id));resolvedIds.set(e.track.id,m);if(!e.outcome)matched.set(e,m);
  }
  // Only resolve unavailable tracks by an unambiguous complete count; never guess on incomplete replies.
  const o=queryOutcome(current.expected,current.results,current.finished,true),unmatched=pending.filter(e=>!matched.has(e)&&requestedIds.has(e.track.id));
  if(o.done&&current.expected===requestedIds.size&&o.received===resolvedIds.size&&o.missing===requestedIds.size-resolvedIds.size){
   for(const e of unmatched)e.outcome='missing';persist()
  }
  // Classify unmatched replies rather than leave them pending indefinitely.
  // Unmatched Spotify entries remain unconfirmed; valid Telegram files are still imported.
  const downloads=[],downloadIds=new Set();
  for(const [e,m] of matched){
   if(submitted.has(Number(m.id)))e.outcome='imported';else if(checkDuplicate(m)||alreadyThere(Number(m.id)))e.outcome='duplicate';else if(eligibleUpload(audioInfo(m))&&!downloadIds.has(Number(m.id))){downloadIds.add(Number(m.id));downloads.push(m)}
  }
  for(const m of candidates){const id=Number(m.id);if(!downloadIds.has(id)&&!alreadyThere(id)&&eligibleUpload(audioInfo(m))){downloadIds.add(id);downloads.push(m)}}
  persist();
  const entriesByMessage=new Map();for(const [e,m] of matched){const id=Number(m.id);if(!entriesByMessage.has(id))entriesByMessage.set(id,[]);entriesByMessage.get(id).push(e)}
  let persistTimer=0;const persistSoon=()=>{if(!persistTimer)persistTimer=setTimeout(()=>{persistTimer=0;persist()},250)};
  try{if(downloads.length&&!shouldStop())await upload(downloads,{fromLikes:true,shouldStop,onConfirmed:(id,outcome)=>{for(const e of entriesByMessage.get(id)||[])if(!e.outcome)e.outcome=outcome;persistSoon()}})}finally{clearTimeout(persistTimer);persist()}
  if(!live())return;
  for(const [e,m] of matched)if(!e.outcome&&alreadyThere(Number(m.id)))e.outcome=duplicates.has(Number(m.id))?'duplicate':'imported';
  persist();
  if(batch.entries.every(e=>e.outcome))likesPending=null;
 }
 spotifyStore=mountSpotifyStore({host,catalogProvider:()=>mode==='store'?catalogProvider():'spotify',deezerCatalog,account:spotifyAccount,scope:uid,getCatalog,refreshCatalog,playCatalogTrack,live,autoConnect:()=>mode!=='telegram',autoAuthorize:()=>mode==='store',onConnection:()=>refreshBanner(),canRun:()=>!cancelHold&&!cancelInFlight&&!integratedQueueActive()&&!!peer&&!!client&&!busy&&!conflictRetry&&!retryUnansweredBusy&&!directAutoTask&&!uploadInProgress&&(!requested||likesPending?.job===job),blockReason:()=>!peer||!client?'Telegram no está conectado.':requested&&likesPending?.job!==job?'Hay una consulta anterior de Telegram en curso. Recupera o borra sus tareas.':busy||conflictRetry||retryUnansweredBusy||directAutoTask||uploadInProgress?'Hay una transferencia de Telegram activa.':'La consulta no está disponible.',onDirectPlaylist:async id=>{const ok=await submitLink({kind:'playlist',id,url:'https://open.spotify.com/playlist/'+id},{allowPendingPlaylist:true});if(!ok)throw Error('No se confirmó el envío a Telegram.');},setActive:active=>{likesActive=active;if(active){likesImportPolicy={};likesImporterOpened=false}refreshControls();paint()},importLikedBatch,onBatchComplete:(batch,summary)=>{const current=likesPending?.id===batch.id?likesPending.job:job;if(current&&current.after===batch.boundary)noticeOnce(current,'notifyStoreBatch','Nøise · Tanda subida',summary);else onNotice('notifyStoreBatch','Nøise · Tanda subida',summary)},onSkipBatch:batch=>{if(likesPending?.id===batch.id&&likesPending.job===job){requested=false;if(job&&!job.finished){job.stopped=true;job.paused=false}stopPoll();likesPending=null;paintQuery();refreshControls()}},onSelectTrack:t=>{if(likesActive||busy||requested)return;linkInput.value=t.provider==='deezer'?'https://www.deezer.com/'+(t.kind||'track')+'/'+t.id:'https://open.spotify.com/track/'+t.id;spotifyStore.selectTab('downloads');if(!main.hidden){settleSearch(true);drawerToggle.scrollIntoView({block:'start',behavior:'smooth'});linkInput.focus({preventScroll:true})}else note('Conecta Telegram para enviar este enlace.')}});
 paintStages();refreshControls();if(!record){login.hidden=false;connection.textContent='Sin conexión';global.textContent='Inicia sesión una vez para conservar tu conexión.'}setMode(mode);
 function paintIntegratedQueue(){const view=integratedQueueMarkup(),summary=q('[data-integrated-queue-summary]'),rows=q('[data-integrated-queue-rows]'),retry=q('[data-integrated-queue-retry]');if(summary.textContent!==view.summary)summary.textContent=view.summary;if(rows.innerHTML!==view.rows)rows.innerHTML=view.rows;retry.hidden=!view.retry}
 const dispose=()=>{closed=true;closeStageTooltip();document.removeEventListener('pointerdown',tooltipOutside);document.removeEventListener('keydown',tooltipEscape);clearTimeout(stagePaintTimer);clearTimeout(listPaintTimer);clearTimeout(uploadRetryTimer);uploadRetryTimer=0;spotifyStore.dispose();stopPoll();clearTimeout(searchTimer);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('online',onVisible);pending?.reject(Error('Vista cerrada'));pending=null;clearView();host.removeEventListener('pointerdown',outside);const old=client;client=null;peer=null;if(old)void old.disconnect().catch(()=>{})};dispose.suspend=()=>{closeStageTooltip();clearPreview();settleSearch(false)};dispose.resume=()=>{if(live())paint()};dispose.providerChanged=()=>{spotifyStore?.providerChanged?.();refreshBanner()};dispose.openDownloads=()=>spotifyStore.selectTab('downloads');dispose.downloadsVisible=()=>mode==='store'&&host.isConnected&&!host.querySelector('[data-store-downloads]')?.hidden;dispose.openConnection=()=>setMode('telegram');dispose.setMode=setMode;dispose.searchAvailable=()=>!main.hidden;dispose.searchShown=()=>searchOpen;dispose.revealSearch=()=>settleSearch(true);dispose.previewSearch=previewSearch;dispose.cancelSearchPull=()=>{if(!searchOpen)settleSearch(false)};dispose.spotifyAuth=token=>spotifyStore.accept(token);dispose.busy=()=>parentBusy()||!!conflictRetry;dispose.integratedState=integratedState;dispose.cancelCurrent=cancelCurrent;dispose.paintIntegratedQueue=paintIntegratedQueue;paintIntegratedQueue();dispose.selectIntegratedChoice=selectIntegratedChoice;dispose.submitIntegrated=async link=>{if(!['track','album'].includes(link?.kind)||catalogStoreLink(link.url)?.id!==link.id||!live())return false;const deadline=Date.now()+30000;while(live()&&!peer&&busy&&Date.now()<deadline&&navigator.onLine)await new Promise(r=>setTimeout(r,200));if(!live()||!peer||!navigator.onLine||integratedState().locked||!canImport())return false;return submitLink(link)};return dispose;
}
