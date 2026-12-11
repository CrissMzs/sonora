import {singleMediaPlatform,decodeTail} from './audio-preferences.js';
import {getAudio} from './database.js';
import {audioURL} from './cloud.js';
import {defaultEQ,normalizeEQ,createEQBus,applyEQ} from './equalizer.js';
import {normalizeNeuralSettings} from './noise-k-model.js';
import {createNeuralPlayback} from './noise-k-playback.js';

// Consecutive buffers use the same hardware audio clock. The ended callback
// updates metadata only: the next source is already scheduled at the exact boundary.
const PCM_LIMIT=128*1024*1024, FILE_LIMIT=16*1024*1024;
class ClockAudio extends EventTarget{
 constructor(ctx){super();this.ctx=ctx;this.output=ctx.createGain();this.src='';this.currentSrc='';this.preload='auto';this.readyState=0;this.paused=true;this.ended=false;this.seeking=false;this.error=null;this.playbackRate=1;this.position=0;this.buffer=null;this.active=null;this.future=null;this.timer=null}
 get duration(){return this.buffer?.duration||NaN}
 get currentTime(){return this.active&&!this.paused?Math.max(0,Math.min(this.duration,this.active.offset+this.ctx.currentTime-this.active.at)):this.position}
 set currentTime(value){const t=Math.max(0,Math.min(Number(value)||0,this.duration||0)),playing=!this.paused;this.halt();this.position=t;this.ended=false;this.fire('seeking');if(playing&&t<this.duration)this.start(t);else if(playing){this.paused=true;this.ended=true;this.fire('ended')}this.fire('seeked')}
 get volume(){return this.output.gain.value}set volume(v){this.output.gain.value=v}
 getAttribute(n){return n==='src'?this.src||null:null}
 fire(type){this.dispatchEvent(new Event(type))}
 setBuffer(buffer,src,offset=0){this.halt();this.buffer=buffer;this.src=this.currentSrc=src;this.position=Math.max(0,Math.min(offset,buffer.duration));this.readyState=4;this.paused=true;this.ended=false}
 make(buffer,at,offset=0){const node=this.ctx.createBufferSource();node.buffer=buffer;node.connect(this.output);const r={node,buffer,at,offset,end:at+buffer.duration-offset};node.onended=()=>this.finished(r);try{node.start(at,offset)}catch(e){node.disconnect();throw e}return r}
 dispose(r){if(!r)return;try{r.node.onended=null;r.node.stop()}catch{}try{r.node.disconnect()}catch{}}
 cancelFuture(){const r=this.future;this.future=null;this.dispose(r)}
 halt(){this.cancelFuture();const r=this.active;this.active=null;this.dispose(r);clearInterval(this.timer);this.timer=null}
 start(offset){this.active=this.make(this.buffer,this.ctx.currentTime+.015,offset);this.paused=false;this.ended=false;clearInterval(this.timer);this.timer=setInterval(()=>this.fire('timeupdate'),200)}
 async play(){if(!this.buffer)throw Error('Audio no preparado');if(!this.paused)return;if(this.ctx.state!=='running')await this.ctx.resume();if(this.ctx.state!=='running')throw Error('AudioContext no disponible');if(this.position>=this.duration)this.position=0;this.start(this.position);this.fire('play');this.fire('playing')}
 pause(){if(this.paused)return;const pos=this.currentTime;this.halt();this.position=pos;this.paused=true;this.fire('pause')}
 schedule(item,commit){if(!this.active||this.paused||!item.pcm||this.ctx.state!=='running')return;if(this.future?.item===item)return;this.cancelFuture();const at=this.active.end;if(at<=this.ctx.currentTime)return;const r=this.make(item.pcm,at);r.item=item;r.commit=commit;this.future=r}
 finished(r){if(this.active!==r)return;try{r.node.disconnect()}catch{}const next=this.future,previousSrc=this.src;this.future=null;
  if(next){this.active=next;this.buffer=next.buffer;this.src=this.currentSrc=next.item.url;this.position=0;this.ended=false;this.paused=false;
   if(next.commit(next.item)){this.fire('timeupdate');if(this.ctx.currentTime>=next.end)this.finished(next);return}
   this.dispose(next);this.buffer=r.buffer;this.src=this.currentSrc=previousSrc;
  }
  this.active=null;clearInterval(this.timer);this.timer=null;this.position=this.duration;this.paused=true;this.ended=true;this.fire('ended')
 }
 removeAttribute(n){if(n==='src'){this.halt();this.buffer=null;this.src=this.currentSrc='';this.position=0;this.paused=true;this.ended=false;this.readyState=0}}
 load(){}
 close(){this.removeAttribute('src');try{this.output.disconnect()}catch{}}
}
async function boundedAudioFile(src,signal){const res=await fetch(src,{signal});if(!res.ok||Number(res.headers.get('content-length'))>FILE_LIMIT||!res.body?.getReader)throw Error('Audio fuera de límite');const reader=res.body.getReader(),parts=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>FILE_LIMIT){await reader.cancel();throw Error('Audio fuera de límite')}parts.push(value)}}finally{reader.releaseLock()}if(!size)throw Error('Audio vacío');return new Blob(parts,{type:res.headers.get('content-type')||'audio/mpeg'})}

export class Player extends EventTarget{
 constructor(){
  super();this.audio=new Audio();this.nativeAudio=this.audio;this.audio.preload='none';this.track=null;this.coverDirection=null;this.queue=[];this.index=-1;this.currentEntryId=null;this.shuffle=false;this.repeat=0;this.offline=false;this.quality='128';this.generation=0;this.url=null;this.pendingPosition=null;this.loading=false;this.wantPlay=false;this.shufflePlan=null;this.shuffleHistory=[];this.volume=1;this.context=null;this.graphs=new WeakMap();this.eq=defaultEQ();this.noiseK=normalizeNeuralSettings();this.voiceMix=1;this.neural=createNeuralPlayback(this);this.eqBus=null;this.mediaPositionAt=0;this.mediaPositionKey='';this.normalization=false;this.crossfade=0;this.gapless=false;this.nextPreload=null;this.gapStandby=null;this.activeMedia=null;this.fadePending=null;this.fadeTail=null;this.fadeFailed='';this.fadeStandby=null;this.fadePrime=null;this.boundAudio=new WeakSet();this.mediaActionsSession=null;this.singleMedia=singleMediaPlatform(navigator);this.sourceBlob=null;this.bufferTail=null;this.seekHoldUntil=0;this.nativeSeekUntil=0;
  this.audioSession();this.bindAudio(this.audio);this.bindMediaActions();
  document.addEventListener('visibilitychange',()=>{if(this.singleMedia&&document.hidden){this.leaveClockAudio(true);this.disposePrepared(this.nextPreload,true)}this.audioSession();this.bindMediaActions();this.syncMediaState();if(!this.audio.paused){this.resumeEQ();this.tickEffects()}});
  window.addEventListener('pageshow',()=>{this.audioSession();this.bindMediaActions();this.syncMediaState()});
 }
 get shareBarrier(){return !!this._shareBarrier}
 set shareBarrier(v){this._shareBarrier=!!v;if(v)this.leaveClockAudio()}
 clockEligible(){return this.gapless&&!this.crossfade&&!this.shareBarrier&&!this.noiseKActive()&&!(this.singleMedia&&document.hidden)&&this.context?.state==='running'}
 async decodeClock(blob,track){const ctx=this.context;if(!ctx||!blob?.arrayBuffer||blob.size>FILE_LIMIT)return null;const expected=Number(track?.duration)||0;if(expected>0&&expected*ctx.sampleRate*8>PCM_LIMIT)return null;
  try{const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());if(decoded.length*decoded.numberOfChannels*4>PCM_LIMIT||!decoded.length)return null;return decoded}catch{return null}
 }
 useClock(buffer,src,position){const old=this.audio;this.nativeAudio=old;const a=new ClockAudio(this.context);a.volume=this.volume;a.setBuffer(buffer,src,position);this.audio=a;this.bindAudio(a);this.setActiveMedia(a);if(!this.graph(a)){a.close();this.audio=old;this.activeMedia=null;return null}this.emit('audiochange');return a}
 closeClockGraph(a){const g=this.graphs.get(a);if(!g)return;for(const node of [g.source,g.dry,g.wet,g.meter,g.level,g.fade])try{node.disconnect()}catch{}this.graphs.delete(a)}
 leaveClockAudio(keepPrepared=false){
  const a=this.audio;if(!(a instanceof ClockAudio))return;
  const position=a.currentTime,src=a.src,playing=this.wantPlay,oldURL=this.url;
  if(keepPrepared){a.cancelFuture();if(this.nextPreload)this.nextPreload.pcm=null}else this.cancelNextPreload();this.activeMedia=null;this.closeClockGraph(a);a.close();this.audio=this.nativeAudio;this.pendingPosition=position;
  this.audio.preload='auto';this.audio.crossOrigin='anonymous';this.audio.src=src;this.setActiveMedia();this.url=oldURL;this.bindAudio(this.audio);this.emit('audiochange');this.applyPosition();
  if(playing)void this.playSource();else this.syncMediaState();this.emit('update')
 }
 async prepareClockNext(item){
  if(!item?.blob||item.decoding||item.failedPCM||!this.clockEligible())return;
  const audio=this.audio;
  if(!item.pcm){item.decoding=true;const buffer=await this.decodeClock(item.blob,item.track);item.decoding=false;if(this.nextPreload!==item||this.audio!==audio||item.abort.signal.aborted)return;if(!buffer){item.failedPCM=true;return}item.pcm=buffer}
  if(this.nextPreload!==item||!this.clockEligible()||this.audio!==audio||!(audio instanceof ClockAudio))return;
  try{audio.schedule(item,x=>this.promoteClock(x,audio))}catch{item.failedPCM=true}
 }
 promoteClock(item,audio){
  if(this.audio!==audio||this.nextPreload!==item||!this.wantPlay||this.queue[this.nextIndex(true)]?.queueId!==item.track.queueId||!this.isPlayable(item.track))return false;
  const next=this.queue.find(t=>t.queueId===item.track.queueId);if(!next)return false;
  const oldURL=this.url;this.nextPreload=null;this.emit('beforeaudiochange');this.rememberShuffle(next.queueId);this.resetNoiseK();this.coverDirection='forward';this.generation++;this.track=next;this.index=this.queue.indexOf(next);this.currentEntryId=next.queueId;this.pendingPosition=null;this.sourceQuality=item.quality;this.sourceBlob=item.blob;this.url=item.url;this.loading=false;this.mediaPositionKey='';this.setActiveMedia(audio,true);if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
  if(oldURL&&oldURL!==this.url)URL.revokeObjectURL(oldURL);this.media(item.metadata||next);this.syncMediaState();this.emit('track',next);this.emit('update');this.tickEffects();return true
 }
 audioSession(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch{}}
 bindMediaActions(force=false){
  const session=navigator.mediaSession;if(!session||(!force&&this.mediaActionsSession===session))return;
  this.mediaActionsSession=session;
  // iOS prioritizes skip-interval controls if those handlers are active.
  // Explicitly unregister them before advertising music-track controls.
  const actions={
   seekbackward:null,seekforward:null,
   play:()=>this.resume(),pause:()=>this.pause(),
   previoustrack:()=>this.prev(true),nexttrack:()=>this.next(),
   seekto:d=>this.nativeSeek(d)
  };
  for(const [name,fn] of Object.entries(actions))try{session.setActionHandler(name,fn)}catch{}
 }
 refreshNativeSeek(){this.bindMediaActions(true)}
 nativeSeek(d){if(!Number.isFinite(d?.seekTime))return;this.nativeSeekUntil=Date.now()+(d.fastSeek?1200:0);this.seek(d.seekTime,{native:true,fast:!!d.fastSeek})}
 syncMediaState(){
  const session=navigator.mediaSession;if(!session)return;
  try{session.playbackState=!this.track?'none':this.audio.paused||this.audio.ended?'paused':'playing'}catch{}
  this.syncMediaPosition(true);
 }
 syncMediaPosition(force=false){
  const session=navigator.mediaSession;if(typeof session?.setPositionState!=='function')return;
  try{
   const duration=this.audio.readyState>=1&&Number.isFinite(this.audio.duration)?this.audio.duration:0,rate=this.audio.playbackRate;
   if(Date.now()<this.nativeSeekUntil||(!force&&this.audio.seeking))return;
   if(!this.track){if(force)session.setPositionState();this.mediaPositionKey='';return}
   if(!Number.isFinite(duration)||duration<=0)return;
   const position=Math.max(0,Math.min(duration,Number(this.position)||0)),now=Date.now();
   const key=this.currentEntryId+'|'+duration+'|'+rate;
   if(!force&&key===this.mediaPositionKey)return;
   session.setPositionState({duration,position,playbackRate:Number.isFinite(rate)&&rate>0?rate:1});this.mediaPositionAt=now;this.mediaPositionKey=key;
  }catch{}
 }
 setActiveMedia(audio=this.audio,armed=false){this.activeMedia={audio,generation:this.generation,src:audio.src,armed,ended:false}}
 mediaMatches(audio=this.audio){const m=this.activeMedia;return !!m&&m.audio===audio&&audio===this.audio&&m.generation===this.generation&&!!audio.currentSrc&&audio.currentSrc===m.src}
 armMedia(audio=this.audio){if(this.mediaMatches(audio)&&!audio.ended&&audio.readyState>=2){this.activeMedia.armed=true;this.activeMedia.ended=false}}
 handleEnded(audio){if(!this.mediaMatches(audio)||!audio.ended||audio.seeking||!this.activeMedia.armed||this.activeMedia.ended||!this.wantPlay||this.loading)return;this.activeMedia.ended=true;void this.next(true)}
 bindAudio(audio){
  if(this.boundAudio.has(audio))return;this.boundAudio.add(audio);
  audio.addEventListener('ended',()=>this.handleEnded(audio));
  audio.addEventListener('loadedmetadata',()=>{if(audio===this.audio){this.applyPosition();this.bindMediaActions();this.syncMediaState()}});
  audio.addEventListener('seeked',()=>{if(audio===this.audio){if(Date.now()>=this.nativeSeekUntil)this.syncMediaPosition(true);this.tickEffects()}});
  audio.addEventListener('canplay',()=>{if(audio===this.audio){this.applyPosition();this.refreshNativeSeek();this.syncMediaPosition(true);this.tickEffects()}});
  for(const event of ['play','playing','pause','timeupdate','loadedmetadata','durationchange','waiting','canplay','seeking','seeked','ratechange','ended']){
   audio.addEventListener(event,()=>{if(audio!==this.audio)return;if(['pause','seeking','waiting','ratechange','ended'].includes(event))this.neural.invalidate();if(event==='playing'){this.armMedia(audio);this.resumeEQ();this.tickEffects()}if(['play','playing','pause','ended'].includes(event))this.syncMediaState();else if(event!=='seeking'&&event!=='waiting')this.syncMediaPosition(event!=='timeupdate');this.emit('update')});
  }
  audio.addEventListener('timeupdate',()=>{if(audio===this.audio&&(this.normalization||this.crossfade||this.gapless))this.tickEffects()});
  audio.addEventListener('error',()=>{if(audio===this.audio&&audio.getAttribute('src')){this.syncMediaState();this.emit('problem','No se pudo reproducir este archivo. Comprueba la conexión o la descarga.')}});
 }
 configure({equalizer=this.eq,normalization=false,crossfade=0,gapless=false,noiseK}={}){this.setEqualizer(equalizer);this.setNoiseK({...noiseK,mode:'off'});this.setAudioEffects({normalization,crossfade,gapless})}
 setNoiseK(value,unlock=false){const v=normalizeNeuralSettings(value),changed=JSON.stringify(v)!==JSON.stringify(this.noiseK);this.noiseK=v;if(changed){this.voiceMix=v.mode==='off'?1:0;this.neural.stop()}if(unlock&&this.noiseKActive()){this.leaveClockAudio();this.cancelCrossfade();this.unlockProcessing();this.neural.sync()}}
 setVoiceMix(value){const mix=Math.max(0,Math.min(1,Number(value)||0));if(this.voiceMix===mix)return;this.voiceMix=mix;this.neural.volumeChanged()}
 resetNoiseK(){if(this.noiseK.mode!=='off')this.setNoiseK({...this.noiseK,mode:'off'})}
 repeatMode(){return this.repeat}
 noiseKActive(){return this.noiseK.enabled&&this.noiseK.mode!=='off'&&(this.neuralAllowed?.()??true)}
 setAudioEffects({normalization=false,crossfade=0,gapless=this.gapless}={},unlock=false){if(this.gapless!==(gapless===true)){this.cancelNextPreload();this.cancelCrossfade()}this.gapless=gapless===true;const next=Math.max(0,Math.min(12,Number(crossfade)||0));if(next!==this.crossfade){this.cancelNextPreload();this.cancelCrossfade()}this.crossfade=next;this.normalization=normalization===true;const g=this.graphs.get(this.audio);if(!this.normalization&&g?.level){g.level.gain.cancelScheduledValues(this.context.currentTime);g.level.gain.setTargetAtTime(1,this.context.currentTime,.04);g.energy=0}if(this.audio instanceof ClockAudio&&(!this.gapless||this.crossfade||this.shareBarrier||this.noiseKActive()))this.leaveClockAudio();if(unlock&&(this.normalization||this.crossfade||this.gapless)){this.unlockProcessing();if(this.audio.paused)this.primeCrossfade();this.tickEffects()}if(this.gapless)this.tickEffects()}
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));if(this.bufferTail)this.stopBufferTail();for(const a of [this.audio,this.fadePending?.audio,this.fadeTail?.audio])if(a)try{a.volume=this.volume}catch{}this.neural.volumeChanged()}
 setEqualizer(value,unlock=false){this.eq=normalizeEQ(value);if(this.eqBus&&this.context)applyEQ(this.eqBus,this.eq,this.context);if(unlock)this.unlockProcessing()}
 resumeEQ(){try{if(this.context&&this.context.state!=='running'&&this.context.state!=='closed')void this.context.resume().catch(()=>{})}catch{}}
 unlockProcessing(){
  this.audioSession();
  if(!this.eq.enabled&&!this.normalization&&!this.crossfade&&!this.gapless&&!this.noiseKActive()&&!this.graphs.has(this.audio))return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C({latencyHint:'playback'});
   if((this.eq.enabled||this.normalization||this.crossfade||this.noiseKActive())&&this.audio.getAttribute('src'))this.graph(this.audio);
   this.resumeEQ();
  }catch{}
 }
 // Prime Web Audio only from a user gesture; do not attach the media source until
 // the lyrics card needs a live spectrum. If unavailable, keep native playback.
 prepareVisualAudio(){
  try{
   if(!this.track||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
   const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C({latencyHint:'playback'});
   this.resumeEQ();
  }catch{}
 }
 visualAnalyser(){
  if(this.audio.paused||this.audio.ended||!this.audio.getAttribute('src')||this.context?.state!=='running')return null;
  if(!this.graphs.has(this.audio))this.graph(this.audio);
  if(!this.graphs.has(this.audio)||!this.eqBus)return null;
  // Dedicated analysis tap with short smoothing; the existing EQ analyser and
  // audible signal path are untouched. AnalyserNode needs no output connection.
  try{
   if(!this.lyricAnalyser){const node=this.context.createAnalyser();node.fftSize=2048;node.smoothingTimeConstant=.12;node.minDecibels=-95;node.maxDecibels=-15;this.eqBus.master.connect(node);this.lyricAnalyser=node}
   return this.lyricAnalyser;
  }catch{return null}
 }
 releaseVisualAnalyser(node){
  if(!node||node!==this.lyricAnalyser)return;
  try{this.eqBus?.master.disconnect(node)}catch{}
  this.lyricAnalyser=null;
 }
 graph(audio){
  if(!this.context||this.context.state==='closed')return null;
  if(this.graphs.has(audio))return this.graphs.get(audio);
  try{
   const ctx=this.context;if(!this.eqBus)this.eqBus=createEQBus(ctx,this.eq);const source=audio instanceof ClockAudio?audio.output:ctx.createMediaElementSource(audio),meter=ctx.createAnalyser(),level=ctx.createGain(),fade=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();wet.gain.value=0;meter.fftSize=2048;source.connect(dry);dry.connect(meter);wet.connect(meter);meter.connect(level);level.connect(fade);fade.connect(this.eqBus.input);
   const g={source,meter,level,fade,dry,wet,samples:new Float32Array(meter.fftSize),energy:0};this.graphs.set(audio,g);return g;
  }catch{return null}
 }

 // Adaptive RMS leveling on the existing graph. Bounded gain and peak headroom
 // avoid clipping; no file decoding, network requests or storage changes.
 normalizeAudio(audio=this.audio){
  const g=this.graphs.get(audio),ctx=this.context;if(!g||ctx?.state!=='running'||audio.paused||audio.seeking||audio.readyState<2)return;
  try{g.meter.getFloatTimeDomainData(g.samples);let sum=0,peak=0;for(const x of g.samples){sum+=x*x;peak=Math.max(peak,Math.abs(x))}const rms=Math.sqrt(sum/g.samples.length);if(rms<.012)return;g.energy=g.energy?g.energy*.85+rms*.15:rms;const target=Math.max(.25,Math.min(1.41,.126/g.energy,.89/Math.max(peak,.001)));g.level.gain.setTargetAtTime(target,ctx.currentTime,.25)}catch{}
 }
 // Keep a second media element instead of creating a new autoplay-restricted
 // element for every song. Its graph is reusable for the life of the player.
 // One bounded, ephemeral compressed file. No writes to IndexedDB, R2 or the download queue.
 cancelNextPreload(){if(this.audio instanceof ClockAudio)this.audio.cancelFuture();const item=this.nextPreload;this.nextPreload=null;item?.abort?.abort();this.disposePrepared(item)}
 disposePrepared(item,keepURL=false){if(!item)return;const audio=item.audio;item.audio=null;if(audio&&audio!==this.audio){try{audio.pause();audio.removeAttribute('src');audio.load()}catch{}}if(!keepURL&&item.url){URL.revokeObjectURL(item.url);item.url=null}}
 prepareStandby(item){
  if(this.audio instanceof ClockAudio){void this.prepareClockNext(item);return}
  if(this.clockEligible())void this.prepareClockNext(item);
  if(!item?.blob||item.audio||this.crossfade||this.shareBarrier||this.noiseKActive()||this.singleMedia&&document.hidden)return;
  try{let audio=this.gapStandby;if(!audio||audio===this.audio||audio===this.fadeStandby||audio===this.fadeTail?.audio)audio=new Audio();this.gapStandby=audio;item.audio=audio;item.url=item.url||URL.createObjectURL(item.blob);audio.crossOrigin='anonymous';audio.preload='auto';audio.volume=this.volume;audio.src=item.url;audio.load()}catch{this.disposePrepared(item)}
 }
 // Only promote a fully buffered standby. A rejected or stalled play returns to
 // the already-authorized native element, with the same queue entry and file.
 async playPreparedStandby(item,old,gen){
  const a=item.audio;if(!a||a===old||a.readyState<3||a.error||this.shareBarrier||this.crossfade||this.singleMedia&&document.hidden)return false;
  let timer;try{
   this.audio=a;this.gapStandby=old;this.bindAudio(a);this.setActiveMedia(a);this.emit('audiochange');
   const graph=this.graphs.get(a);if(graph&&this.context){const at=this.context.currentTime;graph.fade.gain.cancelScheduledValues(at);graph.fade.gain.setValueAtTime(1,at);graph.level.gain.setValueAtTime(1,at);graph.energy=0}
   if(this.eq.enabled||this.normalization){this.unlockProcessing();this.graph(a)}
   await Promise.race([a.play(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Standby not playing')),350)})]);
   if(gen!==this.generation||this.audio!==a)return true;
   if(!this.wantPlay)a.pause();this.armMedia(a);this.syncMediaState();this.tickEffects();return true
  }catch{
   if(gen!==this.generation||this.audio!==a)return true;
   this.activeMedia=null;try{a.pause();a.removeAttribute('src');a.load()}catch{}
   this.audio=old;this.gapStandby=a;this.emit('audiochange');return false
  }finally{clearTimeout(timer)}
 }
 preparedFor(track){const item=this.nextPreload;return item?.generation===this.generation&&item.track.queueId===track?.queueId&&item.track.id===track?.id&&(!(this.offline||!navigator.onLine)||item.local!==false)?item:null}
 takePrepared(track){const item=this.preparedFor(track);if(!item?.blob)return null;this.nextPreload=null;return item}
 async prepareNextFile(track){
  const item={track,generation:this.generation,abort:new AbortController(),local:null,blob:null,failed:false};this.nextPreload=item;
  const valid=()=>this.nextPreload===item&&this.generation===item.generation&&!item.abort.signal.aborted;
  try{
   const local=await getAudio(track.id);if(!valid())return;
   if(local?.blob){item.local=true;item.blob=local.blob;item.quality=(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado';item.metadata=local.track||track}
   else{
    item.local=false;if(this.offline||!navigator.onLine)throw Error('Sin conexión');
    const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Sin audio');
    const src=await audioURL(variants[q]);if(!valid())return;
    const timeout=setTimeout(()=>item.abort.abort(),45000);
    try{const res=await fetch(src,{signal:item.abort.signal});if(!res.ok||Number(res.headers.get('content-length'))>16*1024*1024||!res.body?.getReader)throw Error('Precarga no disponible');
     const reader=res.body.getReader(),parts=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16*1024*1024){await reader.cancel();throw Error('Precarga demasiado grande')}parts.push(value)}}finally{reader.releaseLock()}
     if(!valid()||!size)return;item.blob=new Blob(parts,{type:res.headers.get('content-type')||'audio/mpeg'});item.quality=(q==='original'?'Original':q+' kbps')+' · Streaming';item.metadata=track;
    }finally{clearTimeout(timeout)}
   }
   if(valid()){item.url=URL.createObjectURL(item.blob);this.prepareStandby(item);this.tickEffects()}
  }catch{if(this.nextPreload===item)item.failed=true}
 }
 tickNextPreload(){
  if(!this.gapless||this.shareBarrier||this.loading||!this.track||this.repeat===2){this.cancelNextPreload();return}
  const index=this.nextIndex(true),track=this.queue[index];if(!track||index===this.index||!this.isPlayable(track)){this.cancelNextPreload();return}
  if(this.nextPreload&&!this.preparedFor(track))this.cancelNextPreload();
  if(this.fadePending||!this.wantPlay||this.audio.paused||this.audio.seeking||this.audio.readyState<3)return;
  if(this.nextPreload){this.prepareStandby(this.nextPreload);return}
  // Prioritize local audio as soon as the current track is ready.
  void this.prepareNextFile(track)
 }
 standbyAudio(){if(!this.fadeStandby){const a=new Audio();a.preload='auto';a.crossOrigin='anonymous';this.fadeStandby=a}return this.fadeStandby}
 primeCrossfade(){
  if(this.noiseKActive()||this.shareBarrier||this.singleMedia||!this.crossfade||document.hidden||navigator.userActivation?.isActive!==true||!this.audio.paused||this.fadePending||this.fadeTail||this.fadePrime)return;
  const a=this.standbyAudio();if(a===this.audio||a.getAttribute('src')||a.noiseUnlocked)return;
  // A very short silent WAV, generated locally, authorizes the spare element
  // on the same user gesture that starts the real track. Never fetch a file.
  const bytes=new Uint8Array(44+160);const d=new DataView(bytes.buffer);for(const [at,str] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<str.length;i++)bytes[at+i]=str.charCodeAt(i);
  d.setUint32(4,bytes.length-8,true);d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);d.setUint32(40,160,true);
  const src='data:audio/wav;base64,'+btoa(String.fromCharCode(...bytes));a.src=src;
  const g=this.graph(a);if(g)g.fade.gain.value=0;
  const item={audio:a,cleanup:null};const cleanup=()=>{if(this.fadePrime!==item)return;this.fadePrime=null;if(a.getAttribute('src')===src){a.pause();a.removeAttribute('src');a.load()}};item.cleanup=cleanup;this.fadePrime=item;
  try{Promise.resolve(a.play()).then(()=>{a.noiseUnlocked=true;cleanup();this.tickEffects()},()=>cleanup())}catch{cleanup()}
 }
 clearFadeAudio(item){if(!item)return;item.abort?.abort();const a=item.audio;if(item.timer)clearTimeout(item.timer);if(a){for(const [event,fn] of item.listeners||[])a.removeEventListener(event,fn);try{a.pause();a.removeAttribute('src');a.load()}catch{}const g=this.graphs.get(a);if(g&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(0,at);g.level.gain.cancelScheduledValues(at);g.level.gain.setValueAtTime(1,at);g.energy=0}if(a!==this.audio)this.fadeStandby=a}if(item.url)URL.revokeObjectURL(item.url)}
 cancelCrossfade(){
  this.stopBufferTail();
  const pending=this.fadePending,tail=this.fadeTail;this.fadePending=null;this.fadeTail=null;
  this.clearFadeAudio(pending);this.clearFadeAudio(tail);
  const g=this.graphs.get(this.audio);if(g?.fade&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(1,at)}
 }
 async prepareCrossfade(track,key){
  const item={key,track,generation:this.generation,from:this.audio,audio:null,url:null,ready:false,starting:false};this.fadePending=item;
  const valid=()=>this.fadePending===item&&this.generation===item.generation&&this.audio===item.from;
  try{
   const warm=this.preparedFor(track),local=warm?.blob?{blob:warm.blob,quality:warm.quality,track:warm.metadata,warm:true}:await getAudio(track.id);if(!valid())return;
   let src,quality;
   if(local){item.blob=local.blob;item.url=URL.createObjectURL(local.blob);src=item.url;quality=local.warm?local.quality:(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('No local audio');const sources=track.sources||{},q=sources['128']?'128':sources.original?'original':Object.keys(sources)[0];if(!q)throw Error('No source');src=await audioURL(sources[q]);if(!valid())return;quality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(!valid())return;
   if(this.fadePrime)this.fadePrime.cleanup();
   const audio=this.standbyAudio();if(audio===this.audio)throw Error('No spare audio');item.audio=audio;item.quality=quality;item.metadata=local?.track||track;audio.preload='auto';audio.crossOrigin='anonymous';audio.volume=this.volume;
   const graph=this.graph(audio);if(!graph)throw Error('Mixer unavailable');graph.fade.gain.value=0;item.ready=true;
   const wake=()=>{if(valid())this.tickEffects()},failed=()=>{if(valid()){this.fadeFailed=key;this.fadePending=null;this.clearFadeAudio(item)}};
   item.listeners=[['loadedmetadata',wake],['loadeddata',wake],['canplay',wake],['canplaythrough',wake],['error',failed]];for(const [event,fn] of item.listeners)audio.addEventListener(event,fn);
   audio.src=src;audio.load();this.tickEffects();
  }catch{if(valid()){this.fadeFailed=key;this.fadePending=null;this.clearFadeAudio(item)}}
 }
 tickEffects(){
  if(this.audio instanceof ClockAudio&&(!this.gapless||this.crossfade||this.shareBarrier||this.noiseKActive()||this.singleMedia&&document.hidden))this.leaveClockAudio();
  this.tickNextPreload();
  if(this.normalization)this.normalizeAudio();
  if(this.noiseKActive()||this.shareBarrier||!this.crossfade||this.loading||!this.wantPlay||this.repeat===2){if(this.fadePending)this.cancelCrossfade();return}
  // A temporary pause, seek or suspended context must not throw away a prepared song.
  if(this.audio.paused||this.audio.seeking||this.context?.state!=='running')return;
  if(this.fadeTail||this.bufferTail||Date.now()<this.seekHoldUntil||Date.now()<this.nativeSeekUntil)return;
  const duration=this.duration,remaining=duration-this.audio.currentTime,seconds=Math.min(this.crossfade,duration/2);
  if(!Number.isFinite(remaining)||seconds<=0||remaining>seconds+30||remaining<=0){if(this.fadePending)this.cancelCrossfade();return}
  const index=this.nextIndex(true),track=this.queue[index],key=this.generation+'|'+track?.queueId;
  if(!track||index===this.index||!this.isPlayable(track)){if(this.fadePending)this.cancelCrossfade();return}
  if(this.fadePending&&this.fadePending.key!==key)this.cancelCrossfade();
  if(!this.fadePending){if(this.gapless){const warm=this.preparedFor(track);if(warm&&!warm.blob&&!warm.failed)return}if(this.fadeFailed!==key&&!this.fadePrime)void (this.singleMedia?this.prepareSingleCrossfade(track,key):this.prepareCrossfade(track,key));return}
  const item=this.fadePending;if(item.ready&&!item.starting&&remaining<=seconds&&remaining>.12){if(this.singleMedia)void this.startSingleCrossfade(item);else if(item.audio?.readyState>=2)void this.startCrossfade(item)}
 }
 async startCrossfade(item){
  item.starting=true;const old=this.audio,gen=this.generation;
  const valid=()=>this.fadePending===item&&this.audio===old&&this.generation===gen&&this.wantPlay&&this.repeat!==2&&this.isPlayable(item.track)&&this.queue[this.nextIndex(true)]?.queueId===item.track.queueId&&(!(this.offline||!navigator.onLine)||!!item.url);
  try{
   if(!valid())throw Error('Transition changed');
   await item.audio.play();item.audio.noiseUnlocked=true;
   if(!valid()||old.ended)throw Error('Transition changed');
   const index=this.queue.findIndex(t=>t.queueId===item.track.queueId),next=this.queue[index];if(index<0)throw Error('Missing track');
   const at=this.context.currentTime,seconds=Math.max(.06,Math.min(this.crossfade,this.duration-old.currentTime,Number(item.audio.duration||Infinity)/2)),og=this.graphs.get(old),ng=this.graphs.get(item.audio);
   if(!og||!ng)throw Error('Mixer unavailable');
   this.emit('beforeaudiochange');for(const [event,fn] of item.listeners||[])item.audio.removeEventListener(event,fn);this.fadePending=null;this.fadeStandby=null;const tail={audio:old,url:this.url,timer:null};this.fadeTail=tail;
   this.cancelNextPreload();this.resetNoiseK();this.coverDirection='forward';this.rememberShuffle(next.queueId);this.audio=item.audio;this.url=item.url;this.sourceBlob=item.blob||null;this.track=next;this.index=index;this.currentEntryId=next.queueId;this.pendingPosition=null;this.sourceQuality=item.quality;this.loading=false;this.generation++;this.setActiveMedia(this.audio,true);this.fadeFailed='';if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
   this.bindAudio(this.audio);this.emit('audiochange');this.media(item.metadata);this.syncMediaState();
   og.fade.gain.cancelScheduledValues(at);ng.fade.gain.cancelScheduledValues(at);
   if(old.paused||this.context.state!=='running'){
    // Some mobile browsers only permit one playing media element. Do not
    // introduce silence by fading in when the old audio was stopped by Safari.
    ng.fade.gain.setValueAtTime(1,at);this.fadeTail=null;this.clearFadeAudio(tail);
   }else{
    og.fade.gain.setValueAtTime(1,at);ng.fade.gain.setValueAtTime(0,at);og.fade.gain.linearRampToValueAtTime(0,at+seconds);ng.fade.gain.linearRampToValueAtTime(1,at+seconds);
    tail.timer=setTimeout(()=>{if(this.fadeTail===tail){this.fadeTail=null;this.clearFadeAudio(tail)}},seconds*1000+100);
   }
   this.emit('track',next);this.emit('update');
  }catch{if(this.fadePending===item){this.fadeFailed=item.key;this.fadePending=null;this.clearFadeAudio(item);if(this.audio===old&&this.generation===gen&&this.wantPlay&&old.paused&&!old.ended)void this.playSource(gen)}}
 }

 // On iOS only one HTMLMediaElement ever plays or loads media. The outgoing
 // tail is a short AudioBufferSourceNode, not a second Now Playing candidate.
 stopBufferTail(){
  const tail=this.bufferTail;if(!tail)return;this.bufferTail=null;
  clearTimeout(tail.timer);try{tail.node.onended=null;tail.node.stop();tail.node.disconnect();tail.gain.disconnect()}catch{}
  const g=this.graphs.get(this.audio);if(g&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(1,at)}
 }
 async prepareSingleCrossfade(track,key){
  const item={key,track,generation:this.generation,from:this.audio,ready:false,starting:false,url:null,blob:null,abort:new AbortController()};this.fadePending=item;
  const valid=()=>this.fadePending===item&&this.generation===item.generation&&this.audio===item.from;
  try{
   const current=this.track,ctx=this.context,source=this.audio.getAttribute('src');
   if(!ctx||!source||!current||this.duration>480)throw Error('Tail unavailable');
   const warm=this.preparedFor(track),local=warm?.blob?{blob:warm.blob,quality:warm.quality,track:warm.metadata,warm:true}:await getAudio(track.id);if(!valid())return;
   if(local){item.blob=local.blob;item.url=URL.createObjectURL(local.blob);item.src=item.url;item.quality=local.warm?local.quality:(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado';item.metadata=local.track||track}
   else{if(this.offline||!navigator.onLine)throw Error('No local audio');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('No source');item.src=await audioURL(variants[q]);if(!valid())return;item.quality=(q==='original'?'Original':q+' kbps')+' · Streaming';item.metadata=track}
   let blob=this.sourceBlob;
   if(!blob){
    if(this.offline||!navigator.onLine)throw Error('Offline source unavailable');
    const timeout=setTimeout(()=>item.abort.abort(),12000);
    try{const response=await fetch(source,{signal:item.abort.signal});if(!response.ok||Number(response.headers.get('content-length'))>16*1024*1024)throw Error('Tail unavailable');
     if(!response.body?.getReader)throw Error('Bounded reader unavailable');const reader=response.body.getReader(),chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16*1024*1024){await reader.cancel();throw Error('Tail too large')}chunks.push(value)}}finally{reader.releaseLock()}blob=new Blob(chunks);
    }finally{clearTimeout(timeout)}
   }
   if(!valid())return;
   item.tail=await decodeTail(ctx,blob,this.crossfade);if(!valid())return;if(!item.tail)throw Error('Tail unavailable');item.ready=true;this.tickEffects();
  }catch{if(valid()){this.fadeFailed=key;this.fadePending=null;this.clearFadeAudio(item)}}
 }
 async startSingleCrossfade(item){
  if(this.fadePending!==item||this.audio!==item.from||!this.wantPlay||this.repeat===2||this.audio.seeking||Date.now()<this.seekHoldUntil)return;
  if(this.queue[this.nextIndex(true)]?.queueId!==item.track.queueId||!this.isPlayable(item.track)||((this.offline||!navigator.onLine)&&!item.blob)){this.cancelCrossfade();return}
  const audio=this.audio,ctx=this.context,g=this.graphs.get(audio);if(!g||ctx?.state!=='running'||!item.tail)return;
  item.starting=true;let node,gain;
  try{
   const offset=Math.max(0,audio.currentTime-item.tail.start),length=Math.min(this.crossfade,item.tail.buffer.duration-offset,this.duration-audio.currentTime);
   if(length<.12){this.cancelCrossfade();return}
   const at=ctx.currentTime;node=ctx.createBufferSource();gain=ctx.createGain();node.buffer=item.tail.buffer;node.connect(gain);gain.connect(this.eqBus.input);gain.gain.setValueAtTime(g.level.gain.value*this.volume,at);gain.gain.linearRampToValueAtTime(0,at+length);node.start(at,offset,length);
   const tail={node,gain,timer:null};this.bufferTail=tail;node.onended=()=>{if(this.bufferTail===tail)this.stopBufferTail()};tail.timer=setTimeout(()=>{if(this.bufferTail===tail)this.stopBufferTail()},length*1000+150);
   const oldURL=this.url,next=this.queue.find(t=>t.queueId===item.track.queueId);if(!next)throw Error('Missing track');this.fadePending=null;item.abort.abort();
   this.emit('beforeaudiochange');this.coverDirection='forward';this.rememberShuffle(next.queueId);this.generation++;const gen=this.generation;
   this.cancelNextPreload();this.resetNoiseK();this.track=next;this.index=this.queue.findIndex(t=>t.queueId===next.queueId);this.currentEntryId=next.queueId;this.pendingPosition=0;this.loading=true;this.mediaPositionKey='';this.url=item.url;this.sourceBlob=item.blob;this.sourceQuality=item.quality;this.fadeFailed='';if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
   g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(0,at);g.level.gain.cancelScheduledValues(at);g.level.gain.setValueAtTime(1,at);g.energy=0;
   audio.preload='auto';audio.src=item.src;this.setActiveMedia(audio);if(oldURL)URL.revokeObjectURL(oldURL);this.media(item.metadata);this.bindMediaActions(true);this.loading=false;
   const playback=this.playSource(gen);this.emit('track',next);this.emit('update');
   await playback;if(gen!==this.generation||this.bufferTail!==tail)return;
   if(!this.wantPlay||audio.paused){this.stopBufferTail();return}
   const now=ctx.currentTime;g.fade.gain.cancelScheduledValues(now);g.fade.gain.setValueAtTime(0,now);g.fade.gain.linearRampToValueAtTime(1,Math.max(now+.04,at+length));this.syncMediaState();
  }catch{if(this.fadePending===item){this.fadePending=null;this.fadeFailed=item.key;this.clearFadeAudio(item)}if(this.bufferTail)this.stopBufferTail();else try{node?.stop();node?.disconnect();gain?.disconnect()}catch{}}
 }
 get position(){return this.pendingPosition!==null?this.pendingPosition:(Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0)}
 get duration(){if(!this.track)return 0;return this.audio.getAttribute('src')&&this.audio.readyState>=1&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:(Number(this.track.duration)||0)}
 emit(name,detail){if(name==='update')this.neural.sync();this.dispatchEvent(new CustomEvent(name,{detail}))}
 release(){this.clockFetch?.abort();this.clockFetch=null;this.activeMedia=null;this.cancelNextPreload();if(!this.shareBarrier)this.audio.preload='none';this.neural.stop();this.fadePrime?.cleanup();this.cancelCrossfade();this.sourceBlob=null;this.nativeSeekUntil=0;this.seekHoldUntil=0;this.fadeFailed='';const g=this.graphs.get(this.audio);if(g?.level&&this.context){g.energy=0;g.level.gain.cancelScheduledValues(this.context.currentTime);g.level.gain.setValueAtTime(1,this.context.currentTime)}this.audio.pause();this.audio.removeAttribute('src');this.audio.load();if(this.audio instanceof ClockAudio){this.closeClockGraph(this.audio);this.audio.close();this.audio=this.nativeAudio;this.emit('audiochange')}if(this.url){URL.revokeObjectURL(this.url);this.url=null}}
 stop(){this.resetNoiseK();++this.generation;this.loading=false;this.wantPlay=false;this.coverDirection=null;this.track=null;this.queue=[];this.index=-1;this.currentEntryId=null;this.pendingPosition=null;this.shufflePlan=null;this.shuffleHistory=[];this.sourceQuality='';this.release();this.media(null);this.syncMediaState();this.emit('stopped');this.emit('update')}
 suspend(){const pos=this.position;++this.generation;this.loading=false;this.wantPlay=false;this.pendingPosition=pos;this.sourceQuality='En pausa';this.release();this.syncMediaState();this.emit('update')}
 restore(track,queue,position=0,localQuality=null,shufflePlan=null,currentEntryId=null,shuffleHistory=[]){
  if(!track)return;
  this.resetNoiseK();++this.generation;this.loading=false;this.wantPlay=false;this.coverDirection=null;this.track=track;this.queue=queue.map(t=>this.entry(t,t.queueId));this.index=this.queue.findIndex(t=>t.queueId===currentEntryId&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id);if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];this.pendingPosition=Math.max(0,Math.min(Number(position)||0,Number(track.duration)||Infinity));const entryIds=new Set(this.queue.map(t=>t.queueId)),legacyIds=new Map(this.queue.map(t=>[t.id,t.queueId]));this.shufflePlan=Array.isArray(shufflePlan)?shufflePlan.map(id=>entryIds.has(id)?id:legacyIds.get(id)).filter(Boolean):null;this.shuffleHistory=Array.isArray(shuffleHistory)?shuffleHistory.filter(id=>entryIds.has(id)):[];const quality=localQuality|| (track.sources?.['128']?'128':track.sources?.original?'original':Object.keys(track.sources||{})[0]);this.sourceQuality=quality?(quality==='original'?'Original':quality+' kbps')+' · '+(localQuality?'Descargado':'Streaming'):'En pausa';this.release();this.media(track);this.syncMediaState();this.emit('update');
 }
 applyPosition(){
  if(this.pendingPosition===null||!this.mediaMatches()||!Number.isFinite(this.audio.duration)||this.audio.readyState<1)return;
  const t=Math.max(0,Math.min(this.pendingPosition,this.audio.duration));
  try{if(Math.abs(this.audio.currentTime-t)>.001)this.audio.currentTime=t;this.pendingPosition=null}catch{}
 }
 async load(track,queue=null,autoplay=true,position=0,record=true,backward=false,coverDirection=backward?'back':'forward',natural=false){
  if(!track||this.shareGate?.('load',track))return;
  const prepared=!queue&&this.gapless&&!this.shareBarrier?this.takePrepared(track):null;const oldAudio=this.audio instanceof ClockAudio?this.nativeAudio:this.audio;
  if(record||this.track?.id!==track.id)this.resetNoiseK();
  this.coverDirection=record?coverDirection:null;
  this.unlockProcessing();const gen=++this.generation;this.loading=true;this.wantPlay=autoplay;this.pendingPosition=Math.max(0,Number(position)||0);this.track=track;
  if(queue){this.queue=queue.map(t=>this.entry(t));this.shufflePlan=null;this.shuffleHistory=[];this.index=this.queue.findIndex(t=>t.id===track.id)}else{this.index=this.queue.findIndex(t=>t.queueId===(track.queueId||this.currentEntryId)&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id)}if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}if(!queue&&!backward)this.rememberShuffle(this.queue[this.index].queueId);this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
  this.sourceQuality='Preparando audio…';
  try{
   const localRead=prepared?null:getAudio(track.id);
   this.release();if(autoplay)this.primeCrossfade();if(!prepared){this.media(track);this.syncMediaState();if(record)this.emit('track',track);this.emit('update')}
   const local=prepared?{blob:prepared.blob,quality:prepared.quality,track:prepared.metadata,warm:true}:await localRead;if(gen!==this.generation){this.disposePrepared(prepared);return}let src;
   if(local){this.url=prepared?.url||URL.createObjectURL(local.blob);src=this.url;this.sourceQuality=local.warm?local.quality:(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Audio no disponible');src=await audioURL(variants[q]);if(gen!==this.generation)return;this.sourceQuality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(gen!==this.generation){this.disposePrepared(prepared);return}this.fadePrime?.cleanup();this.sourceBlob=local?.blob||null;
   if(autoplay&&this.clockEligible()){
    let blob=this.sourceBlob,pcm=prepared?.pcm;
    if(!blob){const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);this.clockFetch=abort;try{blob=await boundedAudioFile(src,abort.signal)}catch{}finally{clearTimeout(timer);if(this.clockFetch===abort)this.clockFetch=null}}
    if(gen!==this.generation){this.disposePrepared(prepared);return}
    if(blob&&!pcm)pcm=await this.decodeClock(blob,track);
    if(gen!==this.generation){this.disposePrepared(prepared);return}
    if(blob&&!this.sourceBlob){this.sourceBlob=blob;this.url=URL.createObjectURL(blob);src=this.url}
    if(pcm&&this.clockEligible()&&this.wantPlay&&this.useClock(pcm,src,this.pendingPosition||0)){this.disposePrepared(prepared,true);this.pendingPosition=null;this.loading=false;
     const playback=this.playSource(gen);if(prepared){this.media(local?.track||track);if(record)this.emit('track',track);this.emit('update')}else if(local?.track)this.media(local.track);await playback;return}
   }
   if(prepared&&natural&&autoplay&&position===0&&prepared.audio?.readyState>=3&&!this.crossfade&&(!this.singleMedia||!document.hidden)){
    this.pendingPosition=null;this.loading=false;
    const promotion=this.playPreparedStandby(prepared,oldAudio,gen);
    this.media(local.track||track);if(record)this.emit('track',track);this.emit('update');
    const promoted=await promotion;if(gen!==this.generation)return;
    if(promoted){this.emit('update');return}
    // Keep the same track and blob on fallback, never advance the queue again.
    this.pendingPosition=0;this.loading=true;record=false;
   }
   this.disposePrepared(prepared,true);this.audio.crossOrigin='anonymous';if(prepared)this.audio.preload='auto';this.audio.src=src;this.setActiveMedia();
   this.applyPosition();this.loading=false;
   const playback=this.wantPlay?this.playSource(gen):null;
   if(prepared){this.media(local?.track||track);if(record)this.emit('track',track);this.emit('update')}else if(local?.track)this.media(local.track);
   if(playback)await playback;else this.syncMediaState();
   if(gen===this.generation)this.emit('update');
  }catch(e){if(gen===this.generation){this.loading=false;this.wantPlay=false;this.sourceQuality='En pausa';this.emit('update');this.emit('problem',e.message)}}
 }
 async playSource(gen=this.generation){
  if(this.shareGate?.('playSource'))return;
  const audio=this.audio;this.audioSession();
  try{if(this.eq.enabled||this.normalization||this.crossfade||this.noiseKActive()){this.unlockProcessing();this.graph(audio)}await audio.play();if(gen!==this.generation||audio!==this.audio)return;if(!this.wantPlay)audio.pause();this.armMedia(audio);this.syncMediaState();this.tickEffects()}
  catch(e){if(gen===this.generation&&audio===this.audio&&this.wantPlay){if(audio instanceof ClockAudio){this.leaveClockAudio();return}this.wantPlay=false;this.emit('problem',e.name==='NotAllowedError'?'Pulsa reproducir para iniciar el audio.':e.message);this.emit('update')}}
 }
 async resume(){
  if(this.shareGate?.('play')||!this.track)return;
  this.wantPlay=true;this.fadeFailed='';this.unlockProcessing();this.primeCrossfade();
  if(this.loading)return;
  if(!this.audio.getAttribute('src')||this.audio.error)return this.load(this.track,null,true,this.position,false);
  this.applyPosition();return this.playSource();
 }
 pause(){if(this.shareGate?.('pause'))return;this.cancelCrossfade();this.wantPlay=false;this.audio.pause();this.syncMediaState();this.emit('update')}
 toggle(){if(this.shareGate?.('toggle'))return;if(this.loading?this.wantPlay:!this.audio.paused)this.pause();else this.resume()}
 seek(t,{native=false,fast=false}={}){
  if(!this.track||!Number.isFinite(t)||this.shareGate?.('seek',t))return;
  this.neural.invalidate();this.cancelCrossfade();this.fadeFailed='';this.seekHoldUntil=Date.now()+1500;
  const max=this.duration||Infinity;this.pendingPosition=Math.max(0,Math.min(t,max));this.applyPosition();if(!fast)this.syncMediaPosition(true);this.emit('update')
 }
 setShuffle(value){this.cancelNextPreload();this.cancelCrossfade();this.shuffle=!!value;this.shufflePlan=null;this.shuffleHistory=[];this.emit('update')}
 rememberShuffle(next){if(this.shuffle&&this.currentEntryId&&next!==this.currentEntryId){this.shuffleHistory=[...this.shuffleHistory,this.currentEntryId]}}
 entry(t,key=null){return {...t,queueId:typeof key==='string'&&key?key:crypto.randomUUID()}}
 reindex(){this.index=this.queue.findIndex(t=>t.queueId===this.currentEntryId);if(this.index<0&&this.track){this.index=this.queue.findIndex(t=>t.id===this.track.id);this.currentEntryId=this.queue[this.index]?.queueId||null}}
 shuffledIds(){const ids=this.queue.filter(t=>t.queueId!==this.currentEntryId).map(t=>t.queueId);for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}return ids}
 plan(){
  if(!this.shuffle)return [];
  if(!Array.isArray(this.shufflePlan))this.shufflePlan=this.shuffledIds();
  const previous=this.planCache;
  if(previous?.queue===this.queue&&previous.length===this.queue.length&&previous.plan===this.shufflePlan&&previous.current===this.currentEntryId)return this.shufflePlan;
  const ids=new Set(this.queue.map(t=>t.queueId));
  this.shufflePlan=[...new Set(this.shufflePlan)].filter(id=>id!==this.currentEntryId&&ids.has(id));
  this.planCache={queue:this.queue,length:this.queue.length,plan:this.shufflePlan,current:this.currentEntryId};
  return this.shufflePlan;
 }
 upcomingTracks(){
  if(!this.track)return [];
  if(this.shuffle){const byId=new Map(this.queue.map(t=>[t.queueId,t]));return this.plan().map(id=>byId.get(id)).filter(Boolean)}
  return this.queue.slice(Math.max(0,this.index+1));
 }
 moveUpcoming(from,to){
  this.cancelNextPreload();this.cancelCrossfade();const upcoming=this.upcomingTracks(),a=upcoming.findIndex(t=>t.queueId===from),b=upcoming.findIndex(t=>t.queueId===to);
  if(a<0||b<0||a===b)return false;
  const [moved]=upcoming.splice(a,1);upcoming.splice(b,0,moved);
  if(this.shuffle)this.shufflePlan=upcoming.map(t=>t.queueId);
  else{this.queue=[...this.queue.slice(0,this.index+1),...upcoming]}
  this.emit('update');return true;
 }
 isPlayable(t){return !!t&&(!this.canPlayTrack||this.canPlayTrack(t))}
 nextIndex(ended=false,advance=false){
  if(!this.queue.length)return -1;
  if(ended&&this.repeatMode()===2&&this.index>=0&&this.isPlayable(this.queue[this.index]))return this.index;
  if(this.shuffle&&this.queue.length>1){
   const indices=new Map(this.queue.map((t,i)=>[t.queueId,i]));
   const find=plan=>{for(const id of plan){const i=indices.get(id);if(this.isPlayable(this.queue[i]))return i}return -1};
   let i=find(this.plan());
   if(i<0&&(!ended||this.repeat===1)){
    if(advance||this.repeat===1){this.shufflePlan=this.shuffledIds();i=find(this.shufflePlan)}
   }
   if(i<0&&this.repeat===1&&this.isPlayable(this.queue[this.index]))return this.index;
   return i;
  }
  const n=this.queue.length;
  for(let step=1;step<=n;step++){const i=this.index+step;if(i>=n&&ended&&!this.repeat)break;const j=(i+n)%n;if(this.isPlayable(this.queue[j]))return j}
  return -1;
 }
 // Queue metadata only: never resolves a URL or creates another audio element.
 upcoming(){if(!this.track)return null;const i=this.nextIndex(true);return i>=0?this.queue[i]||null:null}
 next(ended=false){
  if(this.shareGate?.(ended?'ended':'next'))return;
  const i=this.nextIndex(ended,true);
  if(i<0){this.wantPlay=false;this.syncMediaState();this.emit('update');return}
  if(ended&&this.repeatMode()===2&&i===this.index){this.seek(0);return this.resume()}
  return this.load(this.queue[i],null,true,0,true,false,'forward',ended);
 }
 prev(forcePrevious=false){
  if(this.shareGate?.('prev'))return;
  if(this.shuffle){
   const byId=new Map(this.queue.map(t=>[t.queueId,t])),history=[...this.shuffleHistory];let previous;
   while(history.length&&!previous){const id=history.pop();if(id!==this.currentEntryId&&this.isPlayable(byId.get(id)))previous=byId.get(id)}
   this.shuffleHistory=history;
   if(previous){const current=this.currentEntryId;this.shufflePlan=[current,...this.plan().filter(id=>id!==current&&id!==previous.queueId)].filter(Boolean);return this.load(previous,null,true,0,true,true)}
   this.seek(0);return;
  }
  if(!forcePrevious&&this.position>3&&this.isPlayable(this.track)){this.seek(0);return}for(let step=1;step<=this.queue.length;step++){const i=(this.index-step+this.queue.length*2)%this.queue.length;if(this.isPlayable(this.queue[i]))return this.load(this.queue[i],null,true,0,true,false,'back')}
 }
 enqueue(t){if(!t)return;if(this.gapless){this.cancelNextPreload();this.cancelCrossfade()}const entry=this.entry(t);if(!this.track){this.restore(t,[entry],0,null,null,entry.queueId);return}this.reindex();const plan=this.shuffle?[...this.plan()]:null;this.queue.splice(this.index+1,0,entry);if(plan)this.shufflePlan=[entry.queueId,...plan];this.emit('update')}
 media(t){if(!navigator.mediaSession)return;try{if(!t)navigator.mediaSession.metadata=null;else if(window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album,artwork:t.cover&&(!(this.offline||!navigator.onLine)||/^(data:image\/|blob:)/i.test(t.cover))?[{src:new URL(t.cover,document.baseURI).href}]:[]})}catch{}if(t)this.bindMediaActions();this.syncMediaPosition(true)}
}
