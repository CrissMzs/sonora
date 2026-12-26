// Playback requests are isolated from optional background work. A cancelled
// selection must not cancel an authentication refresh shared by other callers.
export function abortable(task,signal){
 if(!signal)return Promise.resolve(task);
 return new Promise((resolve,reject)=>{
  const stop=()=>{signal.removeEventListener('abort',stop);reject(signal.reason||new DOMException('Cancelado','AbortError'))};
  if(signal.aborted){stop();Promise.resolve(task).catch(()=>{});return}
  signal.addEventListener('abort',stop,{once:true});
  Promise.resolve(task).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));
 });
}
export function playbackNetworkError(error){
 return ['AbortError','TimeoutError','NetworkError','TypeError'].includes(error?.name)||/fetch|network|timed?\s*out|aborted|sin conexión|renovar la sesión|HTTP (?:429|5\d\d)/i.test(error?.message||'');
}
export function playbackErrorMessage(error){
 if(error?.name==='NotAllowedError')return 'Pulsa reproducir para iniciar el audio.';
 return playbackNetworkError(error)?'Conexión lenta o interrumpida. Puedes seguir escuchando canciones descargadas.':error?.message||'No se pudo reproducir el audio.';
}
const pause=(ms,signal)=>{let timer;return abortable(new Promise(resolve=>{timer=setTimeout(resolve,ms)}),signal).finally(()=>clearTimeout(timer))};
// A signed stream can outlive the pause but not its authorization window.
export function expiredPlaybackURL(src,now=Date.now()){
 try{const url=new URL(src);return url.pathname==='/audio'&&url.searchParams.has('sig')&&url.searchParams.has('expires')&&Number(url.searchParams.get('expires'))*1000<=now}catch{return false}
}
// Some browsers resolve play() without advancing the media clock. Treat that
// as a stalled resume, not successful playback; callers own the deadline.
export function waitForMediaAdvance(audio,position,{signal,audible=()=>true,valid=()=>true}={}){
 return new Promise((resolve,reject)=>{
  let timer;const finish=error=>{clearInterval(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve()};
  const abort=()=>finish(signal.reason||new DOMException('Cancelado','AbortError'));
  const check=()=>{if(!valid())return finish();if(signal?.aborted)return abort();if(audio.error)return finish(Error('No se pudo reanudar el audio'));if(audio.ended||(!audio.paused&&!audio.seeking&&audio.currentTime>position+.02&&audible()))finish()};
  if(signal?.aborted)return abort();signal?.addEventListener('abort',abort,{once:true});timer=setInterval(check,80);check();
 });
}
export function createPlaybackURLResolver({sign,scope,now=Date.now,online=()=>navigator.onLine,wait=pause}){
 const cache=new Map();
 let previousScope=null;
 return async function resolve(source,{signal,timeout=35000,retry=true,refresh=false}={}){
  const current=scope();if(current!==previousScope){cache.clear();previousScope=current}
  const check=()=>{if(signal?.aborted)throw signal.reason||new DOMException('Cancelado','AbortError');if(current!==scope())throw Error('La sesión cambió.');};
  check();
  if(!source?.startsWith('r2:'))return sign(source,{signal,timeout});
  const stored=cache.get(source);
  if(!refresh&&stored&&stored.expires>now()+90000){cache.delete(source);cache.set(source,stored);return stored.url}
  cache.delete(source);
  let last;
  for(let attempt=0;attempt<(retry?2:1);attempt++){
   check();
   const deadline=AbortSignal.timeout(timeout),combined=signal?AbortSignal.any([signal,deadline]):deadline;
   try{
    const url=await abortable(sign(source,{signal:combined,timeout}),combined);check();
    const expires=Number(new URL(url).searchParams.get('expires'))*1000;
    if(current&&Number.isFinite(expires)&&expires>now()+90000){cache.set(source,{url,expires});while(cache.size>64)cache.delete(cache.keys().next().value)}
    return url;
   }catch(error){
    check();last=error;if(!retry||attempt||!online()||!playbackNetworkError(error))throw error;
    // Refresh failures use a short cooldown; do not repeatedly hit auth.
    await wait(/renovar la sesión/i.test(error?.message||'')?5000:750,signal);
   }
  }
  throw last;
 };
}
