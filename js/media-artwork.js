// Artwork-only Media Session updates. Never changes transport, audio, or position.
const imageType=/^image\/(?:jpeg|png|webp|gif|avif|bmp)$/i;
const DATA=/^data:(image\/(?:jpeg|png|webp|gif|avif|bmp));base64,/i;
const LIMIT=512*1024;
export const localMediaArtwork=src=>typeof src==='string'&&(DATA.test(src)||/^blob:/i.test(src));
function inlineArtwork(src){
 const type=typeof src==='string'&&src.match(DATA)?.[1];return type&&src.length<=Math.ceil(LIMIT*4/3)+100?[{src,type}]:null;
}
function usableURL(src,now){
 if(!src)return '';
 try{const u=new URL(src,document.baseURI);if(!['https:','http:','blob:'].includes(u.protocol))return '';
  if(u.searchParams.has('sig')&&u.searchParams.has('expires')&&Number(u.searchParams.get('expires'))*1000<=now+5000)return '';
  return u.href;
 }catch{return ''}
}
function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})}
function verifyRemoteImage(url,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Artwork cancelled'));
  const image=new Image();
  const done=ok=>{image.onload=image.onerror=null;signal.removeEventListener('abort',abort);if(ok)resolve([{src:url}]);else reject(Error('Artwork not available'))};
  const abort=()=>{done(false);image.removeAttribute('src')};
  signal.addEventListener('abort',abort,{once:true});image.onload=()=>done(!!image.naturalWidth);image.onerror=()=>done(false);image.src=url;
 });
}
export async function prepareMediaArtwork(src,signal){
 const inline=inlineArtwork(src);if(inline)return inline;
 const url=usableURL(src,Date.now());if(!url)throw Error('Artwork URL unavailable');
 let r;try{r=await fetch(url,{signal,cache:'no-store'})}catch(e){if(!signal.aborted&&/^https?:/i.test(url)&&e instanceof TypeError)return verifyRemoteImage(url,signal);throw e}if(!r.ok)throw Error('Artwork not available');
 const size=Number(r.headers.get('Content-Length')||0);if(size>LIMIT)throw Error('Artwork too large');
 const blob=await r.blob();if(!imageType.test(blob.type)||!blob.size||blob.size>LIMIT)throw Error('Invalid artwork');
 const local=inlineArtwork(await dataURL(blob));if(!local)throw Error('Invalid artwork data');
 // Decoupled from the signature's lifetime, with a verified HTTP fallback
 // for platforms which prefer a network URL. Do not offer a revoked blob URL.
 return /^https?:/i.test(url)?[...local,{src:url,type:blob.type}]:local;
}
export function createMediaArtwork({read,publish,prepare=prepareMediaArtwork,now=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout,normalize=usableURL}){
 let state=null,last=null,scope=null,cache=new Map(),timer=null,flight=null;
 const snapshot=()=>{try{return read()}catch{return null}};
 const delays=[2000,6000,15000,45000];
 function clearTimer(){if(timer!==null)cancel(timer);timer=null}
 function cancelPending(){clearTimer();flight?.controller.abort();flight=null}
 function identity(s){return s.identity||s.src||''}
 function trackKey(s){return JSON.stringify([s.scope||'',s.id])}
 function still(s,key){const current=snapshot();return !!current&&trackKey(current)===trackKey(s)&&identity(current)===key}
 const validArt=art=>Array.isArray(art)&&art.some(item=>localMediaArtwork(item.src)||normalize(item.src,now()));
 function remember(key,art){if(!key)return;cache.delete(key);cache.set(key,art);while(cache.size>6)cache.delete(cache.keys().next().value)}
 function send(s,force=false){
  const art=state?.art||[],key=trackKey(s),metadata=[s.title||'',s.artist||'',s.album||''];
  if(!force&&last?.key===key&&last.art===state?.art&&metadata.every((v,i)=>v===last.metadata[i]))return;
  if(publish({title:metadata[0],artist:metadata[1],album:metadata[2],artwork:art.filter(item=>localMediaArtwork(item.src)||normalize(item.src,now()))})!==false)last={key,art:state?.art,metadata};
 }
 function install(s,key,art){
  remember(key,art);state.art=art;state.artKey=key;state.attempt=0;clearTimer();send(s)
 }
 function sync({wake=false,republish=false}={}){
  const s=snapshot();
  if(!s){cancelPending();state=null;if(last||republish){publish(null);last=null}return}
  if(scope!==s.scope){scope=s.scope;cancelPending();cache.clear();state=null;last=null}
  const id=trackKey(s),key=identity(s);
  if(state?.id!==id){cancelPending();state={id,key,art:null,artKey:'',attempt:0,src:s.src||''}}
  else if(state.key!==key||state.src!==(s.src||'')){cancelPending();state.key=key;state.src=s.src||'';state.attempt=0}
  if(state.art&&!validArt(state.art)){state.art=null;state.artKey='';state.attempt=0}
  const inline=inlineArtwork(s.src),candidate=key&&cache.get(key),cached=validArt(candidate)?candidate:null;
  if(candidate&&!cached)cache.delete(key);
  if(cached&&state.artKey!==key)install(s,key,cached);
  else if(inline&&(!state.art||state.artKey!==key))install(s,key,inline);
  else send(s,republish);
  if(state.art&&state.artKey===key)return;
  if(!s.online&&!localMediaArtwork(s.src)){cancelPending();return}
  if(flight)return;
  if(wake){clearTimer();state.attempt=0}
  if(timer!==null||state.attempt>delays.length)return;
  if(!s.src&&!s.renew)return;
  const controller=new AbortController(),job={controller};flight=job;
  const timeout=schedule(()=>controller.abort(),20000);
  void (async()=>{
   try{
    let src=s.src,art;
    if(src&&(localMediaArtwork(src)||normalize(src,now())))try{art=await prepare(src,controller.signal)}catch(e){if(controller.signal.aborted)throw e}
    if(!art&&s.online&&s.renew&&!controller.signal.aborted){const fresh=await s.renew(src);if(fresh&&normalize(fresh,now())&&!controller.signal.aborted){src=fresh;art=await prepare(src,controller.signal)}}
    if(!art?.length||controller.signal.aborted)throw Error('Artwork unavailable');
    const latest=snapshot();
    // A legacy cover can get a different URL identity during our own renewal.
    // Accept exactly the URL we just obtained, never another song or account.
    if(flight===job&&latest&&trackKey(latest)===id&&(identity(latest)===key||latest.src===src)){
     state.key=identity(latest);state.src=latest.src||'';install(latest,state.key,art);
    }
   }catch{
    if(flight===job&&still(s,key)&&state.attempt<delays.length){
     const delay=delays[state.attempt++];timer=schedule(()=>{timer=null;sync()},delay);
    }else if(flight===job&&still(s,key))state.attempt=delays.length+1;
   }finally{cancel(timeout);if(flight===job){flight=null;const latest=snapshot();if(latest&&trackKey(latest)===id&&identity(latest)!==state.key)sync()}}
  })()
 }
 return {sync};
}
