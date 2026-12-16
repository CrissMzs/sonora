// Public Deezer previews are separate, transient audio; never enter the library/queue.
export function deezerPreviewURL(value){
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
   /^(?:[a-z0-9-]+\.)*dzcdn\.net$/i.test(u.hostname)?u.href:'';
 }catch{return ''}
}
export function createDeezerPreview({createAudio=()=>new Audio(),onChange=()=>{},onFinish=()=>{},timeout=15000}={}){
 let active=null;
 function stop(reason='closed'){
  const job=active;if(!job)return false;
  active=null;clearTimeout(job.timer);
  for(const [event,handler] of job.handlers)job.audio.removeEventListener(event,handler);
  try{job.audio.pause();job.audio.removeAttribute('src');job.audio.load()}catch{}
  onChange(null);onFinish(reason,job.track);return true
 }
 function start(track){
  const url=deezerPreviewURL(track?.preview);if(!url||!/^d\d{1,20}$/.test(track?.id||''))return false;
  if(active?.track.id===track.id){stop();return true}
  stop('replaced');
  let audio;try{audio=createAudio()}catch{onFinish('error',track);return false}
  const job={track,audio,handlers:[],timer:0,playing:false};active=job;
  const valid=()=>active===job;
  function publish(){
   if(!valid())return;
   const duration=Number(audio.duration),position=Number(audio.currentTime);
   onChange({track,playing:job.playing,progress:duration>0&&Number.isFinite(duration)&&Number.isFinite(position)?Math.min(1,Math.max(0,position/duration)):0})
  }
  const bind=(event,callback)=>{const handler=()=>{if(valid())callback()};job.handlers.push([event,handler]);audio.addEventListener(event,handler)};
  const arm=()=>{clearTimeout(job.timer);job.timer=setTimeout(()=>{if(valid())stop('error')},timeout)};
  bind('playing',()=>{clearTimeout(job.timer);job.playing=true;publish()});
  bind('waiting',()=>{job.playing=false;arm();publish()});
  bind('pause',()=>{job.playing=false;publish();arm()});
  bind('timeupdate',publish);bind('durationchange',publish);
  bind('ended',()=>stop('ended'));bind('error',()=>stop('error'));
  try{
   audio.preload='auto';audio.src=url;publish();arm();
   Promise.resolve(audio.play()).catch(()=>{if(valid())stop('error')});
  }catch{if(valid())stop('error')}
  return true
 }
 return {start,stop,get active(){return active?.track||null}}
}
