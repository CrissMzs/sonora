// Optional visual-only Apple Music motion art from the independent m8tec public API.
// Never loads the audio pipeline, FFmpeg, or an HLS player. Only unencrypted,
// video-only fragmented MP4 variants small enough to cache locally are accepted.
export const MOTION_API='https://artwork.m8tec.top/api/v1/artwork/search';
export const MOTION_MAX_BYTES=6*1024*1024;
const MAX_MANIFEST=128*1024, MAX_DURATION=45, DAY=86400000;
const fail=()=>{throw Error('Portada animada no compatible')};
const abort=signal=>{if(signal.aborted)throw signal.reason||new DOMException('Abortado','AbortError')};
const normalize=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function motionAlbum(artist,album,scope='local'){
 artist=String(artist||'').trim().slice(0,200);album=String(album||'').trim().slice(0,200);
 const a=normalize(artist),b=normalize(album);
 if(!a||!b||['sencillos','singles','unknown','desconocido','sin album'].includes(b))return null;
 // Scope is private and used solely as an IndexedDB key, never in the external request.
 return {artist,album,key:JSON.stringify([String(scope||'local').slice(0,200),a,b])};
}
function appleURL(value,base){
 const u=new URL(value,base);
 if(u.protocol!=='https:'||u.username||u.password||u.port||!/(^|\.)(?:itunes\.apple\.com|mzstatic\.com|apple\.com)$/i.test(u.hostname))fail();
 return u.href;
}
function attrs(line){const result={};for(const m of line.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g))result[m[1]]=m[2].replace(/^"|"$/g,'');return result}
function lines(text){const l=text.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(l[0]!=='#EXTM3U')fail();return l}
export function motionVariant(text,base){
 const l=lines(text),variants=[];
 for(let i=0;i<l.length;i++)if(l[i].startsWith('#EXT-X-STREAM-INF:')){
  const a=attrs(l[i].split(':').slice(1).join(':')),url=l[i+1],resolution=String(a.RESOLUTION||'').split('x').map(Number),n=Number(a.BANDWIDTH);
  if(!url||url.startsWith('#')||!/^avc[13]\.[\w]+$/i.test(a.CODECS||'')||a.AUDIO||!resolution[0]||!resolution[1]||Math.max(...resolution)>720||Math.min(...resolution)<160||!n||n>3500000)continue;
  variants.push({url:appleURL(url,base),n,pixels:resolution[0]*resolution[1]});
 }
 if(!l.some(x=>x.startsWith('#EXT-X-STREAM-INF:')))return null;
 if(!variants.length)fail();
 return variants.sort((a,b)=>a.pixels-b.pixels||a.n-b.n)[0].url;
}
function byteRange(raw,previous,url){
 if(!raw)return null;
 const m=/^(\d+)(?:@(\d+))?$/.exec(raw);if(!m)fail();
 const length=Number(m[1]),start=m[2]!==undefined?Number(m[2]):previous?.url===url?previous.start+previous.length:NaN;
 if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(length)||length<=0||length>MOTION_MAX_BYTES||!Number.isSafeInteger(start+length))fail();
 return {start,length};
}
export function motionSegments(text,base){
 const l=lines(text);let init=null,range=null,previous=null,duration=0,pendingDuration=0;const segments=[];
 if(!l.includes('#EXT-X-ENDLIST')||l.some(x=>x.startsWith('#EXT-X-DISCONTINUITY')||x.startsWith('#EXT-X-GAP')||x.startsWith('#EXT-X-KEY:')&&attrs(x.split(':').slice(1).join(':')).METHOD!=='NONE'))fail();
 for(const line of l){
  if(line.startsWith('#EXT-X-MAP:')){
   const a=attrs(line.slice(11));if(!a.URI||init)fail();
   const url=appleURL(a.URI,base);init={url,range:byteRange(a.BYTERANGE,null,url)};
  }else if(line.startsWith('#EXTINF:')){pendingDuration=Number(line.slice(8).split(',')[0]);if(!Number.isFinite(pendingDuration)||pendingDuration<=0)fail()}
  else if(line.startsWith('#EXT-X-BYTERANGE:'))range=line.slice(17);
  else if(!line.startsWith('#')){
   if(!init||!pendingDuration)fail();
   const url=appleURL(line,base),bytes=byteRange(range,previous,url);
   segments.push({url,range:bytes});previous=bytes?{url,...bytes}:null;range=null;duration+=pendingDuration;pendingDuration=0;
   if(segments.length>40||duration>MAX_DURATION)fail();
  }
 }
 if(!init||!segments.length||pendingDuration||range)fail();
 return [init,...segments];
}
async function readLimited(response,limit,signal){
 const header=Number(response.headers.get('content-length'));
 if(header>limit||!response.body)fail();
 const reader=response.body.getReader(),chunks=[];let size=0,complete=false;
 try{while(true){abort(signal);const {done,value}=await reader.read();if(done){complete=true;break}size+=value.byteLength;if(size>limit)fail();chunks.push(value)}return new Blob(chunks)}
 finally{if(!complete)await reader.cancel().catch(()=>{});reader.releaseLock()}
}
async function request(url,signal,limit,fetcher,range=null,api=false){
 abort(signal);const response=await fetcher(url,{signal,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',priority:'low',...(range?{headers:{Range:'bytes='+range.start+'-'+(range.start+range.length-1)}}:{})});
 if(api&&response.status===404)return null;
 if(!response.ok||range&&response.status!==206)fail();
 if(range){const contentRange=response.headers.get('content-range');if(contentRange&&!contentRange.startsWith('bytes '+range.start+'-'+(range.start+range.length-1)+'/'))fail()}
 const blob=await readLimited(response,Math.min(limit,range?.length??limit),signal);
 if(range&&blob.size!==range.length)fail();
 return blob;
}
// Verify the initialization segment contains a video track and no audio track.
// Parsing actual ISO-BMFF boxes avoids treating arbitrary media as visual art.
export async function videoOnlyInit(blob){
 const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);let video=0,audio=0,ftyp=false,moov=false;
 function scan(start,end,depth){
  if(depth>5)return false;
  for(let p=start;p<end;){
   if(p+8>end)return false;
   const size=view.getUint32(p),type=String.fromCharCode(...bytes.subarray(p+4,p+8));
   if(size<8||p+size>end)return false;
   if(type==='ftyp'&&depth===0)ftyp=true;
   if(type==='moov'&&depth===0)moov=true;
   if(type==='hdlr'&&depth===3&&p+20<=p+size){const handler=String.fromCharCode(...bytes.subarray(p+16,p+20));if(handler==='vide')video++;if(handler==='soun')audio++}
   if(['moov','trak','mdia'].includes(type)&&!scan(p+8,p+size,depth+1))return false;
   p+=size;
  }
  return true;
 }
 return scan(0,bytes.length,0)&&ftyp&&moov&&video===1&&audio===0;
}
export async function fetchMotionArtwork({artist,album},{signal,fetcher=fetch}){
 const url=new URL(MOTION_API);url.searchParams.set('artist',artist);url.searchParams.set('album',album);
 const search=await request(url.href,signal,MAX_MANIFEST,fetcher,null,true);
 if(!search)return null;
 const result=JSON.parse(await search.text());
 // This provider fuzzily matches deluxe/reissued albums. Refuse incorrect
 // albums and artists even if it returns a URL for a near match.
 if(normalize(result.artist)!==normalize(artist)||normalize(result.album)!==normalize(album)||!result.url)return null;
 let playlistURL=appleURL(result.url),playlist=await (await request(playlistURL,signal,MAX_MANIFEST,fetcher)).text();
 const variant=motionVariant(playlist,playlistURL);
 if(variant){playlistURL=variant;playlist=await (await request(playlistURL,signal,MAX_MANIFEST,fetcher)).text()}
 const parts=motionSegments(playlist,playlistURL),blobs=[];let size=0;
 for(const part of parts){
  const blob=await request(part.url,signal,Math.min(MOTION_MAX_BYTES-size,blobs.length?MOTION_MAX_BYTES:256*1024),fetcher,part.range);
  if(!blobs.length&&!await videoOnlyInit(blob))fail();
  if(!blob.size)fail();
  size+=blob.size;blobs.push(blob);abort(signal);
 }
 return new Blob(blobs,{type:'video/mp4'});
}
// Lazy, isolated IndexedDB. No artwork appears in synced library state.
let dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const r=indexedDB.open('noise-animated-artwork-v1',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('assets');r.result.createObjectStore('metadata',{keyPath:'key'})};
  r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbPromise=null};resolve(r.result)};
  r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Caché ocupada'));
 }).catch(e=>{dbPromise=null;throw e});
 return dbPromise;
}
function finish(t){return new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('Caché no disponible'))})}
export async function readMotionCache(key){
 const db=await database(),t=db.transaction(['assets','metadata'],'readwrite'),done=finish(t),metadata=t.objectStore('metadata'),assets=t.objectStore('assets');
 let result=null;const r=metadata.get(key);
 r.onsuccess=()=>{const m=r.result;if(!m)return;if(m.expires<=Date.now()){metadata.delete(key);assets.delete(key);return}metadata.put({...m,used:Date.now()});if(!m.size){result={blob:null};return}const g=assets.get(key);g.onsuccess=()=>{if(g.result instanceof Blob&&g.result.size===m.size)result={blob:g.result}}};
 await done;return result;
}
export async function writeMotionCache(key,blob){
 if(blob&&(!blob.size||blob.size>MOTION_MAX_BYTES))return;
 const db=await database(),t=db.transaction(['assets','metadata'],'readwrite'),done=finish(t),metadata=t.objectStore('metadata'),assets=t.objectStore('assets'),now=Date.now();
 const r=metadata.getAll();
 r.onsuccess=()=>{
  const rows=r.result.filter(row=>row.key!==key);const current={key,size:blob?.size||0,used:now,expires:now+(blob?30*DAY:2*DAY)};
  metadata.put(current);if(blob)assets.put(blob,key);else assets.delete(key);
  let size=current.size,count=1;
  for(const row of rows.sort((a,b)=>b.used-a.used)){if(row.expires<=now||count>=160||size+row.size>64*1024*1024){metadata.delete(row.key);assets.delete(row.key)}else{size+=row.size;count++}}
 };
 await done;
}
// Controller only runs for a visible full-size cover. Debounce initial lookup
// and make close/track change/disabled/offline a cancellation boundary.
export function createMotionController({read=readMotionCache,write=writeMotionCache,load=fetchMotionArtwork,show,hide,delay=750,timeout=18000}){
 let active=null;
 function stop(){if(active){active.controller.abort();clearTimeout(active.timer);clearTimeout(active.deadline);active=null}hide()}
 function update(album,{visible,enabled,online,networkAllowed=true,transitioning=false}){
  if(!album||!visible||!enabled||transitioning){if(active)stop();return}
  const network=online&&networkAllowed;
  if(active?.key===album.key&&(active.network===network||active.ready))return;
  stop();
  const controller=new AbortController(),task={key:album.key,network,controller,ready:false};active=task;
  const valid=()=>active===task&&!controller.signal.aborted;
  // Read the local cache quickly after a transition; only a network miss
  // waits out the full debounce, so changing songs never delays the static flip.
  const started=Date.now();
  task.timer=setTimeout(async()=>{
   task.deadline=setTimeout(()=>controller.abort(),timeout);
   try{
    const cached=await read(task.key).catch(()=>null);if(!valid())return;
    if(cached){task.ready=true;if(cached.blob)show(cached.blob);return}
    if(!network)return;
    const remaining=delay-(Date.now()-started);
    if(remaining>0)await new Promise((resolve,reject)=>{
     const signal=controller.signal;const cancel=()=>{clearTimeout(task.timer);reject(signal.reason)};
     signal.addEventListener('abort',cancel,{once:true});
     task.timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},remaining);
    });
    if(!valid())return;
    const blob=await load(album,{signal:controller.signal});if(!valid())return;
    task.ready=true;
    if(blob)show(blob);
    // Store asynchronously. A disabled/closed or changed player cannot start another download.
    if(valid())void write(task.key,blob).catch(()=>{});
   }catch{}finally{clearTimeout(task.deadline)}
  },Math.min(delay,100));
 }
 return {update,stop};
}
export function mountMotionArtwork(host,options={}){
 let video=null,objectURL='';
 function hide(){
  // Reveal the decoded original first. Then release the video decoder and GPU
  // surface so the existing cover flip only animates the static images.
  host.classList.remove('motion-cover-playing');
  if(video){const old=video;video=null;old.pause();old.removeAttribute('src');old.load();old.remove()}
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}
 }
 function show(blob){
  hide();const el=host.ownerDocument.createElement('video');video=el;objectURL=URL.createObjectURL(blob);
  el.className='noise-animated-cover';el.muted=true;el.defaultMuted=true;el.loop=true;el.playsInline=true;el.disablePictureInPicture=true;el.disableRemotePlayback=true;
  el.setAttribute('aria-hidden','true');el.setAttribute('playsinline','');el.setAttribute('muted','');el.preload='metadata';
  el.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none;opacity:0;z-index:1';
  el.addEventListener('playing',()=>{if(video===el){el.style.opacity='1';host.classList.add('motion-cover-playing')}},{once:true});
  el.addEventListener('error',()=>{if(video===el)hide()},{once:true});
  el.src=objectURL;host.append(el);
  Promise.resolve(el.play()).catch(()=>{if(video===el)hide()});
 }
 return createMotionController({...options,show,hide});
}
