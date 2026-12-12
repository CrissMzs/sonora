// Keep the native media element as transport clock. A filtered block is only
// audible while it is scheduled; the original is never muted for a missing block.
import {createNeuralQueue,BLOCK} from './noise-k-queue.js';
import {RATE} from './noise-k-dsp.js';

export function nextNeuralBlock(done,count,position,realtime){const first=realtime?Math.min(count-1,Math.max(0,Math.floor(position*RATE/BLOCK))):0;for(let i=0;i<count;i++){const k=(first+i)%count;if(!done.has(k))return k}return -1}
export function voiceBlend(value,volume=1){const dry=Math.max(0,Math.min(1,Number(value)||0));return {dry,wet:(1-dry)*volume}}
export function createNeuralPlayback(player){
 let job=null,failed='',status='idle',message='',progress=0,nodes=new Map(),graph=null,anchor=null,clockCleanup=null;
 const active=()=>player.noiseK?.enabled&&player.noiseK.mode!=='off'&&(player.neuralAllowed?.()??true);
 const identity=()=>[player.generation,player.currentEntryId,player.noiseK.mode,player.noiseK.realtime,player.neuralScope?.()||'local'].join('|');
 const info=()=>({status,message,progress,hold:false,active:!!job});
 const queue=createNeuralQueue({getScope:()=>player.neuralScope?.()||'local',onChange:()=>{if(job&&job.request){const q=queue.lookup(job.id);if(q?.status==='done'&&!job.reading&&!job.complete){if(job.count>0&&job.chunks.size===job.count){job.complete=true;report('ready','Filtro guardado en este dispositivo',1);schedule()}else void loadSaved(job)}else if(q?.status==='error'||q?.status==='cancelled'){clearAudio();job.chunks.clear();failed=job.key;report('error',q.error||'Conversión cancelada',0)}else if(q&&status!=='ready')report('processing',q.status==='queued'?'En cola…':'Procesando canción…',q.progress/100)}player.emit('neuralqueue')},onChunk:(q,i,result)=>{const j=job;if(!j||j.id!==q.id||!j.realtime||j.complete||!active()||j.key!==identity())return;const pcm=result.channels;const audio=player.context?.createBuffer(2,pcm[0].length,RATE);if(!audio)return;for(let c=0;c<2;c++)audio.copyToChannel(pcm[c],c);j.count=q.count;j.chunks.set(i,audio);schedule()}});
 function report(s,m='',p=progress){if(s===status&&m===message&&p===progress)return;status=s;message=m;progress=p;player.emit('neuralchange')}
 function unmute(){if(graph&&player.context){const at=player.context.currentTime;for(const [param,value] of [[graph.dry.gain,1],[graph.wet.gain,0]])try{param.cancelScheduledValues(at);param.setValueAtTime(value,at)}catch{}}}
 function clearAudio(){unmute();for(const n of nodes.values())try{n.node.onended=null;n.node.stop();n.node.disconnect()}catch{}nodes.clear();graph=null;anchor=null}
 function stopClock(){const cleanup=clockCleanup;clockCleanup=null;cleanup?.()}
 function stop(resetFailure=true){const old=job;job=null;stopClock();clearAudio();if(old){old.chunks.clear();old.savedPCM=null}if(resetFailure)failed='';report('idle','',0)}
 function invalidate(){clearAudio()}
 function gate(ctx,g){
  const now=ctx.currentTime,spans=[...nodes.values()].map(n=>[Math.max(now,n.start),n.end]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const [a,b] of spans){const last=merged.at(-1);if(last&&a<=last[1]+.006)last[1]=Math.max(last[1],b);else merged.push([a,b])}
  const dry=g.dry.gain,wet=g.wet.gain,blend=voiceBlend(player.voiceMix,player.volume);
  const covering=merged.some(([a,b])=>a<=now+.001&&b>now+.015);for(const [p,v] of [[dry,covering?blend.dry:1],[wet,covering?blend.wet:0]]){const current=p.value;p.cancelScheduledValues(now);p.setValueAtTime(current,now);p.linearRampToValueAtTime(v,now+.008)}
  for(const [start,end] of merged){const a=Math.max(now,start),b=Math.max(a,end);if(b-a<.015)continue;const f=Math.min(.008,(b-a)/3);
   if(a>now+.001||!covering){dry.setValueAtTime(1,a);wet.setValueAtTime(0,a);dry.linearRampToValueAtTime(blend.dry,a+f);wet.linearRampToValueAtTime(blend.wet,a+f)}
   dry.setValueAtTime(blend.dry,b-f);wet.setValueAtTime(blend.wet,b-f);dry.linearRampToValueAtTime(1,b);wet.linearRampToValueAtTime(0,b)
  }
 }
 function schedule(checkDrift=false){
  const j=job,ctx=player.context,a=player.audio;if(!j||j.key!==identity()||!active()||(!j.realtime&&!j.complete)||!ctx||ctx.state!=='running'||a.paused||a.ended||a.seeking||a.readyState<3||player.pendingPosition!==null||player.seekTarget!=null||player.loading||!player.wantPlay){if(nodes.size||anchor||graph)clearAudio();return}
  const g=player.graphs.get(a);if(!g?.dry||!g?.wet)return;
  // Read the confirmed native transport time, never the slider preview or pending target.
  const rate=a.playbackRate||1,now=ctx.currentTime,pos=Math.max(0,Number(a.currentTime)||0);
  if(graph!==g||!anchor||anchor.rate!==rate||checkDrift&&Math.abs(pos-(anchor.pos+(now-anchor.at)*rate))>.06){clearAudio();graph=g;anchor={pos,at:now,rate}}
  let changed=false;for(const [i,n] of nodes)if(n.end<=now){nodes.delete(i);try{n.node.disconnect()}catch{}}
  // A complete local stem needs only one source, on the same timeline.
  // Restart only at a transport discontinuity or measured drift.
  if(j.savedPCM){
   if(nodes.size)return;
   const pcm=j.savedPCM,start=now+.012,offset=pos+(start-now)*rate;
   if(offset>=pcm.duration-.005)return;
   anchor={pos,at:now,rate};
   const node=ctx.createBufferSource();node.buffer=pcm;node.playbackRate.value=rate;node.connect(g.wet);
   try{node.start(start,offset);nodes.set(-1,{node,start,end:start+(pcm.duration-offset)/rate});gate(ctx,g)}catch{try{node.disconnect()}catch{}}
   return
  }
  const current=Math.max(0,Math.floor(pos*RATE/BLOCK)),last=Math.min(j.count-1,current+3);
  // Anchor the whole schedule to one clock; never wait for a JS timer at a boundary.
  for(let i=current;i<=last;i++){
   if(nodes.has(i)||!j.chunks.has(i))continue;
   const pcm=j.chunks.get(i),from=i*BLOCK/RATE,base=0,length=pcm.length/RATE,raw=anchor.at+(from-anchor.pos)/rate,start=Math.max(now+.025,raw),offset=Math.max(0,(start-raw)*rate),end=raw+length/rate;if(end<=start+.015||offset>=length)continue;
   const node=ctx.createBufferSource();node.buffer=pcm;node.playbackRate.value=rate;node.connect(g.wet);try{node.start(start,base+offset,length-offset);nodes.set(i,{node,start,end});changed=true}catch{node.disconnect()}
  }
  if(changed)gate(ctx,g)
 }
 async function loadSaved(j){
  if(j.reading)return;j.reading=true;const valid=()=>job===j&&active()&&identity()===j.key;
  try{const blob=await queue.get(j.id,j.mode);if(!valid())return false;if(!blob)return false;
   const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!O)throw Error('Web Audio no disponible');
   const pcm=await new O(2,1,RATE).decodeAudioData(await blob.arrayBuffer());if(!valid())return false;
   clearAudio();j.chunks.clear();j.count=Math.ceil(pcm.length/BLOCK);
   j.savedPCM=pcm;
   j.complete=true;report('ready','Filtro guardado en este dispositivo',1);schedule();return true
  }catch(e){if(valid()){failed=j.key;report('error',e.message,0)}return false}finally{j.reading=false}
 }
 async function attach(j){const valid=()=>job===j&&active()&&identity()===j.key;
  if(await loadSaved(j)||!valid()||failed===j.key)return;
  try{j.request=true;const q=queue.ensure(j.track,j.mode,j.blob,j.src);j.blob=j.src=null;if(q.status==='done'){if(!await loadSaved(j)&&valid())throw Error('No se encontró la pista guardada')}else if(q.status==='error'||q.status==='cancelled'){failed=j.key;report('error',q.error||'Reintenta en Conversiones',0)}else report('processing',q.status==='queued'?'En cola…':'Procesando canción…',q.progress/100)}catch(e){if(valid()){failed=j.key;report('error',e.message,0)}}
 }
 function bindClock(j){
  stopClock();const audio=player.audio;
  const valid=()=>job===j&&j.key===identity()&&audio===player.audio&&active();
  const tick=()=>{if(!valid()){stopClock();return}schedule(true)};
  const ended=()=>{if(job===j){clearAudio();stopClock()}};
  const reset=()=>{if(valid()){clearAudio();schedule()}};
  audio.addEventListener('timeupdate',tick);
  audio.addEventListener('ended',ended,true);
  // Seeking is invalidated by Player; on seeked use actual currentTime.
  audio.addEventListener('seeked',reset,true);
  clockCleanup=()=>{audio.removeEventListener('timeupdate',tick);audio.removeEventListener('ended',ended,true);audio.removeEventListener('seeked',reset,true)};
 }
 function sync(){
  queue.checkScope();if(!active()||!player.track){if(job||status!=='idle')stop();return}
  const key=identity();if(job&&job.key!==key)stop();
  if(!job&&failed!==key&&!player.loading&&player.pendingPosition===null&&player.audio.readyState>=2&&player.audio.getAttribute('src')){
   if(!player.context||!player.graphs.has(player.audio)){player.unlockProcessing();if(!player.graphs.has(player.audio)){failed=key;report('error','No se pudo iniciar Web Audio',0);return}}
   const j={key,id:player.track.id,track:player.track,blob:player.sourceBlob,src:player.audio.getAttribute('src'),mode:player.noiseK.mode,realtime:player.noiseK.realtime,chunks:new Map(),savedPCM:null,count:0,complete:false,request:false,reading:false};job=j;report('processing','Buscando pista guardada…',0);bindClock(j);void attach(j)
  }else if(job){if(!clockCleanup&&!player.audio.ended)bindClock(job);schedule()}
 }
 return {sync,stop,invalidate,info,queue,volumeChanged:()=>{if(graph&&nodes.size)gate(player.context,graph)}}
}
