// Keep the native media element as transport clock. A filtered block is only
// audible while it is scheduled; the original is never muted for a missing block.
import {readModel,createModelWorker} from './noise-k-model.js';
import {RATE} from './noise-k-dsp.js';
const BLOCK=6*RATE,PAD=RATE/2,MAX_DURATION=360,MAX_BYTES=15*1024*1024;
export function nextNeuralBlock(done,count,position,realtime){const first=realtime?Math.min(count-1,Math.max(0,Math.floor(position*RATE/BLOCK))):0;for(let i=0;i<count;i++){const k=(first+i)%count;if(!done.has(k))return k}return -1}
export function createNeuralPlayback(player){
 let job=null,failed='',status='idle',message='',progress=0,nodes=new Map(),graph=null,anchor=null,timer=0;
 const active=()=>player.noiseK?.enabled&&player.noiseK.mode!=='off'&&(player.neuralAllowed?.()??true);
 const identity=()=>[player.generation,player.currentEntryId,player.noiseK.mode,player.noiseK.realtime].join('|');
 const info=()=>({status,message,progress,hold:!!job&&!job.realtime&&status==='processing',active:!!job});
 function report(s,m='',p=progress){if(s===status&&m===message&&p===progress)return;status=s;message=m;progress=p;player.emit('neuralchange')}
 function unmute(){if(graph&&player.context){const at=player.context.currentTime;for(const [param,value] of [[graph.dry.gain,1],[graph.wet.gain,0]])try{param.cancelScheduledValues(at);param.setValueAtTime(value,at)}catch{}}}
 function clearAudio(){unmute();for(const n of nodes.values())try{n.node.onended=null;n.node.stop();n.node.disconnect()}catch{}nodes.clear();graph=null;anchor=null}
 function stop(resetFailure=true){const old=job;job=null;clearInterval(timer);timer=0;clearAudio();if(old){old.abort.abort();old.worker?.close();old.chunks.clear()}if(resetFailure)failed='';report('idle','',0)}
 function invalidate(){clearAudio()}
 function gate(ctx,g){
  const now=ctx.currentTime,spans=[...nodes.values()].map(n=>[Math.max(now,n.start),n.end]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const [a,b] of spans){const last=merged.at(-1);if(last&&a<=last[1]+.006)last[1]=Math.max(last[1],b);else merged.push([a,b])}
  const dry=g.dry.gain,wet=g.wet.gain,volume=player.volume;
  const covering=merged.some(([a,b])=>a<=now+.001&&b>now+.015);for(const [p,v] of [[dry,covering?0:1],[wet,covering?volume:0]]){p.cancelScheduledValues(now);p.setValueAtTime(v,now)}
  for(const [start,end] of merged){const a=Math.max(now,start),b=Math.max(a,end);if(b-a<.015)continue;const f=Math.min(.008,(b-a)/3);
   if(a>now+.001||!covering){dry.setValueAtTime(1,a);wet.setValueAtTime(0,a);dry.linearRampToValueAtTime(0,a+f);wet.linearRampToValueAtTime(volume,a+f)}
   dry.setValueAtTime(0,b-f);wet.setValueAtTime(volume,b-f);dry.linearRampToValueAtTime(1,b);wet.linearRampToValueAtTime(0,b)
  }
 }
 function schedule(){
  const j=job,ctx=player.context,a=player.audio;if(!j||!active()||(!j.realtime&&!j.complete)||!ctx||ctx.state!=='running'||a.paused||a.ended||a.seeking||a.readyState<3||!player.wantPlay){if(nodes.size)clearAudio();return}
  const g=player.graphs.get(a);if(!g?.dry||!g?.wet)return;
  const rate=a.playbackRate||1,now=ctx.currentTime,pos=a.currentTime;
  if(graph!==g||!anchor||anchor.rate!==rate||Math.abs(pos-(anchor.pos+(now-anchor.at)*rate))>.16){clearAudio();graph=g;anchor={pos,at:now,rate}}
  let changed=false;for(const [i,n] of nodes)if(n.end<=now){nodes.delete(i);try{n.node.disconnect()}catch{}}
  const current=Math.max(0,Math.floor(pos*RATE/BLOCK)),last=j.realtime&&!j.complete?Math.min(j.count-1,current+2):j.count-1;
  // Anchor the whole schedule to one clock; never wait for a JS timer at a boundary.
  for(let i=current;i<=last;i++){
   if(nodes.has(i)||!j.chunks.has(i))continue;
   const pcm=j.chunks.get(i),from=i*BLOCK/RATE,to=from+pcm.length/RATE,raw=anchor.at+(from-anchor.pos)/rate,start=Math.max(now+.025,raw),offset=Math.max(0,(start-raw)*rate),end=raw+(to-from)/rate;if(end<=start+.015)continue;
   const node=ctx.createBufferSource();node.buffer=pcm;node.playbackRate.value=rate;node.connect(g.wet);try{node.start(start,offset);nodes.set(i,{node,start,end});changed=true}catch{node.disconnect()}
  }
  if(changed)gate(ctx,g)
 }
 async function source(j){
  if(player.sourceBlob)return player.sourceBlob;
  const url=player.audio.getAttribute('src');if(!url)throw Error('Audio no disponible');
  const r=await fetch(url,{signal:j.abort.signal,credentials:'omit'});if(!r.ok)throw Error('No se pudo obtener el audio');
  if(Number(r.headers.get('content-length'))>MAX_BYTES)throw Error('Audio demasiado grande para Neural');
  const reader=r.body?.getReader();if(!reader){const b=await r.blob();if(b.size>MAX_BYTES)throw Error('Audio demasiado grande para Neural');return b}
  let size=0;const parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw Error('Audio demasiado grande para Neural');parts.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}return new Blob(parts)
 }
 async function run(j){
  const valid=()=>job===j&&active()&&identity()===j.key&&!j.abort.signal.aborted;
  try{
   if(player.duration>MAX_DURATION)throw Error('Neural admite canciones de hasta 6 minutos en esta beta.');
   const model=await readModel();if(!valid())return;
   const blob=await source(j);if(!valid())return;if(blob.size>MAX_BYTES)throw Error('Audio demasiado grande para Neural');player.sourceBlob??=blob;
   const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!O)throw Error('Web Audio no disponible');
   const decoder=new O(2,1,RATE),pcm=await decoder.decodeAudioData(await blob.arrayBuffer());if(!valid())return;
   if(pcm.duration>MAX_DURATION||pcm.duration<.5)throw Error('Duración fuera del límite de Neural.');
   j.count=Math.ceil(pcm.length/BLOCK);const worker=createModelWorker();j.worker=worker;await worker.init(model);if(!valid())return;
   const done=new Set();
   while(valid()&&done.size<j.count){
    const i=nextNeuralBlock(done,j.count,player.position,j.realtime),start=i*BLOCK,end=Math.min(pcm.length,start+BLOCK),from=Math.max(0,start-PAD),to=Math.min(pcm.length,end+PAD);
    const channels=[0,1].map(c=>pcm.getChannelData(Math.min(c,pcm.numberOfChannels-1)).slice(from,to));
    const result=await worker.process(channels,j.mode,start-from,end-start);if(!valid())return;
    const audio=player.context?.createBuffer(2,end-start,RATE);if(!audio)throw Error('Activa la reproducción para iniciar Neural.');
    for(let c=0;c<2;c++)audio.copyToChannel(result.channels[c],c);
    j.chunks.set(i,audio);done.add(i);report('processing',j.realtime?'Preparando audio por adelantado…':'Separando la canción…',done.size/j.count);
    schedule()
   }
   if(!valid())return;j.complete=true;worker.close();j.worker=null;report('ready','Filtro Neural listo',1);schedule()
  }catch(e){if(valid()){const k=j.key;stop(false);failed=k;report('error',e.message||'No se pudo aplicar Neural',0)}}
 }
 function sync(){
  if(!active()||!player.track){if(job||status!=='idle')stop();return}
  const key=identity();if(job&&job.key!==key)stop();
  if(!job&&failed!==key&&!player.loading&&player.audio.getAttribute('src')){
   if(!player.context||!player.graphs.has(player.audio)){player.unlockProcessing();if(!player.graphs.has(player.audio)){failed=key;report('error','No se pudo iniciar Web Audio',0);return}}
   const j={key,mode:player.noiseK.mode,realtime:player.noiseK.realtime,abort:new AbortController(),chunks:new Map(),count:0,complete:false,worker:null};job=j;report('processing',j.realtime?'Preparando tiempo real…':'Preparando canción…',0);timer=setInterval(schedule,200);void run(j)
  }else if(job)schedule()
 }
 return {sync,stop,invalidate,info,volumeChanged:()=>{if(graph&&nodes.size)gate(player.context,graph)}}
}
