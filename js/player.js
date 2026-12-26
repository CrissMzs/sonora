import {singleMediaPlatform,decodeTail,iosFadeLead,iosFadeEstimate,iosFadeWindow,iosTailAlignment,iosIncomingAlignment,iosIncomingSeekTarget,iosIncomingAligned,iosIncomingStartupSample,iosMixStartPlan,decodeMixAudio,sliceMixAudio,iosStablePCM,iosPrecisePCM} from './audio-preferences.js';
import {normalizeMix,scheduleMixCurve,mixWindow,mixRemaining,mixSourceElapsed,scheduleMixRate,MIX_RATE_RETURN,finishMixGain,MIX_EDGE_RAMP} from './playlist-mix.js';
import {getAudio as storedAudio} from './database.js';
import {guestStorage} from './guest-storage.js';
const getAudio=track=>track.localFolder?Promise.resolve(guestStorage.audio(track.id)):storedAudio(track.id);
import {audioURL,playbackAudioURL} from './cloud.js';
import {abortable,playbackNetworkError,playbackErrorMessage,expiredPlaybackURL,waitForMediaAdvance} from './playback-source.js';
import {defaultEQ,normalizeEQ,createEQBus,applyEQ} from './equalizer.js';
import {normalizeNeuralSettings} from './noise-k-model.js';
import {createNeuralPlayback} from './noise-k-playback.js';
import {createMediaArtwork} from './media-artwork.js';
import {iosMixAnchor,fullIOSMixReference,stopIOSMixNodes,IOS_MIX_PCM_BUDGET} from './ios-mix-lane.js';

export class Player extends EventTarget{
 constructor(){
  super();this.audio=new Audio();this.audio.preload='metadata';this.track=null;this.coverDirection=null;this.queue=[];this.index=-1;this.currentEntryId=null;this.shuffle=false;this.repeat=0;this.offline=false;this.quality='128';this.generation=0;this.url=null;this.pendingPosition=null;this.loading=false;this.wantPlay=false;this.shufflePlan=null;this.shuffleHistory=[];this.volume=1;this.context=null;this.graphs=new WeakMap();this.eq=defaultEQ();this.noiseK=normalizeNeuralSettings();this.voiceMix=1;this.neural=createNeuralPlayback(this);this.eqBus=null;this.mediaPositionAt=0;this.mediaPositionKey='';this.normalization=false;this.crossfade=0;this.fadePending=null;this.fadeTail=null;this.fadeFailed='';this.fadeStandby=null;this.fadePrime=null;this.boundAudio=new WeakSet();this.mediaActionsSession=null;this.singleMedia=singleMediaPlatform(navigator);this.iosHandoffEstimate=null;this.sourceBlob=null;this.bufferTail=null;this.seekHoldUntil=0;this.nativeSeekUntil=0;this.nativeSeekTimer=0;this.mediaPositionValue=null;this.gapless=false;this.gaplessPending=null;this.gaplessFailed='';this.gaplessSpare=null;this.pauseFade=null;this.pauseGain=null;this.resumeAttempt=null;
  this.mediaArtwork=createMediaArtwork({read:()=>this.mediaArtworkSnapshot(),publish:metadata=>{
   const session=navigator.mediaSession;if(!session||!window.MediaMetadata)return false;
   try{session.metadata=metadata?new MediaMetadata(metadata):null;return true}catch{return false}
  }});
  this.audioSession();this.bindAudio(this.audio);this.bindMediaActions();
  document.addEventListener('visibilitychange',()=>{this.audioSession();this.bindMediaActions(true);this.syncMediaState();if(!document.hidden)this.refreshMediaArtwork({wake:true,republish:true});if(!this.audio.paused){this.resumeEQ();this.tickEffects()}});
  window.addEventListener('pageshow',()=>{this.audioSession();this.bindMediaActions(true);this.syncMediaState();if(this.track)this.refreshMediaArtwork({wake:true,republish:true})});
  window.addEventListener('online',()=>this.refreshMediaArtwork({wake:true,republish:true}));
  window.addEventListener('offline',()=>this.refreshMediaArtwork());
 }
 mixActive(){return this.mixEnabled?.()===true}
 // Android custom mixes use the same sample-clock scheduling as iOS;
 // ordinary crossfade and all other desktop platforms retain their paths.
 androidDecodedMix(mix,nav=navigator){return !!mix&&!this.singleMedia&&/Android/i.test(nav.userAgent||'')}
 transitionFor(track){const mix=this.mixActive()&&track?this.mixTransition?.(this.track,track):null;return mix?normalizeMix(mix):null}
 fadeEnabled(){return this.crossfade>0||this.mixActive()}
 // UI-only duration: never change the source clock or Media Session duration.
 mixPlaybackWindow(){if(!this.track||this.repeat===2||this.noiseKActive()||this.shareBarrier||!this.mixActive())return null;const next=this.upcoming();if(!next||next.queueId===this.currentEntryId)return null;const mix=this.transitionFor(next);return mix&&this.duration>0?mixWindow(mix,this.duration,Number(next.duration)||Infinity):null}
 get timelineDuration(){return this.mixPlaybackWindow()?.outStart??this.duration}
 seekTimeline(seconds){const end=this.mixPlaybackWindow()?.outStart;this.seek(seconds,{mixBoundary:Number.isFinite(end)&&seconds>=end-.001})}
 emitMixCover(item,start,duration){this.emit('mixcover',{from:this.track,to:item.track,start,duration,clock:this.context})}
 async preloadMixBlob(item,src){const response=await fetch(src,{signal:item.abort.signal});if(!response.ok)throw Error('Mix preload unavailable');const blob=await response.blob();if(!blob.size)throw Error('Empty mix source');return blob}
 async cacheMixIncoming(item,src,valid){if(!item.mix||item.blob)return src;try{const blob=await this.preloadMixBlob(item,src);if(!valid())return src;item.blob=blob;item.url=URL.createObjectURL(blob);return item.url}catch{return src}}
 // A seek or pause before the transition does not discard a prepared pair.
 preservePreparedMix(){const p=this.fadePending;return !!(p?.mix&&!p.starting&&!this.fadeTail&&(!this.bufferTail||this.bufferTail.pcmOwner&&this.bufferTail.steady)&&p.generation===this.generation&&p.from===this.audio&&this.mixActive()&&this.queue[this.nextIndex(true)]?.queueId===p.track.queueId)}
 mixBass(g){if(!g||!this.context||!this.eqBus)return null;if(g.mixBass)return g.mixBass;const node=this.context.createBiquadFilter();node.type='lowshelf';node.frequency.value=160;node.gain.value=0;g.fade.disconnect(this.eqBus.input);g.fade.connect(node);node.connect(this.eqBus.input);return g.mixBass=node}
 resetMixBass(g){if(!g?.mixBass)return;const node=g.mixBass;try{g.fade.disconnect(node);node.disconnect();g.fade.connect(this.eqBus.input)}catch{}g.mixBass=null}
 audioSession(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch{}}
 bindMediaActions(force=false){
  const session=navigator.mediaSession;if(!session||(!force&&this.mediaActionsSession===session))return;
  // iOS prioritizes skip-interval controls if those handlers are active.
  // Explicitly unregister them before advertising music-track controls.
  const actions={
   seekbackward:null,seekforward:null,
   play:()=>this.resume(),pause:()=>this.pause(),
   previoustrack:()=>this.prev(true),nexttrack:()=>this.next(),
   seekto:d=>this.nativeSeek(d)
  };
  let coreReady=true;
  for(const [name,fn] of Object.entries(actions))try{session.setActionHandler(name,fn)}catch(e){if(name==='play'||name==='pause'||name==='seekto')coreReady=false}
  this.mediaActionsSession=coreReady?session:null;
 }
 refreshNativeSeek(){this.bindMediaActions(true);this.syncMediaPosition(true)}
 nativeSeek(d){if(!this.track||!Number.isFinite(d?.seekTime))return;clearTimeout(this.nativeSeekTimer);this.nativeSeekUntil=Date.now()+(d.fastSeek?250:0);this.seek(d.seekTime,{native:true,fast:!!d.fastSeek});if(d.fastSeek){const generation=this.generation;this.nativeSeekTimer=setTimeout(()=>{if(generation!==this.generation)return;this.nativeSeekUntil=0;this.syncMediaPosition(true)},300)}}
 syncMediaState(){
  const session=navigator.mediaSession;if(!session)return;
  try{session.playbackState=!this.track?'none':this.wantPlay&&(this.bufferTail?.rateMix||this.loading||!this.audio.paused&&!this.audio.ended)?'playing':'paused'}catch{}
  this.syncMediaPosition(true);
 }
 syncMediaPosition(force=false){
  const session=navigator.mediaSession;if(typeof session?.setPositionState!=='function')return;
  try{
   const duration=this.duration,tail=this.bufferTail,elapsed=tail?.rateMix?this.context.currentTime-tail.startIn:0,rate=tail?.rateMix&&!tail.nativeCommitted?(elapsed<=tail.hold?tail.rate:tail.recovery?tail.rate+(1-tail.rate)*Math.min(1,Math.max(0,(elapsed-tail.hold)/tail.recovery)):1):this.audio.playbackRate;
   if(Date.now()<this.nativeSeekUntil||(!force&&this.audio.seeking&&!tail?.pcmOwner))return;
   if(!this.track){if(force)session.setPositionState();this.mediaPositionKey='';return}
   if(!Number.isFinite(duration)||duration<=0)return;
   const position=Math.max(0,Math.min(duration,Number(this.position)||0)),now=Date.now();
   const key=this.currentEntryId+'|'+duration+'|'+rate;
   if(!force&&key===this.mediaPositionKey&&now-this.mediaPositionAt<2000)return;
   session.setPositionState({duration,position,playbackRate:Number.isFinite(rate)&&rate>0?rate:1});this.mediaPositionAt=now;this.mediaPositionKey=key;this.mediaPositionValue=position;
  }catch{}
 }
 bindAudio(audio){
  if(this.boundAudio.has(audio))return;this.boundAudio.add(audio);
  audio.addEventListener('ended',()=>{if(audio===this.audio&&audio.ended&&this.wantPlay&&!this.loading&&!this.fadePending?.mixStarting&&!(this.singleMedia&&this.bufferTail?.rateMix&&!this.bufferTail.nativeCommitted))this.next(true)});
  audio.addEventListener('loadedmetadata',()=>{if(audio===this.audio){this.applyPosition();this.bindMediaActions(true);this.syncMediaState()}});
  audio.addEventListener('seeked',()=>{if(audio===this.audio){if((this.singleMedia||this.fadePending?.decodedAndroid)&&this.fadePending?.mix&&this.fadePending?.incoming){this.seekHoldUntil=0;clearTimeout(this.fadePending.armWake);this.fadePending.armWake=0;}if(Date.now()>=this.nativeSeekUntil)this.syncMediaPosition(true);this.tickEffects()}});
  audio.addEventListener('canplay',()=>{if(audio===this.audio){this.applyPosition();this.bindMediaActions(true);this.syncMediaPosition(true);this.tickEffects()}});
  for(const event of ['play','playing','pause','timeupdate','loadedmetadata','durationchange','waiting','canplay','seeking','seeked','ratechange','ended']){
   audio.addEventListener(event,()=>{if(audio!==this.audio||event==='timeupdate'&&this.bufferTail?.pcmOwner)return;if(['pause','seeking','waiting','ratechange','ended'].includes(event))this.neural.invalidate();if(event==='playing'){this.audioSession();this.bindMediaActions(true);this.resumeEQ();this.tickEffects()}if(['play','playing','pause','ended'].includes(event))this.syncMediaState();else if(event!=='seeking'&&event!=='waiting')this.syncMediaPosition(event!=='timeupdate');this.emit('update')});
  }
  audio.addEventListener('timeupdate',()=>{if(audio===this.audio&&!this.bufferTail?.pcmOwner&&(this.normalization||this.fadeEnabled()))this.tickEffects()});
  audio.addEventListener('timeupdate',()=>{if(audio===this.audio&&this.gapless)this.tickGapless()});
  audio.addEventListener('error',()=>{if(audio===this.audio&&audio.getAttribute('src')&&!this.bufferTail?.pcmOwner){this.syncMediaState();this.emit('problem','No se pudo reproducir este archivo. Comprueba la conexión o la descarga.')}});
 }
 configure({equalizer=this.eq,normalization=false,crossfade=0,noiseK,gapless=false}={}){this.setEqualizer(equalizer);this.setNoiseK({...noiseK,mode:'off'});this.setAudioEffects({normalization,crossfade});this.setGapless(gapless)}
 setNoiseK(value,unlock=false){const v=normalizeNeuralSettings(value),changed=JSON.stringify(v)!==JSON.stringify(this.noiseK);this.noiseK=v;if(changed){this.voiceMix=v.mode==='off'?1:0;this.neural.stop()}if(unlock&&this.noiseKActive()){if(this.bufferTail?.pcmOwner){const pos=this.position;void this.load(this.track,null,this.wantPlay,pos,false).then(()=>this.neural.sync());return}this.cancelCrossfade();this.unlockProcessing();this.neural.sync()}}
 setVoiceMix(value){const mix=Math.max(0,Math.min(1,Number(value)||0));if(this.voiceMix===mix)return;this.voiceMix=mix;this.neural.volumeChanged()}
 resetNoiseK(){if(this.noiseK.mode!=='off')this.setNoiseK({...this.noiseK,mode:'off'})}
 repeatMode(){return this.repeat}
 noiseKActive(){return this.noiseK.enabled&&this.noiseK.mode!=='off'&&(this.neuralAllowed?.()??true)}
 setAudioEffects({normalization=false,crossfade=0}={},unlock=false){const next=Math.max(0,Math.min(12,Number(crossfade)||0));if(next!==this.crossfade)this.cancelCrossfade();this.crossfade=next;this.normalization=normalization===true;const g=this.graphs.get(this.audio);if(!this.normalization){for(const lane of [g,this.bufferTail?.normalizer])if(lane?.level){lane.level.gain.cancelScheduledValues(this.context.currentTime);lane.level.gain.setTargetAtTime(1,this.context.currentTime,.04);lane.energy=0}}if(unlock&&(this.normalization||this.crossfade)){this.unlockProcessing();if(this.audio.paused)this.primeCrossfade();this.tickEffects()}}
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));if(this.fadePending?.armMaster)this.fadePending.armMaster.gain.value=this.volume;if(this.bufferTail?.rateMix){if(this.bufferTail.master)this.bufferTail.master.gain.value=this.volume;if(this.bufferTail.outgoingMaster)this.bufferTail.outgoingMaster.gain.value=this.volume}else if(this.bufferTail)this.stopBufferTail();for(const a of [this.audio,this.fadePending?.audio,this.fadeTail?.audio])if(a)try{a.volume=this.pauseFade?.native&&a===this.pauseFade.audio?this.volume*this.pauseFade.factor:this.volume}catch{}this.neural.volumeChanged()}
 setEqualizer(value,unlock=false){this.eq=normalizeEQ(value);if(this.eqBus&&this.context)applyEQ(this.eqBus,this.eq,this.context);if(unlock)this.unlockProcessing()}
 resumeEQ(){try{if(this.context&&this.context.state!=='running'&&this.context.state!=='closed')void this.context.resume().catch(()=>{})}catch{}}
 unlockProcessing(){
  this.audioSession();
  if(!this.eq.enabled&&!this.normalization&&!this.fadeEnabled()&&!this.noiseKActive()&&!this.graphs.has(this.audio))return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C({latencyHint:this.singleMedia?'interactive':'playback'});
   if((this.eq.enabled||this.normalization||this.fadeEnabled()||this.noiseKActive())&&this.audio.getAttribute('src'))this.graph(this.audio);
   this.resumeEQ();
  }catch{}
 }
 // Prime Web Audio only from a user gesture; do not attach the media source until
 // the lyrics card needs a live spectrum. If unavailable, keep native playback.
 prepareVisualAudio(allowEmpty=false){
  try{
   if((!this.track&&!allowEmpty)||document.documentElement.dataset.disableWaves==='true'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
   const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C({latencyHint:this.singleMedia?'interactive':'playback'});
   this.resumeEQ();
  }catch{}
 }
 visualAnalyser(owner=this){
  if(!this.playing||!this.audio.getAttribute('src')||this.context?.state!=='running')return null;
  if(!this.graphs.has(this.audio))this.graph(this.audio);
  if(!this.graphs.has(this.audio)||!this.eqBus)return null;
  // Dedicated analysis tap with short smoothing; the existing EQ analyser and
  // audible signal path are untouched. AnalyserNode needs no output connection.
  try{
   if(!this.lyricAnalyser){const node=this.context.createAnalyser();node.fftSize=2048;node.smoothingTimeConstant=.12;node.minDecibels=-95;node.maxDecibels=-15;this.eqBus.master.connect(node);this.lyricAnalyser=node}
   (this.visualConsumers??=new Set()).add(owner);return this.lyricAnalyser;
  }catch{return null}
 }
 releaseVisualAnalyser(node,owner=this){
  if(!node||node!==this.lyricAnalyser)return;
  this.visualConsumers?.delete(owner);if(this.visualConsumers?.size)return;
  try{this.eqBus?.master.disconnect(node)}catch{}
  this.lyricAnalyser=null;
 }
 graph(audio){
  if(!this.context||this.context.state==='closed')return null;
  if(this.graphs.has(audio))return this.graphs.get(audio);
  try{
   const ctx=this.context;if(!this.eqBus){this.eqBus=createEQBus(ctx,this.eq);if(!this.singleMedia){const transport=ctx.createGain();this.eqBus.analyser.disconnect(ctx.destination);this.eqBus.analyser.connect(transport);transport.connect(ctx.destination);this.pauseGain=transport;}}const source=ctx.createMediaElementSource(audio),meter=ctx.createAnalyser(),level=ctx.createGain(),fade=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();wet.gain.value=0;meter.fftSize=2048;source.connect(dry);dry.connect(meter);wet.connect(meter);meter.connect(level);level.connect(fade);fade.connect(this.eqBus.input);
   const g={source,meter,level,fade,dry,wet,samples:new Float32Array(meter.fftSize),energy:0};this.graphs.set(audio,g);return g;
  }catch{return null}
 }

 // Adaptive RMS leveling on the existing graph. Bounded gain and peak headroom
 // avoid clipping; no file decoding, network requests or storage changes.
 normalizeAudio(audio=this.audio){
  const owner=audio===this.audio&&this.bufferTail?.pcmOwner?this.bufferTail:null;
  const g=owner?owner.steady&&!owner.paused?owner.normalizer:null:this.graphs.get(audio),ctx=this.context;if(!g||ctx?.state!=='running'||!owner&&(audio.paused||audio.seeking||audio.readyState<2))return;
  try{g.meter.getFloatTimeDomainData(g.samples);let sum=0,peak=0;for(const x of g.samples){sum+=x*x;peak=Math.max(peak,Math.abs(x))}const rms=Math.sqrt(sum/g.samples.length);if(rms<.012)return;g.energy=g.energy?g.energy*.85+rms*.15:rms;const target=Math.max(.25,Math.min(1.41,.126/g.energy,.89/Math.max(peak,.001)));g.level.gain.setTargetAtTime(target,ctx.currentTime,.25)}catch{}
 }
 // Keep a second media element instead of creating a new autoplay-restricted
 // element for every song. Its graph is reusable for the life of the player.
 standbyAudio(){if(!this.fadeStandby){const a=new Audio();a.preload='auto';a.crossOrigin='anonymous';this.fadeStandby=a}return this.fadeStandby}
 primeCrossfade(){
  if(this.noiseKActive()||this.shareBarrier||this.singleMedia||!this.fadeEnabled()||document.hidden||navigator.userActivation?.isActive!==true||!this.audio.paused||this.fadePending||this.fadeTail||this.fadePrime)return;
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
 clearFadeAudio(item){if(!item)return;clearTimeout(item.armWake);item.armWake=0;item.armCancel?.();item.armCancel=null;item.armMaster=null;item.abort?.abort();const a=item.audio;if(item.timer)clearTimeout(item.timer);if(a){this.resetNativeMixRate(a);for(const [event,fn] of item.listeners||[])a.removeEventListener(event,fn);try{a.pause();a.removeAttribute('src');a.load()}catch{}const g=this.graphs.get(a);if(g&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(0,at);g.level.gain.cancelScheduledValues(at);g.level.gain.setValueAtTime(1,at);g.energy=0;this.resetMixBass(g)}if(a!==this.audio)this.fadeStandby=a}if(item.url)URL.revokeObjectURL(item.url);item.url=null;item.blob=null;item.tail=null;item.listeners=null}
 cancelCrossfade(){
  this.emit('mixcovercancel');const owner=this.bufferTail?.pcmOwner?this.bufferTail:null;if(!owner)this.stopBufferTail();this.resetNativeMixRate(this.audio);
  const pending=this.fadePending,tail=this.fadeTail;this.fadePending=null;this.fadeTail=null;
  this.clearFadeAudio(pending);this.clearFadeAudio(tail);
  const g=this.graphs.get(this.audio);if(g?.fade&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(owner?0:1,at);this.resetMixBass(g)}
 }
 async prepareCrossfade(track,key,mix=null){
  const item={key,track,mix,generation:this.generation,from:this.audio,audio:null,url:null,ready:false,starting:false,abort:new AbortController()};this.fadePending=item;
  const valid=()=>this.fadePending===item&&this.generation===item.generation&&this.audio===item.from;
  try{
   const local=await getAudio(track);if(!valid())return;
   let src,quality;
   if(local){item.blob=local.blob;item.url=URL.createObjectURL(local.blob);src=item.url;quality=local.localFolder?'Original · Dispositivo':(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('No local audio');const sources=track.sources||{},q=sources['128']?'128':sources.original?'original':Object.keys(sources)[0];if(!q)throw Error('No source');src=await audioURL(sources[q]);if(!valid())return;quality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   src=await this.cacheMixIncoming(item,src,valid);if(!valid())return;
   if(this.fadePrime)this.fadePrime.cleanup();
   const audio=this.standbyAudio();if(audio===this.audio)throw Error('No spare audio');item.audio=audio;item.quality=quality;item.metadata=local?.track||track;audio.preload='auto';audio.crossOrigin='anonymous';audio.volume=this.volume;
   const graph=this.graph(audio);if(!graph)throw Error('Mixer unavailable');graph.fade.gain.value=0;item.ready=true;
   const wake=()=>{if(valid()){if(item.mix?.inOffset>0&&audio.readyState>=1&&!item.positioned){item.positioned=true;const w=mixWindow(item.mix,this.duration,audio.duration);try{audio.currentTime=w.inStart}catch{item.positioned=false;return}}this.tickEffects()}},failed=()=>{if(valid()){this.fadeFailed=key;this.fadePending=null;this.clearFadeAudio(item)}};
   item.listeners=[['loadedmetadata',wake],['loadeddata',wake],['canplay',wake],['canplaythrough',wake],['seeked',wake],['error',failed]];for(const [event,fn] of item.listeners)audio.addEventListener(event,fn);
   audio.src=src;audio.load();this.tickEffects();
  }catch{if(valid()){this.fadeFailed=key;this.fadePending=null;this.clearFadeAudio(item)}}
 }
 tickEffects(){
  if(this.pauseFade)return;
  if(this.normalization)this.normalizeAudio();
  if(this.noiseKActive()||this.shareBarrier||!this.fadeEnabled()||this.loading||this.repeat===2){if(this.fadePending)this.cancelCrossfade();return}
  if(!this.wantPlay){if(this.fadePending&&!this.preservePreparedMix())this.cancelCrossfade();return}
  // A temporary pause, seek or suspended context must not throw away a prepared song.
  const owner=this.bufferTail?.pcmOwner&&!this.bufferTail.paused?this.bufferTail:null;
  if((!owner&&(this.audio.paused||this.audio.seeking))||this.context?.state!=='running')return;
  if(this.fadeTail||(this.bufferTail&&!owner)||this.nativeMixRate||Date.now()<this.seekHoldUntil||Date.now()<this.nativeSeekUntil)return;
  const position=owner?owner.position():this.audio.currentTime,duration=this.duration,remaining=duration-position;
  if(!Number.isFinite(remaining)||remaining<=0){if(this.fadePending)this.cancelCrossfade();return}
  const index=this.nextIndex(true),track=this.queue[index],mix=this.transitionFor(track),requested=mix?.duration??this.crossfade,w=mix?mixWindow(mix,duration,Number(track?.duration)||Infinity):null,seconds=w?.duration??Math.min(requested,duration/2),until=w?this.duration-position-w.outOffset:remaining,sourceSeconds=w?seconds*mix.outRate:seconds;
  // The dedicated PCM path is only for custom mixes. If custom mixing was
  // turned off, let the already-owned song finish instead of switching mid-song.
  if(owner&&!mix){if(this.fadePending)this.cancelCrossfade();return}
  if(!Number.isFinite(remaining)||seconds<=0||(!mix&&(until>sourceSeconds+30||remaining>Math.min(this.mixActive()?duration*.45:this.crossfade,duration)+30))||remaining<=0){if(this.fadePending)this.cancelCrossfade();return}
  const key=this.generation+'|'+track?.queueId+'|'+(mix?JSON.stringify(mix):'global');
  if(!track||index===this.index||!this.isPlayable(track)){if(this.fadePending)this.cancelCrossfade();return}
  if(this.fadePending&&this.fadePending.key!==key)this.cancelCrossfade();
  if(!this.fadePending){if(this.fadeFailed!==key&&!this.fadePrime&&!this.tailDecodeInFlight)void ((this.singleMedia||this.androidDecodedMix(mix))?this.prepareSingleCrossfade(track,key,mix):this.prepareCrossfade(track,key,mix));return}
  if(owner&&!owner.steady)return;
  const item=this.fadePending,preciseIOS=(this.singleMedia||item.decodedAndroid)&&item.mix&&item.incoming?.buffer,lead=this.singleMedia?Math.min(seconds*.35,iosFadeLead(this.iosHandoffEstimate,this.context.baseLatency)):0;
  const mark=preciseIOS?mixWindow(item.mix,(item.tail.duration??item.tail.start+item.tail.buffer.duration),item.incoming.duration).outStart:null;
  const toMark=preciseIOS?mark-position:Infinity;
  const due=preciseIOS?toMark<=.85:until<=sourceSeconds+lead&&until>.12;
  // A one-shot wake supplements Safari's irregular timeupdate cadence.
  if(preciseIOS&&item.ready&&!item.starting&&!due&&!item.armWake){item.armWake=setTimeout(()=>{item.armWake=0;if(this.fadePending===item)this.tickEffects()},Math.max(20,(toMark-.85)*1000))}
  if(item.ready&&!item.starting&&due){if(this.singleMedia||item.decodedAndroid)void this.startSingleCrossfade(item);else if(item.audio?.readyState>=2&&!item.audio.seeking&&(!(item.mix?.inOffset>0)||item.positioned))void this.startCrossfade(item)}
 }
 async waitMixClock(at,valid){while(valid()&&this.context?.state==='running'&&this.context.currentTime<at){await new Promise(resolve=>setTimeout(resolve,Math.min(60,Math.max(4,(at-this.context.currentTime)*1000))))}return valid()&&this.context?.state==='running'}
 resetNativeMixRate(audio){if(!audio)return;if(this.nativeMixRate?.audio===audio){clearInterval(this.nativeMixRate.timer);this.nativeMixRate=null}if(audio.noiseMixRate){try{audio.playbackRate=1;audio.preservesPitch=audio.noiseMixPitch??true}catch{}audio.noiseMixRate=false}}
 applyNativeMixRate(audio,rate){if(rate===1)return;try{if(!audio.noiseMixRate)audio.noiseMixPitch=audio.preservesPitch;audio.noiseMixRate=true;audio.preservesPitch=false;audio.playbackRate=rate}catch{}}
 recoverNativeMixRate(audio,rate,end){if(rate===1)return;const state={audio,timer:0};this.nativeMixRate=state;const step=()=>{if(this.nativeMixRate!==state||audio!==this.audio){clearInterval(state.timer);if(this.nativeMixRate===state)this.nativeMixRate=null;return}if(this.context?.state!=='running'||audio.paused)return;const t=Math.max(0,Math.min(1,(this.context.currentTime-end)/MIX_RATE_RETURN));if(t>=1){this.resetNativeMixRate(audio);return}this.applyNativeMixRate(audio,rate+(1-rate)*t)};state.timer=setInterval(step,35);step()}
 async startCrossfade(item){
  item.starting=true;const old=this.audio,gen=this.generation;
  const valid=()=>this.fadePending===item&&this.audio===old&&this.generation===gen&&this.wantPlay&&this.repeat!==2&&this.isPlayable(item.track)&&this.queue[this.nextIndex(true)]?.queueId===item.track.queueId&&(!(this.offline||!navigator.onLine)||!!item.url);
  try{
   if(!valid())throw Error('Transition changed');
   const w=item.mix?mixWindow(item.mix,this.duration,item.audio.duration):null,mixAt=this.context.currentTime,oldGraph=this.graphs.get(old);if(w&&oldGraph){item.mixStarting=true;this.emitMixCover(item,mixAt,w.duration);this.applyNativeMixRate(old,item.mix.outRate);const ob=this.mixBass(oldGraph);scheduleMixCurve(oldGraph.fade.gain,item.mix.outVolume,mixAt,w.duration);finishMixGain(oldGraph.fade.gain,item.mix.outVolume,mixAt,w.duration,0);if(ob)scheduleMixCurve(ob.gain,item.mix.outBass,mixAt,w.duration);if(w.inDelay&&!await this.waitMixClock(mixAt+w.inDelay,valid))throw Error('Transition changed')}
   if(w)this.applyNativeMixRate(item.audio,item.mix.inRate);await item.audio.play();item.audio.noiseUnlocked=true;
   if(!valid()||old.ended&&!w)throw Error('Transition changed');
   const index=this.queue.findIndex(t=>t.queueId===item.track.queueId),next=this.queue[index];if(index<0)throw Error('Missing track');
   const at=this.context.currentTime,seconds=w?Math.max(.06,mixAt+w.duration-at):Math.max(.06,Math.min(this.crossfade,this.duration-old.currentTime,Number(item.audio.duration||Infinity)/2)),og=this.graphs.get(old),ng=this.graphs.get(item.audio);
   if(!og||!ng)throw Error('Mixer unavailable');
   this.emit('beforeaudiochange');for(const [event,fn] of item.listeners||[])item.audio.removeEventListener(event,fn);this.fadePending=null;this.fadeStandby=null;const tail={audio:old,url:this.url,timer:null};this.fadeTail=tail;
   this.resetNoiseK();this.coverDirection='forward';this.rememberShuffle(next.queueId);this.audio=item.audio;this.url=item.url;this.sourceBlob=item.blob||null;this.track=next;this.index=index;this.currentEntryId=next.queueId;this.pendingPosition=null;this.sourceQuality=item.quality;this.loading=false;this.generation++;this.fadeFailed='';if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
   if(w)this.recoverNativeMixRate(this.audio,item.mix.inRate,mixAt+w.duration);this.bindAudio(this.audio);this.emit('audiochange');this.media(item.metadata);this.bindMediaActions(true);this.syncMediaState();
   if(!w)og.fade.gain.cancelScheduledValues(at);ng.fade.gain.cancelScheduledValues(at);
   if((old.paused&&!w)||this.context.state!=='running'){
    // Some mobile browsers only permit one playing media element. Do not
    // introduce silence by fading in when the old audio was stopped by Safari.
    ng.fade.gain.setValueAtTime(1,at);this.fadeTail=null;this.clearFadeAudio(tail);
   }else{
    if(w){const progress=Math.max(0,Math.min(.99999,(at-mixAt)/w.duration)),nb=this.mixBass(ng);scheduleMixCurve(ng.fade.gain,mixRemaining(item.mix.inVolume,progress),at,seconds);finishMixGain(ng.fade.gain,item.mix.inVolume,at,seconds,1);if(nb)scheduleMixCurve(nb.gain,mixRemaining(item.mix.inBass,progress),at,seconds)}else{og.fade.gain.setValueAtTime(1,at);ng.fade.gain.setValueAtTime(0,at);og.fade.gain.linearRampToValueAtTime(0,at+seconds);ng.fade.gain.linearRampToValueAtTime(1,at+seconds)}
    tail.timer=setTimeout(()=>{if(this.fadeTail===tail){this.fadeTail=null;this.clearFadeAudio(tail);this.resetMixBass(ng)}},seconds*1000+100);
   }
   this.emit('track',next);this.emit('update');
  }catch{if(this.fadePending===item){this.fadeFailed=item.key;this.fadePending=null;this.clearFadeAudio(item);if(item.mixStarting&&this.audio===old){this.resetNativeMixRate(old);this.cancelCrossfade();if(this.wantPlay&&old.ended){void this.next(true);return}}if(this.audio===old&&this.generation===gen&&this.wantPlay&&old.paused&&!old.ended)void this.playSource(gen)}}
 }

 // On iOS only one HTMLMediaElement ever plays or loads media. The outgoing
 // tail is a short AudioBufferSourceNode, not a second Now Playing candidate.
 stopBufferTail(){
  const tail=this.bufferTail;if(!tail)return;
  if(tail.pcmOwner){this.disposeIOSMixOwner(tail);return}
  // A scheduled swap may already be audible while JS is still waiting for
  // the cleanup callback. Never use the recovery seek after that boundary.
  if(tail.nativeScheduled&&this.context?.currentTime>=tail.nativeAudibleAt&&tail.gen===this.generation&&tail.trackId===this.track?.id){tail.nativeCommitted=true;tail.completed=true;this.pendingPosition=null}
  this.bufferTail=null;
  clearTimeout(tail.timer);clearInterval(tail.timer);if(tail.rateMix){if(!tail.completed&&!tail.nativeCommitted&&tail.gen===this.generation&&tail.trackId===this.track?.id){if(!tail.assigned){this.audio.pause();this.audio.src=tail.src;this.audio.preload='auto';tail.assigned=true;if(tail.oldURL)URL.revokeObjectURL(tail.oldURL);this.media(this.track)}this.pendingPosition=tail.position();this.applyPosition();if(this.wantPlay)queueMicrotask(()=>{if(this.generation===tail.gen&&!this.bufferTail&&this.wantPlay)void this.playSource(tail.gen)})}if(!tail.assigned&&tail.oldURL)URL.revokeObjectURL(tail.oldURL);for(const n of tail.nodes){try{n.stop?.()}catch{}try{n.disconnect()}catch{}}}tail.node.onended=null;try{tail.node.stop()}catch{}for(const node of [tail.node,tail.gain,tail.bass])try{node?.disconnect()}catch{}
  const g=this.graphs.get(this.audio);if(g&&this.context){const at=this.context.currentTime;g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(1,at);this.resetMixBass(g)}
 }
 async prepareSingleCrossfade(track,key,mix=null){
  const item={key,track,mix,generation:this.generation,from:this.audio,ready:false,starting:false,url:null,blob:null,abort:new AbortController(),decodedAndroid:this.androidDecodedMix(mix)};this.fadePending=item;
  const owner=this.singleMedia&&this.bufferTail?.pcmOwner&&!this.bufferTail.paused?this.bufferTail:null;
  item.fromPCM=owner;
  const valid=()=>this.fadePending===item&&this.generation===item.generation&&this.audio===item.from&&(!owner||this.bufferTail===owner);
  try{
   const current=this.track,ctx=this.context,source=this.audio.getAttribute('src');
   if(!ctx||!source||!current||(!mix&&this.duration>480))throw Error('Tail unavailable');
   const local=await getAudio(track);if(!valid())return;
   if(local){item.blob=local.blob;item.url=URL.createObjectURL(local.blob);item.src=item.url;item.quality=local.localFolder?'Original · Dispositivo':(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado';item.metadata=local.track||track}
   else{if(this.offline||!navigator.onLine)throw Error('No local audio');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('No source');item.src=await audioURL(variants[q]);if(!valid())return;item.quality=(q==='original'?'Original':q+' kbps')+' · Streaming';item.metadata=track}
   item.src=await this.cacheMixIncoming(item,item.src,valid);if(!valid())return;
   if(owner&&mix){
    // Reuse the exact same immutable PCM of the current song for its exit.
    // Only the following song is decoded; no audible native clock involved.
    this.tailDecodeInFlight=true;
    try{
     item.tail={buffer:owner.buffer,start:0,duration:owner.duration};
     const w=mixWindow(mix,owner.duration,Number(track.duration)||Infinity);
     item.incoming=await this.prepareRateMixBuffer(item,w,ctx);
    }finally{this.tailDecodeInFlight=false}
    if(!valid())return;item.ready=true;this.tickEffects();return;
   }
   let blob=this.sourceBlob;
   if(!blob&&mix){if(this.offline||!navigator.onLine)throw Error('Offline source unavailable');blob=await this.preloadMixBlob(item,source)}
   if(!blob){
    if(this.offline||!navigator.onLine)throw Error('Offline source unavailable');
    const timeout=setTimeout(()=>item.abort.abort(),12000);
    try{const response=await fetch(source,{signal:item.abort.signal});if(!response.ok||Number(response.headers.get('content-length'))>16*1024*1024)throw Error('Tail unavailable');
     if(!response.body?.getReader)throw Error('Bounded reader unavailable');const reader=response.body.getReader(),chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16*1024*1024){await reader.cancel();throw Error('Tail too large')}chunks.push(value)}}finally{reader.releaseLock()}blob=new Blob(chunks);
    }finally{clearTimeout(timeout)}
   }
   if(!valid())return;
   if(mix)this.sourceBlob=blob;
   this.tailDecodeInFlight=true;let tail;try{const w=mix?mixWindow(mix,this.duration,Number(track.duration)||Infinity):null;if(w){
     const decoded=await decodeMixAudio(ctx,blob,this.duration,item.abort.signal);if(!valid())return;
     const actual=mixWindow(mix,decoded.duration,Number(track.duration)||Infinity);
     tail=await sliceMixAudio(ctx,decoded,actual.outStart-3,actual.outStart+actual.duration*mix.outRate+36,item.abort.signal);
    }else tail=await decodeTail(ctx,blob,w?this.duration-w.outStart+1.5:this.crossfade+.75);
    if(w){if(!valid())return;item.tail=tail;try{item.incoming=await this.prepareRateMixBuffer(item,w,ctx)}catch(error){if(!valid())return;if(this.singleMedia||item.decodedAndroid||mix.inRate!==1||mix.outRate!==1)throw error;/* keep the existing native fallback if the decoded pair exceeds device limits */}}}finally{this.tailDecodeInFlight=false}if(!valid())return;item.tail=tail;if(!item.tail)throw Error('Tail unavailable');item.ready=true;this.tickEffects();
   }catch{if(valid()){
   this.fadePending=null;
   // If decoding is unavailable, retain the existing Android native pair
   // path rather than dropping the transition completely.
   if(item.decodedAndroid){this.clearFadeAudio(item);if(this.wantPlay&&this.mixActive()&&!this.noiseKActive()&&!this.shareBarrier&&this.repeat!==2)void this.prepareCrossfade(track,key,mix);else this.fadeFailed=key}
   else{this.fadeFailed=key;this.clearFadeAudio(item)}
  }}
 }
 async prepareRateMixBuffer(item,w,ctx){
  let blob=item.blob;
  if(!blob)blob=await this.preloadMixBlob(item,item.src);
  if(item.abort.signal.aborted)throw Error('Mix cancelled');
  if(!item.blob){item.blob=blob;item.url=URL.createObjectURL(blob);item.src=item.url}
  let maxBytes=IOS_MIX_PCM_BUDGET;
  if(this.singleMedia&&item.fromPCM&&!item.fromPCM.steady){
   const owner=item.fromPCM,retained=new Set([owner.buffer,...(owner.outgoing?.nodes||[]).map(n=>n.buffer)].filter(Boolean));
   const occupied=[...retained].reduce((sum,b)=>sum+(Number(b.length)||0)*(Number(b.numberOfChannels)||2)*4,0);
   const available=Math.min(IOS_MIX_PCM_BUDGET,2*IOS_MIX_PCM_BUDGET-occupied),minimum=Math.max(16*1024*1024,(Number(item.track.duration)||0)*8000*8);
   if(available>=minimum)maxBytes=available;
   else while(!owner.steady){if(item.abort.signal.aborted||this.bufferTail!==owner)throw Error('Mix cancelled');await new Promise(r=>setTimeout(r,50))}
  }
  const decoded=await decodeMixAudio(ctx,blob,Number(item.track.duration),item.abort.signal,this.singleMedia?{maxBytes}:undefined);
  if(this.singleMedia)return fullIOSMixReference(decoded);
  const actual=mixWindow(item.mix,item.tail?.duration??this.duration,decoded.duration);
  return sliceMixAudio(ctx,decoded,actual.inStart-.25,actual.inStart+actual.duration*item.mix.inRate+MIX_RATE_RETURN+10,item.abort.signal);
 }
 // Keep the decoded incoming source audible while the sole native element
 // starts muted. A media event alone is not evidence of correct rendered PCM.
 async alignIncomingIOS(item,tail,g,end,active){
  const ctx=this.context,audio=this.audio,gen=tail.gen,reference=item.incoming;
  const bufferEnd=reference.start+reference.buffer.duration;
  const deadline=Math.min(end+5.5,ctx.currentTime+Math.max(0,bufferEnd-tail.position()-.16));
  let previous=null,retries=0,nextRetry=Infinity,seekPlan=null,startup=this.iosIncomingStartup;
  const read=()=>{
   if(audio.paused||audio.seeking||audio.readyState<2||audio.playbackRate!==1)return null;
   const before=ctx.currentTime,media=audio.currentTime;
   g.meter.getFloatTimeDomainData(g.samples);const expected=tail.position();
   if(ctx.currentTime-before>.012)return null;
   return iosIncomingAlignment(reference,media,g.samples,ctx.sampleRate,expected,this.iosIncomingLag);
  };
  const seek=async()=>{
   const position=tail.position(),requested=iosIncomingSeekTarget(position,startup,this.iosIncomingLag,reference.duration),before=ctx.currentTime;
   seekPlan={lead:requested-position,learned:false,clamped:requested>=reference.duration-.051||requested<=0};
   await this.playMixPosition(gen,audio,requested);
   if(!active())return false;
   if(!Number.isFinite(startup))startup=iosFadeEstimate(undefined,ctx.currentTime-before);
   previous=null;nextRetry=ctx.currentTime+.40;return !audio.paused;
  };
  if(!await seek())return false;
  while(active()&&ctx.currentTime<deadline){
   if(!await this.waitMixClock(Math.min(deadline,ctx.currentTime+.075),active))return false;
   if(!active())return false;
   let sample=null;try{sample=read()}catch{}
   if(sample){
    this.iosIncomingLag=Number.isFinite(this.iosIncomingLag)?this.iosIncomingLag*.65+sample.lag*.35:sample.lag;
    if(seekPlan&&!seekPlan.learned&&!seekPlan.clamped){const measured=iosIncomingStartupSample(seekPlan.lead,sample);if(measured!==null){startup=measured;this.iosIncomingStartup=iosFadeEstimate(this.iosIncomingStartup,measured);seekPlan.learned=true;}}
    if(ctx.currentTime>=end&&iosIncomingAligned(previous,sample))return true;
    previous=sample;
   }else previous=null;
   // A large verified error can be corrected; never seek just because the
   // signal is silent or ambiguous. Bound retries and leave time to remeasure.
   if(sample&&Math.abs(sample.error)>.018&&ctx.currentTime>=nextRetry&&retries<2&&deadline-ctx.currentTime>1.25){
    retries++;if(!await seek())return false;
   }
  }
  return false;
 }
 // Confirm the outgoing native stream for the current generation using
 // advancing PCM, before either of the decoded sources becomes audible.
 async measureOutgoingMixIOS(item,g,active){
  const ctx=this.context,audio=this.audio,history=[],deadline=ctx.currentTime+.6;
  while(active()&&ctx.currentTime<deadline){
   const clock=ctx.currentTime,media=audio.currentTime;let match=null;
   try{g.meter.getFloatTimeDomainData(g.samples);
    match=iosPrecisePCM(item.tail,media,g.samples,ctx.sampleRate,.18);
    if(!match?.matched)match=iosPrecisePCM(item.tail,media,g.samples,ctx.sampleRate,.65);
    if(!match?.matched)match=iosTailAlignment(item.tail,media,g.samples,ctx.sampleRate,undefined,.65);
   }catch{}
   if(match?.matched){
    history.push({clock,rendered:item.tail.start+match.offset});if(history.length>3)history.shift();
    if(iosStablePCM(history))return history.at(-1);
   }else history.length=0;
   if(!await this.waitMixClock(Math.min(deadline,ctx.currentTime+.045),active))return null;
  }
  return null;
 }
 makeIOSMixNode(buffer,master){
  const ctx=this.context,node=ctx.createBufferSource(),meter=ctx.createAnalyser(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
  node.buffer=buffer;meter.fftSize=2048;filter.type='lowshelf';filter.frequency.value=160;
  node.connect(meter);meter.connect(gain);gain.connect(filter);filter.connect(level);level.connect(master);
  return {node,gain,filter,meter,level,samples:new Float32Array(meter.fftSize),energy:0,nodes:[node,meter,gain,filter,level]};
 }
 // A silent element supplies native transport/Now Playing but is incapable
 // of emitting stale song samples. The PCM owner is the only audio clock.
 disposeIOSMixOwner(tail,{transferNodes=false}={}){
  if(this.bufferTail===tail)this.bufferTail=null;
  tail.anchorToken=(tail.anchorToken||0)+1;tail.transportRevision=(tail.transportRevision||0)+1;
  const transferred=transferNodes?[...tail.nodes]:null;
  if(transferNodes){
   clearInterval(tail.timer);tail.timer=null;if(tail.incoming?.node)tail.incoming.node.onended=null;
   tail.nodes=[];tail.node=tail.gain=tail.bass=tail.incoming=tail.master=tail.normalizer=null;
  }else stopIOSMixNodes(tail);
  tail.buffer=null;tail.outgoing=null;tail.outgoingMaster=null;
  if(tail.anchorURL){if(this.audio.getAttribute('src')===tail.anchorURL){this.audio.pause();this.audio.removeAttribute('src');this.audio.load()}URL.revokeObjectURL(tail.anchorURL);tail.anchorURL=null}
  return transferred;
 }
 async startIOSMixAnchor(tail){
  if(tail.anchorInFlight===tail.anchorToken&&tail.anchorToken!=null)return;
  const audio=this.audio,token=tail.anchorToken=(tail.anchorToken||0)+1;tail.anchorInFlight=token;tail.anchorAttempt=Date.now();
  const valid=()=>this.bufferTail===tail&&tail.gen===this.generation&&tail.anchorToken===token&&this.wantPlay&&!tail.paused;
  if(!valid()){tail.anchorInFlight=null;return}
  // Never play a previous/native song even if a source assignment raced
  // with a browser event or failed. The only legal source is this WAV.
  if(audio.getAttribute('src')!==tail.anchorURL){
   try{audio.pause();audio.src=tail.anchorURL}catch{tail.anchorInFlight=null;return}
  }
  // Wait for the silent WAV's metadata without delaying the audible PCM.
  if(audio.readyState<1)await new Promise(resolve=>{
   let timer;const done=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',done);audio.removeEventListener('error',done);resolve()};
   timer=setTimeout(done,1500);audio.addEventListener('loadedmetadata',done,{once:true});audio.addEventListener('error',done,{once:true});
  });
  if(!valid()||audio.getAttribute('src')!==tail.anchorURL){if(tail.anchorInFlight===token)tail.anchorInFlight=null;return}
  try{
   const pos=Math.max(0,Math.min(tail.duration-.025,tail.position()));
   if(audio.paused&&audio.readyState>=1&&Math.abs(audio.currentTime-pos)>.05)audio.currentTime=pos;
   await audio.play();
  }catch{/* The anchor is not the audible lane; do not abort PCM on autoplay denial. */}
  if(tail.anchorInFlight===token)tail.anchorInFlight=null;
  if(valid()){this.syncMediaState();this.emit('update')}else if(this.bufferTail===tail&&tail.paused&&audio.getAttribute('src')===tail.anchorURL)audio.pause();
 }
 watchIOSMixOwner(tail){
  clearInterval(tail.timer);
  const valid=()=>this.bufferTail===tail&&tail.gen===this.generation;
  const node=tail.incoming?.node;
  if(node)node.onended=()=>{
   if(!valid()||tail.incoming?.node!==node||tail.paused||!this.wantPlay)return;
   // A prepared transition may already own the rendering clock.
   if(this.fadePending?.starting&&this.fadePending.fromPCM===tail)return;
   this.emit('iospcmended');this.cancelCrossfade();tail.anchorToken++;this.audio.pause();stopIOSMixNodes(tail);
   tail.paused=true;tail.steady=true;tail.positionAt=tail.position=()=>tail.duration;
   this.next(true);
  };
  tail.timer=setInterval(()=>{
   if(!valid()||tail.paused||!this.wantPlay)return;
   this.syncMediaPosition();this.emit('iospcmupdate');this.emit('update');
   const now=Date.now();
   if(this.context.state!=='running'&&this.context.state!=='closed'&&now-(tail.contextRetry||0)>1500){tail.contextRetry=now;this.resumeEQ()}
   if(this.audio.paused&&tail.duration-tail.position()>.35&&now-(tail.anchorAttempt||0)>3000)void this.startIOSMixAnchor(tail);
   if(tail.settleAt&&this.context.currentTime>=tail.settleAt&&tail.outgoing){
    const out=tail.outgoing;for(const n of out.nodes){try{n.onended=null}catch{}try{n.stop?.()}catch{}try{n.disconnect?.()}catch{}}
    const inc=tail.incoming;tail.nodes=[...inc.nodes,tail.master];tail.node=inc.node;tail.gain=inc.gain;tail.bass=inc.filter;tail.steady=true;tail.settleAt=null;tail.outgoing=null;tail.outgoingMaster=null;
   }
   this.tickEffects();
  },200);
 }
 // Pause/seek on the one PCM owner. Neither of these operations unmutes the
 // silent element or asks Safari to take over a playing track.
 repositionIOSMix(tail,position,playing){
  this.emit('iospcmdiscontinuity');this.cancelCrossfade();tail.anchorToken=(tail.anchorToken||0)+1;tail.transportRevision=(tail.transportRevision||0)+1;this.audio.pause();
  stopIOSMixNodes(tail);tail.settleAt=null;tail.outgoing=null;tail.outgoingMaster=null;
  const ctx=this.context,t=Math.max(0,Math.min(tail.duration,Number(position)||0)),at=ctx.currentTime+.012;
  tail.paused=!playing||t>=tail.duration;tail.steady=true;tail.startIn=at;tail.hold=0;tail.recovery=0;tail.rate=1;tail.inStart=t;
  tail.positionAt=clock=>Math.min(tail.duration,t+(tail.paused?0:Math.max(0,clock-at)));
  tail.position=()=>tail.positionAt(ctx.currentTime);this.pendingPosition=null;
  if(!tail.paused){
   this.resumeEQ();const master=ctx.createGain(),inc=this.makeIOSMixNode(tail.buffer,master);
   inc.gain.gain.value=1;master.gain.value=this.volume;master.connect(this.eqBus.input);
   tail.incoming=tail.normalizer=inc;tail.node=inc.node;tail.gain=inc.gain;tail.bass=inc.filter;tail.master=master;tail.nodes=[...inc.nodes,master];
   inc.node.start(at,t);this.watchIOSMixOwner(tail);void this.startIOSMixAnchor(tail);
  }else if(this.audio.readyState>=1){try{this.audio.currentTime=Math.min(t,tail.duration-.025)}catch{}}
  this.syncMediaState();this.emit('update');
  if(playing&&t>=tail.duration&&this.bufferTail===tail)this.next(true);
 }
 async startRateMixIOS(item){
  const audio=this.audio,ctx=this.context,g=this.graphs.get(audio),mix=item.mix,next=this.queue.find(t=>t.queueId===item.track.queueId),owner=item.fromPCM||null,pcm=this.singleMedia&&item.incoming?.fullPCM===true;if(!g||!next||!item.incoming||owner&&this.bufferTail!==owner)return;
  if(this.singleMedia&&!pcm){this.fadeFailed=item.key;this.fadePending=null;this.clearFadeAudio(item);return}
  clearTimeout(item.armWake);item.armWake=0;item.starting=true;const w=mixWindow(mix,(item.tail.duration??item.tail.start+item.tail.buffer.duration),item.incoming.duration),nodes=[],master=ctx.createGain();master.gain.value=this.volume;master.connect(this.eqBus.input);item.armMaster=master;let tail=null,anchorURL=null,oldNodes=null,ownerExit=null;const outgoingMaster=owner?.master||null;
  const ownerPosition=owner?.positionAt;
  const restoreOwner=()=>{
   if(!owner||this.bufferTail!==owner||!owner.incoming)return;
   const now=ctx.currentTime,pos=owner.positionAt(now),out=owner.incoming;
   out.gain.gain.cancelScheduledValues(now);out.gain.gain.setValueAtTime(1,now);
   out.filter.gain.cancelScheduledValues(now);out.filter.gain.setValueAtTime(0,now);
   out.node.playbackRate.cancelScheduledValues(now);out.node.playbackRate.setValueAtTime(1,now);
   if(ownerExit&&now>=ownerExit.at){owner.positionAt=t=>Math.min(owner.duration,pos+Math.max(0,t-now));owner.position=()=>owner.positionAt(ctx.currentTime);owner.startIn=now;owner.hold=owner.recovery=0;owner.rate=1}
   else{owner.positionAt=ownerPosition;owner.position=()=>owner.positionAt(ctx.currentTime)}
  };
  try{
   if(pcm)anchorURL=URL.createObjectURL(iosMixAnchor(item.incoming.duration));
   // Prepare both complete graphs before choosing the common scheduling time.
   // The first sample of each lane is anchored to the editor's saved marks.
   const make=buffer=>{const node=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();node.buffer=buffer;gain.gain.value=0;filter.type='lowshelf';filter.frequency.value=160;node.connect(gain);gain.connect(filter);filter.connect(master);nodes.push(node,gain,filter);return {node,gain,filter}};
   const out=owner?owner.incoming:make(item.tail.buffer),inc=pcm?this.makeIOSMixNode(item.incoming.buffer,master):make(item.incoming.buffer);if(pcm){inc.gain.gain.value=0;nodes.push(...inc.nodes)}
   const length=w.duration,recovery=mix.inRate===1?0:MIX_RATE_RETURN;
   let rendered=audio.currentTime,observed=ctx.currentTime;
   if(owner){rendered=owner.positionAt(observed)}
   else if(this.singleMedia){
    const valid=()=>this.fadePending===item&&this.audio===audio&&this.generation===item.generation&&this.wantPlay&&!audio.paused&&!audio.seeking&&audio.readyState>=2;
    const measured=await this.measureOutgoingMixIOS(item,g,valid);
    if(!valid())throw Error('Mix interrupted');
    if(!measured)throw Error('Outgoing PCM not verified');
    rendered=measured.rendered;observed=measured.clock;
   }else try{const media=audio.currentTime;g.meter.getFloatTimeDomainData(g.samples);observed=ctx.currentTime;
    let match=iosTailAlignment(item.tail,media,g.samples,ctx.sampleRate);
    if(!match?.matched)match=iosTailAlignment(item.tail,media,g.samples,ctx.sampleRate,undefined,.45);
    if(match?.matched){rendered=item.tail.start+match.offset;this.iosMixOutgoingLag=media-rendered}
    else rendered=media-(Number.isFinite(this.iosMixOutgoingLag)?this.iosMixOutgoingLag:0);
   }catch{}
   const plan=()=>iosMixStartPlan({now:ctx.currentTime,observedAt:observed,rendered,mark:w.outStart,duration:length,inDelay:w.inDelay,inStart:w.inStart,outRate:mix.outRate,inRate:mix.inRate,sampleRate:ctx.sampleRate,baseLatency:ctx.baseLatency});
   let p=plan();if(!p)throw Error('Mix window has passed');
   const configure=p=>{
    const outScale=owner?1:g.level.gain.value;
    scheduleMixCurve(out.gain.gain,mixRemaining(mix.outVolume,p.phase/length),p.at,p.remaining,outScale);
    scheduleMixCurve(out.filter.gain,mixRemaining(mix.outBass,p.phase/length),p.at,p.remaining);
    if(!owner){out.gain.gain.setValueAtTime(0,p.at);out.gain.gain.linearRampToValueAtTime(outScale*mixRemaining(mix.outVolume,p.phase/length)[0].v,p.at+.003)}
    finishMixGain(out.gain.gain,mix.outVolume,p.at,p.remaining,0,outScale);out.node.playbackRate.setValueAtTime(mix.outRate,p.at);
    const inPhase=Math.max(p.phase,w.inDelay)/length;
    scheduleMixCurve(inc.gain.gain,mixRemaining(mix.inVolume,inPhase),p.entryAt,p.inRemaining);
    scheduleMixCurve(inc.filter.gain,mixRemaining(mix.inBass,inPhase),p.entryAt,p.inRemaining);
    finishMixGain(inc.gain.gain,mix.inVolume,p.entryAt,p.inRemaining,1);
    if(recovery)scheduleMixRate(inc.node.playbackRate,mix.inRate,p.entryAt,p.inRemaining,recovery);else inc.node.playbackRate.setValueAtTime(mix.inRate,p.entryAt);
   };
   configure(p);
   // A long main-thread task must not turn the incoming start into a late
   // immediate start. Recompute the common phase before either node starts.
   if(p.at-ctx.currentTime<.025){for(const n of [out,inc])for(const param of [n.gain.gain,n.filter.gain,n.node.playbackRate])param.cancelScheduledValues(ctx.currentTime);p=plan();if(!p)throw Error('Mix window has passed');configure(p)}
   if(p.at-ctx.currentTime<.012)throw Error('Mix scheduling deadline missed');
   const at=p.at,startIn=p.entry,hold=length-w.inDelay,end=p.origin+length+Math.max(recovery,MIX_EDGE_RAMP);
   const offset=Math.max(0,Math.min(item.tail.buffer.duration,p.source-item.tail.start));
   const incomingOffset=Math.max(0,p.entrySource-item.incoming.start);
   if(offset>=item.tail.buffer.duration||incomingOffset>=item.incoming.buffer.duration)throw Error('Mix samples unavailable');
   if(owner){
    // Do not even restart a PCM copy at the next mark. Automate the exact
    // already-playing AudioBufferSourceNode on the shared render clock.
    const source=ownerPosition(at);ownerExit={at,source};
    owner.positionAt=t=>t<at?ownerPosition(t):Math.min(owner.duration,source+(t-at)*mix.outRate);
    owner.position=()=>owner.positionAt(ctx.currentTime);
   }else{out.node.start(at,offset);out.node.stop(at+Math.min(p.remaining+MIX_EDGE_RAMP,(item.tail.buffer.duration-offset)/mix.outRate))}
   inc.node.start(p.entryAt,incomingOffset);
   // Keep the native outgoing track intact until the scheduled sample.
   // Pause/seek/queue changes can still cancel this armed pair safely.
   const armed=()=>this.fadePending===item&&this.audio===audio&&this.generation===item.generation&&this.wantPlay&&this.repeat!==2&&this.mixActive()&&!this.noiseKActive()&&!this.shareBarrier&&(owner?this.bufferTail===owner&&!owner.paused:ctx.currentTime>=at+.004||!audio.paused&&!audio.seeking&&audio.readyState>=2)&&this.queue[this.nextIndex(true)]?.queueId===item.track.queueId;
   const previousGain=g.fade.gain;
   const restorePrevious=()=>{
    if(this.audio!==audio||this.generation!==item.generation||owner&&this.bufferTail!==owner)return;
    if(owner)restoreOwner();
    previousGain.cancelScheduledValues(ctx.currentTime);previousGain.setValueAtTime(owner?0:1,ctx.currentTime);
   };
   item.armCancel=()=>{for(const n of [...nodes,master]){try{n.stop?.()}catch{}try{n.disconnect()}catch{}}if(anchorURL){URL.revokeObjectURL(anchorURL);anchorURL=null}restorePrevious()};
   item.mixStarting=true;
   if(!owner){previousGain.cancelScheduledValues(ctx.currentTime);previousGain.setValueAtTime(1,ctx.currentTime);previousGain.setValueAtTime(1,at);previousGain.linearRampToValueAtTime(0,at+.003)}
   this.emitMixCover(item,p.origin,length);
   if(!await this.waitMixClock(at+.004,armed)){
    if(this.fadePending===item){item.armCancel?.();item.armCancel=null;item.armMaster=null;item.starting=false;item.mixStarting=false;restorePrevious();this.emit('mixcovercancel');if((owner?owner.position()>=owner.duration:audio.ended)&&this.wantPlay)void this.next(true)}
    return;
   }
   item.armCancel=null;item.armMaster=null;
   if(owner)oldNodes=this.disposeIOSMixOwner(owner,{transferNodes:true});
   // Native handoff below deliberately retains the already verified ending.
   const oldURL=this.url;this.fadePending=null;item.abort.abort();this.emit('beforeaudiochange');this.coverDirection='forward';this.rememberShuffle(next.queueId);const gen=++this.generation;
   const incomingDuration=item.incoming.duration,inStart=w.inStart,inRate=mix.inRate;
   tail={rateMix:true,outgoingMaster,normalizer:pcm?inc:null,transportRevision:0,pcmOwner:pcm,steady:false,paused:false,buffer:pcm?item.incoming.buffer:null,anchorURL:pcm?anchorURL:null,anchorToken:0,decodedAndroid:item.decodedAndroid===true,node:out.node,gain:out.gain,bass:out.filter,nodes:[...(oldNodes||[]),...nodes,master],master,incoming:inc,gen,trackId:next.id,startIn,hold,recovery,rate:mix.inRate,inStart:w.inStart,positionAt:clock=>Math.min(incomingDuration,inStart+mixSourceElapsed(inRate,hold,recovery,clock-startIn)),position:()=>Math.min(incomingDuration,inStart+mixSourceElapsed(inRate,hold,recovery,ctx.currentTime-startIn)),timer:null,src:item.src,oldURL,assigned:false,duration:item.incoming.duration};
   this.bufferTail=tail;this.resetNoiseK();this.track=next;this.index=this.queue.findIndex(t=>t.queueId===next.queueId);this.currentEntryId=next.queueId;this.pendingPosition=null;this.loading=false;this.mediaPositionKey='';this.url=item.url;this.sourceBlob=item.blob;this.sourceQuality=item.quality;this.fadeFailed='';if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
   audio.playbackRate=1;
   const active=()=>this.bufferTail===tail&&gen===this.generation&&this.wantPlay&&(!pcm||tail.transportRevision===0);
   audio.pause();audio.src=pcm?tail.anchorURL:item.src;audio.preload='auto';tail.assigned=true;if(pcm){anchorURL=null;g.fade.gain.cancelScheduledValues(ctx.currentTime);g.fade.gain.setValueAtTime(0,ctx.currentTime)}if(oldURL)URL.revokeObjectURL(oldURL);g.level.gain.cancelScheduledValues(ctx.currentTime);g.level.gain.setValueAtTime(1,ctx.currentTime);g.energy=0;this.media(item.metadata);this.bindMediaActions(true);this.syncMediaState();this.emit('track',next);this.emit('update');
   if(pcm){
    // No handoff, no post-mix seek, no 30-second buffer boundary. The incoming
    // AudioBufferSourceNode continues unchanged to the natural end or next mix.
    tail.settleAt=end+.04;tail.outgoing={nodes:oldNodes||[out.node,out.gain,out.filter]};
    this.watchIOSMixOwner(tail);void this.startIOSMixAnchor(tail);
    return;
   }
   tail.timer=setInterval(()=>{if(active()){this.syncMediaPosition();this.emit('update')}},200);
   // Android retains the existing native delivery path. iOS never enters it.
   const warmAt=recovery?end:Math.max(startIn+.08,end-.65);
   if(!await this.waitMixClock(warmAt,active)){if(active())throw Error('Audio clock suspended');return}
   const aligned=await this.alignIncomingIOS(item,tail,g,end,active);if(!active())return;
   if(audio.paused||audio.seeking||audio.readyState<2)throw Error('Native mix handoff unavailable');
   if(!await this.waitMixClock(end,active)){if(active())throw Error('Audio clock suspended');return}
   const handoff=ctx.currentTime,ramp=.018;
   // Only overlap two copies of the same incoming song if their actual
   // waveforms match. Otherwise use two short non-overlapping de-click ramps.
   inc.gain.gain.cancelScheduledValues(handoff);inc.gain.gain.setValueAtTime(1,handoff);inc.gain.gain.linearRampToValueAtTime(0,handoff+ramp);
   g.fade.gain.cancelScheduledValues(handoff);g.fade.gain.setValueAtTime(0,handoff);if(!aligned)g.fade.gain.setValueAtTime(0,handoff+ramp);
   const finished=handoff+(aligned?ramp:2*ramp);g.fade.gain.linearRampToValueAtTime(1,finished);
   if(await this.waitMixClock(finished+.003,active)){tail.completed=true;this.stopBufferTail();this.syncMediaState();this.emit('update')}else if(active())throw Error('Audio clock suspended');
  }catch{if(this.bufferTail===tail&&tail){this.emit('mixcovercancel');if(tail.pcmOwner){if(this.wantPlay&&tail.transportRevision===0){this.watchIOSMixOwner(tail);this.syncMediaState();this.emit('update')}}else{this.stopBufferTail();this.syncMediaState();this.emit('update')}}else{if(anchorURL)URL.revokeObjectURL(anchorURL);for(const n of [...(oldNodes||[]),...nodes,master]){try{n.stop?.()}catch{}try{n.disconnect()}catch{}}if(this.fadePending===item){this.emit('mixcovercancel');this.fadePending=null;this.fadeFailed=item.key;this.clearFadeAudio(item);if(this.audio===audio){if(owner)restoreOwner();g.fade.gain.cancelScheduledValues(ctx.currentTime);g.fade.gain.setValueAtTime(owner?0:1,ctx.currentTime);if((owner?owner.position()>=owner.duration:audio.ended)&&this.wantPlay)void this.next(true)}}}}
 }
 async startSingleCrossfade(item){
  if(this.fadePending!==item||this.audio!==item.from||!this.wantPlay||this.repeat===2||(!item.fromPCM&&this.audio.seeking)||Date.now()<this.seekHoldUntil)return;
  if(this.queue[this.nextIndex(true)]?.queueId!==item.track.queueId||!this.isPlayable(item.track)||((this.offline||!navigator.onLine)&&!item.blob)){this.cancelCrossfade();return}
  const audio=this.audio,ctx=this.context,g=this.graphs.get(audio);if(!g||ctx?.state!=='running'||!item.tail)return;
  if(item.incoming)return this.startRateMixIOS(item);
  item.starting=true;let node,gain,bass;
  try{
   const w=item.mix?mixWindow(item.mix,this.duration,Number(item.track.duration)||Infinity):null,requested=w?.duration??Math.min(this.crossfade,this.duration/2),lead=Math.min(requested*.35,iosFadeLead(this.iosHandoffEstimate,ctx.baseLatency));
   node=ctx.createBufferSource();gain=ctx.createGain();node.buffer=item.tail.buffer;node.connect(gain);if(item.mix){bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=160;bass.gain.value=0;gain.connect(bass);bass.connect(this.eqBus.input)}else gain.connect(this.eqBus.input);
   // Read the existing pre-EQ analyser immediately before the handoff.
   // No second media element, audio worklet, or change to Media Session.
   let alignment=null,observedAt=ctx.currentTime;
   if(audio.playbackRate===1&&audio.readyState>=2&&!audio.seeking){
    try{const before=ctx.currentTime,mediaTime=audio.currentTime;g.meter.getFloatTimeDomainData(g.samples);observedAt=ctx.currentTime;
     if(observedAt-before<=128/ctx.sampleRate+.001)alignment=iosTailAlignment(item.tail,mediaTime,g.samples,ctx.sampleRate);
    }catch{}
   }
   const at=ctx.currentTime,elapsed=at-observedAt,matched=alignment?.matched&&elapsed>=0&&elapsed<.035;
   const offset=Math.max(0,Math.min(item.tail.buffer.duration,matched?alignment.offset+elapsed:audio.currentTime-item.tail.start));
   const length=Math.min(requested+lead,item.tail.buffer.duration-offset,this.duration-audio.currentTime+(matched?Math.max(0,-alignment.correction):0));
   if(length<.12){node.disconnect();gain.disconnect();bass?.disconnect();this.cancelCrossfade();return}
   const outgoingGain=g.level.gain.value*this.volume,attack=Math.min(.003,length/4);gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(outgoingGain,at+attack);gain.gain.setValueAtTime(outgoingGain,Math.max(at+attack,at+length-requested));gain.gain.linearRampToValueAtTime(0,at+length);node.start(at,offset,w?Math.min(length+MIX_EDGE_RAMP,item.tail.buffer.duration-offset):length);
   const mixStart=w?at+Math.max(0,Math.min(lead,this.duration-audio.currentTime-w.outOffset-requested)):at,mixEnd=mixStart+requested;
   if(w){this.emitMixCover(item,mixStart,requested);gain.gain.cancelScheduledValues(at);gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(outgoingGain,at+attack);const start=Math.max(at+attack,mixStart),span=Math.max(.04,mixEnd-start);scheduleMixCurve(gain.gain,item.mix.outVolume,start,span,outgoingGain);finishMixGain(gain.gain,item.mix.outVolume,start,span,0,outgoingGain);if(bass)scheduleMixCurve(bass.gain,item.mix.outBass,mixStart,requested)}
   const tail={node,gain,bass,timer:null};this.bufferTail=tail;node.onended=()=>{if(!w&&this.bufferTail===tail)this.stopBufferTail()};tail.timer=setTimeout(()=>{if(this.bufferTail===tail)this.stopBufferTail()},(w?Math.max(length,mixEnd-at):length)*1000+150);
   const oldURL=this.url,next=this.queue.find(t=>t.queueId===item.track.queueId);if(!next)throw Error('Missing track');this.fadePending=null;item.abort.abort();
   this.emit('beforeaudiochange');this.coverDirection='forward';this.rememberShuffle(next.queueId);this.generation++;const gen=this.generation;
   this.resetNoiseK();this.track=next;this.index=this.queue.findIndex(t=>t.queueId===next.queueId);this.currentEntryId=next.queueId;this.pendingPosition=w?.inStart||0;this.loading=true;this.mediaPositionKey='';this.url=item.url;this.sourceBlob=item.blob;this.sourceQuality=item.quality;this.fadeFailed='';if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
   g.fade.gain.cancelScheduledValues(at);g.fade.gain.setValueAtTime(0,at);g.level.gain.cancelScheduledValues(at);g.level.gain.setValueAtTime(1,at);g.energy=0;
   audio.src=item.src;audio.preload='auto';if(oldURL)URL.revokeObjectURL(oldURL);this.media(item.metadata);this.bindMediaActions(true);this.loading=false;
   const playback=w? (async()=>{const valid=()=>gen===this.generation&&this.bufferTail===tail&&this.wantPlay; if(w.inDelay&&!await this.waitMixClock(mixStart+w.inDelay,valid)){if(valid())return this.playSource(gen);return;}if(!valid())return;return w.inStart?this.playMixPosition(gen,audio,w.inStart):this.playSource(gen)})():this.playSource(gen);this.emit('track',next);this.emit('update');
   await playback;if(gen!==this.generation||this.bufferTail!==tail)return;
   if(!this.wantPlay||audio.paused){if(w)this.emit('mixcovercancel');this.stopBufferTail();return}
   const now=ctx.currentTime;if(w){const start=Math.max(now,mixStart),end=mixEnd,progress=Math.max(0,Math.min(.99999,(start-mixStart)/requested));if(end-start<=.04){this.stopBufferTail();this.syncMediaState();return}const inBass=this.mixBass(g);scheduleMixCurve(g.fade.gain,mixRemaining(item.mix.inVolume,progress),start,end-start);finishMixGain(g.fade.gain,item.mix.inVolume,start,end-start,1);if(inBass)scheduleMixCurve(inBass.gain,mixRemaining(item.mix.inBass,progress),start,end-start);this.syncMediaState();return}this.iosHandoffEstimate=iosFadeEstimate(this.iosHandoffEstimate,now-at);const window=iosFadeWindow(at,length,now,requested);if(window.remaining<=.04){this.stopBufferTail();this.syncMediaState();return}const fadeStart=window.at,fadeEnd=window.end;const hold=Math.max(at,at+length-requested),fraction=now<=hold?1:Math.max(0,1-(now-hold)/Math.max(.001,at+length-hold));if(item.mix){const length=fadeEnd-fadeStart,inBass=this.mixBass(g);scheduleMixCurve(gain.gain,item.mix.outVolume.map((p,i)=>i===0?{...p,v:fraction}:p),fadeStart,length,outgoingGain);scheduleMixCurve(g.fade.gain,item.mix.inVolume,fadeStart,length);if(bass)scheduleMixCurve(bass.gain,item.mix.outBass,fadeStart,length);if(inBass)scheduleMixCurve(inBass.gain,item.mix.inBass,fadeStart,length)}else{gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(outgoingGain*fraction,now);gain.gain.linearRampToValueAtTime(0,fadeEnd);g.fade.gain.cancelScheduledValues(now);g.fade.gain.setValueAtTime(0,fadeStart);g.fade.gain.linearRampToValueAtTime(1,fadeEnd)}this.syncMediaState();
  }catch{if(item.mix)this.emit('mixcovercancel');if(this.fadePending===item){this.fadePending=null;this.fadeFailed=item.key;this.clearFadeAudio(item)}if(this.bufferTail)this.stopBufferTail();else try{node?.stop();node?.disconnect();gain?.disconnect();bass?.disconnect()}catch{}}
 }
 // Independent prebuffering; the current track keeps its native clock.
 gaplessSupported(){return !this.singleMedia&&typeof Audio==='function'&&'preload' in this.audio&&typeof this.audio.play==='function'}
 setGapless(value){this.gapless=value===true&&this.gaplessSupported();if(!this.gapless)this.cancelGapless();else this.tickGapless()}
 gaplessAllowed(){return this.gapless&&!this.fadeEnabled()&&!this.noiseKActive()&&!this.shareBarrier&&!this.fadePending&&!this.fadeTail&&!this.bufferTail&&this.repeatMode()!==2}
 disposeGapless(item){if(!item)return;const a=item.audio;if(a&&a!==this.audio){try{a.pause();a.removeAttribute('src');a.load()}catch{}this.gaplessSpare=a}if(item.url)URL.revokeObjectURL(item.url)}
 cancelGapless(){const item=this.gaplessPending;this.gaplessPending=null;this.disposeGapless(item)}
 tickGapless(){
  if(!this.gaplessAllowed()||!this.wantPlay||this.loading){this.cancelGapless();return}
  if(this.audio.paused||this.audio.seeking||this.audio.ended)return;
  const left=this.duration-this.audio.currentTime;
  if(!Number.isFinite(left)||left<=0||left>25){if(this.gaplessPending)this.cancelGapless();return}
  const track=this.upcoming(),key=this.generation+'|'+track?.queueId;
  if(!track||track.queueId===this.currentEntryId||!this.isPlayable(track)){this.cancelGapless();return}
  if(this.gaplessPending?.key===key){if((this.offline||!navigator.onLine)&&this.gaplessPending.audio&&!this.gaplessPending.blob)this.cancelGapless();else return}
  this.cancelGapless();if(this.gaplessFailed===key)return;
  const item={key,track,generation:this.generation,from:this.audio,audio:null,url:null,blob:null,quality:'',metadata:track};this.gaplessPending=item;void this.prepareGapless(item)
 }
 async prepareGapless(item){
  const valid=()=>this.gaplessPending===item&&this.generation===item.generation&&this.gaplessAllowed();
  try{
   const local=await getAudio(item.track);if(!valid())return;let src;
   if(local){item.blob=local.blob;item.url=URL.createObjectURL(local.blob);src=item.url;item.quality=local.localFolder?'Original · Dispositivo':(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado';item.metadata=local.track||item.track}
   else{if(this.offline||!navigator.onLine)throw Error('Offline');const variants=item.track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('No source');src=await audioURL(variants[q]);if(!valid())return;if(this.offline||!navigator.onLine)throw Error('Offline');item.quality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(!valid())return;const a=this.gaplessSpare||new Audio();this.gaplessSpare=null;item.audio=a;a.preload='auto';a.crossOrigin='anonymous';a.volume=this.volume;a.src=src;a.load();
  }catch{if(this.gaplessPending===item){this.gaplessFailed=item.key;this.cancelGapless()}}
 }
 async takeGapless(track){
  const item=this.gaplessPending,old=this.audio,a=item?.audio;
  if(!item||!a||!this.gaplessAllowed()||item.generation!==this.generation||item.from!==old||item.track.queueId!==track.queueId||!old.ended||!this.wantPlay||!this.isPlayable(track)||a.readyState<3||a.error||((this.offline||!navigator.onLine)&&!item.blob))return null;
  try{
   a.volume=this.volume;
   if(this.eq.enabled||this.normalization){this.unlockProcessing();const g=this.graph(a);if(!g||this.context?.state!=='running')return null;g.fade.gain.value=1;g.level.gain.value=1;g.energy=0}
   else {const g=this.graphs.get(a);if(g){if(this.context?.state!=='running')return null;g.fade.gain.value=1;g.level.gain.value=1;g.energy=0}}
   let timer;try{await Promise.race([a.play(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Prebuffer start timeout')),350)})])}finally{clearTimeout(timer)}
   if(this.gaplessPending!==item||this.generation!==item.generation||this.audio!==old||!old.ended||!this.wantPlay||!this.gaplessAllowed()||this.upcoming()?.queueId!==track.queueId){if(this.gaplessPending===item)this.cancelGapless();return null}
   this.gaplessPending=null;return item;
  }catch{if(this.gaplessPending===item)this.cancelGapless();return null}
 }
 get playbackRate(){const tail=this.bufferTail;if(tail?.rateMix&&!tail.nativeCommitted){const elapsed=Math.max(0,this.context.currentTime-tail.startIn);return elapsed<=tail.hold?tail.rate:tail.recovery?tail.rate+(1-tail.rate)*Math.min(1,Math.max(0,(elapsed-tail.hold)/tail.recovery)):1}return Math.abs(this.audio.playbackRate)||1}
 get playing(){const owner=this.bufferTail?.pcmOwner?this.bufferTail:null;return owner?!!(this.wantPlay&&!owner.paused):!!(!this.audio.paused&&!this.audio.ended)}
 get position(){if(this.bufferTail?.rateMix&&!this.bufferTail.nativeCommitted)return this.bufferTail.position();return this.pendingPosition!==null?this.pendingPosition:(Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0)}
 get duration(){if(!this.track)return 0;if(this.bufferTail?.rateMix)return this.bufferTail.duration;return this.audio.getAttribute('src')&&this.audio.readyState>=1&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:(Number(this.track.duration)||0)}
 emit(name,detail){if(name==='beforeaudiochange')this.cancelResumeAttempt();if(name==='update')this.neural.sync();this.dispatchEvent(new CustomEvent(name,{detail}))}
 release(){this.cancelResumeAttempt();this.loadAbort?.abort();this.loadAbort=null;if(this.bufferTail?.pcmOwner)this.stopBufferTail();this.cancelPauseFade();this.cancelGapless();this.neural.stop();this.fadePrime?.cleanup();this.cancelCrossfade();this.sourceBlob=null;clearTimeout(this.nativeSeekTimer);this.nativeSeekTimer=0;this.nativeSeekUntil=0;this.mediaPositionKey='';this.seekHoldUntil=0;this.fadeFailed='';const g=this.graphs.get(this.audio);if(g?.level&&this.context){g.energy=0;g.level.gain.cancelScheduledValues(this.context.currentTime);g.level.gain.setValueAtTime(1,this.context.currentTime)}this.audio.pause();this.audio.removeAttribute('src');this.audio.load();if(this.url){URL.revokeObjectURL(this.url);this.url=null}}
 stop(){this.resetNoiseK();++this.generation;this.loading=false;this.wantPlay=false;this.coverDirection=null;this.track=null;this.queue=[];this.queueExcluded=new Set();this.index=-1;this.currentEntryId=null;this.pendingPosition=null;this.shufflePlan=null;this.shuffleHistory=[];this.sourceQuality='';this.release();this.media(null);this.syncMediaState();this.emit('stopped');this.emit('update')}
 suspend(){const pos=this.position;++this.generation;this.loading=false;this.wantPlay=false;this.pendingPosition=pos;this.sourceQuality='En pausa';this.release();this.syncMediaState();this.emit('update')}
 restore(track,queue,position=0,localQuality=null,shufflePlan=null,currentEntryId=null,shuffleHistory=[]){
  if(!track)return;
  this.resetNoiseK();++this.generation;this.loading=false;this.wantPlay=false;this.coverDirection=null;this.track=track;this.queue=queue.map(t=>this.entry(t,t.queueId));this.index=this.queue.findIndex(t=>t.queueId===currentEntryId&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id);if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];this.pendingPosition=Math.max(0,Math.min(Number(position)||0,Number(track.duration)||Infinity));const entryIds=new Set(this.queue.map(t=>t.queueId)),legacyIds=new Map(this.queue.map(t=>[t.id,t.queueId]));this.shufflePlan=Array.isArray(shufflePlan)?shufflePlan.map(id=>entryIds.has(id)?id:legacyIds.get(id)).filter(Boolean):null;this.shuffleHistory=Array.isArray(shuffleHistory)?shuffleHistory.filter(id=>entryIds.has(id)):[];const quality=localQuality|| (track.sources?.['128']?'128':track.sources?.original?'original':Object.keys(track.sources||{})[0]);this.sourceQuality=quality?(quality==='original'?'Original':quality+' kbps')+' · '+(localQuality?'Descargado':'Streaming'):'En pausa';this.release();this.media(track);this.syncMediaState();this.emit('update');
 }
 applyPosition(){
  if(this.bufferTail?.nativeCommitted||(this.singleMedia&&this.bufferTail?.rateMix)){this.pendingPosition=null;return}
  if(this.pendingPosition===null||!this.audio.getAttribute('src')||!Number.isFinite(this.audio.duration)||this.audio.readyState<1)return;
  const t=Math.max(0,Math.min(this.pendingPosition,this.audio.duration));
  try{if(Math.abs(this.audio.currentTime-t)>.001)this.audio.currentTime=t;this.pendingPosition=null}catch{}
 }
 async load(track,queue=null,autoplay=true,position=0,record=true,backward=false,coverDirection=backward?'back':'forward',naturalEnd=false,{refreshSource=false}={}){
  if(!track||this.deviceGate?.('load',track)||this.shareGate?.('load',track))return;
  if(refreshSource&&Number(track.duration)>0&&position>=Number(track.duration))position=0;
  const permit=autoplay?this.deviceAuthorize?.('load',track):true;if(permit===false)return;if(permit?.then){this.unlockProcessing();if(!await permit)return;}
  const before=this.generation;const attempting=naturalEnd&&!!this.gaplessPending;const prepared=attempting?await this.takeGapless(track):null;
  if(attempting&&(before!==this.generation||!this.wantPlay||!this.audio.ended)){if(prepared)this.disposeGapless(prepared);return}
  if(attempting&&this.upcoming()?.queueId!==track.queueId){if(prepared)this.disposeGapless(prepared);return this.next(true)}
  // A fresh catalogue selection exits an automatic continuation; queue navigation retains it.
  if(!queue&&!track.queueId&&(this.track?.autoFlow||this.queue.some(t=>t.autoFlow)))queue=[track];
  if(record||this.track?.id!==track.id)this.resetNoiseK();
  this.coverDirection=record?coverDirection:null;
  this.unlockProcessing();const gen=++this.generation;this.loading=true;this.wantPlay=autoplay;this.pendingPosition=Math.max(0,Number(position)||0);this.track=track;
  if(queue){this.queueExcluded=new Set();this.queue=queue.map(t=>this.entry(t));this.shufflePlan=null;this.shuffleHistory=[];this.index=this.queue.findIndex(t=>t.id===track.id)}else{this.index=this.queue.findIndex(t=>t.queueId===(track.queueId||this.currentEntryId)&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id)}if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}if(!queue&&!backward)this.rememberShuffle(this.queue[this.index].queueId);this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
  this.sourceQuality='Preparando audio…';
  try{
   if(prepared){const old=this.audio;this.emit('beforeaudiochange');this.release();this.gaplessSpare=old;this.audio=prepared.audio;this.url=prepared.url;this.sourceBlob=prepared.blob;this.sourceQuality=prepared.quality;this.pendingPosition=null;this.loading=false;this.bindAudio(this.audio);this.emit('audiochange');this.media(prepared.metadata);this.bindMediaActions(true);this.syncMediaState();if(record)this.emit('track',this.track);this.emit('update');return}
   const localRead=getAudio(track);
   this.release();const controller=new AbortController();this.loadAbort=controller;
   if(autoplay)this.primeCrossfade();this.media(track);this.syncMediaState();if(record)this.emit('track',track);this.emit('update');
   let local;try{local=await localRead}catch(error){
    if(gen!==this.generation)return;
    // A temporarily aborted IndexedDB read is retried locally. Never use
    // reachability as a prerequisite to reading the saved Blob.
    try{local=await getAudio(track)}catch{if(this.offline||!navigator.onLine)throw Error('No se pudo leer el archivo descargado. Intenta reproducirlo otra vez.');console.warn('Audio local:',error?.name)}
   }
   if(gen!==this.generation||controller.signal.aborted)return;let src;let alternative=false;
   if(local?.blob?.size){this.url=URL.createObjectURL(local.blob);src=this.url;this.sourceQuality=local.localFolder?'Original · Dispositivo':(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{
    if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');
    const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Audio no disponible');
    alternative=naturalEnd&&this.repeatMode()!==2&&this.nextIndex(true,false,{localOnly:true})>=0;
    try{src=await playbackAudioURL(variants[q],{signal:controller.signal,timeout:alternative?8000:35000,retry:!alternative,refresh:refreshSource})}
    catch(error){
     if(gen!==this.generation||controller.signal.aborted)return;
     // A download may have completed while authorization was waiting.
     local=await getAudio(track).catch(()=>null);
     if(gen!==this.generation||controller.signal.aborted)return;
     if(!local?.blob?.size)throw error;
     this.url=URL.createObjectURL(local.blob);src=this.url;
    }
    if(gen!==this.generation||controller.signal.aborted)return;
    this.sourceQuality=local?.blob?.size?(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado':(q==='original'?'Original':q+' kbps')+' · Streaming';
   }
   if(gen!==this.generation)return;this.fadePrime?.cleanup();this.sourceBlob=local?.blob||null;this.audio.crossOrigin='anonymous';this.audio.src=src;
   // Setting currentTime before metadata is supported on many browsers; loadedmetadata retries it on Safari.
   this.applyPosition();this.loading=false;
   const streaming=!local?.blob?.size;
   const playback=this.wantPlay?this.playSource(gen,{propagate:streaming||refreshSource}):null;
   if(local?.track)this.media(local.track);
   if(playback){
    if(refreshSource){
     const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]),audio=this.audio;
     if(await abortable(playback,signal)&&gen===this.generation&&this.wantPlay)await waitForMediaAdvance(audio,position,{signal,valid:()=>gen===this.generation&&audio===this.audio&&this.wantPlay,audible:()=>!this.graphs?.has(audio)||this.context?.state==='running'});
    }else if(streaming&&alternative)await abortable(playback,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]));else await playback;
    if(gen===this.generation&&streaming&&this.wantPlay&&!this.audio.paused)this.streamDegradedUntil=0;
   }else this.syncMediaState();
   if(gen===this.generation)this.emit('update');
  }catch(e){if(gen===this.generation){
   const network=playbackNetworkError(e)||this.audio.error?.code===2||this.offline||!navigator.onLine;
   if(autoplay&&!this.wantPlay){this.loading=false;this.syncMediaState();this.emit('update');return}
   if(network)this.streamDegradedUntil=Date.now()+90000;
   const fallback=network&&naturalEnd&&this.repeatMode()!==2&&this.wantPlay?this.nextIndex(true,false,{localOnly:true}):-1;
   if(fallback>=0&&fallback!==this.index){this.loading=false;return this.load(this.queue[fallback],null,true,0,true,false,'forward',false)}
   this.loading=false;this.wantPlay=false;this.release();if(refreshSource)this.pendingPosition=position;this.sourceQuality='En pausa';this.syncMediaState();this.emit('update');this.emit('problem',playbackErrorMessage(e))
  }}finally{if(gen===this.generation)this.loadAbort=null}
 }
 async playMixPosition(gen,audio,position){
  const ready=()=>gen===this.generation&&audio===this.audio&&this.wantPlay;
  if(audio.readyState<1)await new Promise(resolve=>{const done=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',done);audio.removeEventListener('error',done);resolve()};const timer=setTimeout(done,1500);audio.addEventListener('loadedmetadata',done,{once:true});audio.addEventListener('error',done,{once:true})});
  if(!ready())return;this.pendingPosition=position;this.applyPosition();if(audio.seeking)await new Promise(resolve=>{const done=()=>{clearTimeout(timer);audio.removeEventListener('seeked',done);audio.removeEventListener('error',done);resolve()};const timer=setTimeout(done,1200);audio.addEventListener('seeked',done,{once:true});audio.addEventListener('error',done,{once:true})});if(ready())return this.playSource(gen)
 }
 async playSource(gen=this.generation,{propagate=false}={}){
  if(this.deviceGate?.('playSource')||this.shareGate?.('playSource'))return false;
  const permit=this.deviceAuthorize?.('playSource',this.track);if(permit===false||permit?.then&&!(await permit))return false;if(gen!==this.generation||!this.wantPlay)return false;
  const audio=this.audio;this.audioSession();this.bindMediaActions(true);
  try{if(this.eq.enabled||this.normalization||this.fadeEnabled()||this.noiseKActive()){this.unlockProcessing();this.graph(audio)}await audio.play();if(gen!==this.generation||audio!==this.audio)return false;if(!this.wantPlay&&!this.pauseFade)audio.pause();this.bindMediaActions(true);this.syncMediaState();this.tickEffects();return this.wantPlay}
  catch(e){if(gen===this.generation&&audio===this.audio&&this.wantPlay){if(propagate)throw e;this.wantPlay=false;this.syncMediaState();this.emit('problem',playbackErrorMessage(e));this.emit('update')}}
 }
 cancelResumeAttempt(){const attempt=this.resumeAttempt;if(attempt){this.resumeAttempt=null;attempt.controller.abort()}}
 restoreTransport(){
  // Reset the independent pause envelope even if Safari suspended the
  // AudioContext between the fade and the next explicit Play gesture.
  if(this.singleMedia)return;
  try{if(this.pauseGain&&this.context){const gain=this.pauseGain.gain,at=this.context.currentTime;gain.cancelScheduledValues(at);gain.setValueAtTime(1,at)}}catch{}
  try{this.audio.volume=this.volume}catch{}
 }
 async resumeCurrentSource({timeout=5000}={}){
  const audio=this.audio,gen=this.generation,entry=this.currentEntryId,track=this.track,position=audio.ended?0:Number(this.position)||0;
  this.cancelResumeAttempt();const controller=new AbortController(),attempt={controller,gen,audio};this.resumeAttempt=attempt;
  const valid=()=>this.resumeAttempt===attempt&&!controller.signal.aborted&&gen===this.generation&&audio===this.audio&&entry===this.currentEntryId&&this.wantPlay;
  const deadline=AbortSignal.timeout(timeout),signal=AbortSignal.any([controller.signal,deadline]);
  try{
   if(expiredPlaybackURL(audio.getAttribute('src'))&&!this.offline&&navigator.onLine)throw Error('URL caducada');
   // Start the real media element directly on the Play gesture. Do not prime
   // a second media element first: Safari may interrupt the active element.
   this.applyPosition();
   if(!await abortable(this.playSource(gen,{propagate:true}),signal)||!valid())return;
   await waitForMediaAdvance(audio,position,{signal,valid,audible:()=>!this.graphs?.has(audio)||this.context?.state==='running'});
  }catch(error){
   if(!valid())return;
   if(error?.name==='NotAllowedError'){this.wantPlay=false;audio.pause();this.syncMediaState();this.emit('problem',playbackErrorMessage(error));this.emit('update');return}
   // Retry exactly once with the same queue entry and position. load() checks
   // IndexedDB first; a stale signed streaming URL is never reused.
   const current=Number(this.position),resumeAt=Number.isFinite(current)?Math.max(current,position):position;
   this.cancelResumeAttempt();
   return this.load(track,null,true,resumeAt,false,false,null,false,{refreshSource:true});
  }finally{if(this.resumeAttempt===attempt)this.resumeAttempt=null}
 }
 async resume(){
  if(this.deviceGate?.('play')||this.shareGate?.('play')||!this.track)return;
  if(this.resumeAttempt&&this.resumeAttempt.gen===this.generation&&this.resumeAttempt.audio===this.audio)return;
  this.cancelResumeAttempt();
  const permit=this.deviceAuthorize?.('play',this.track);if(permit===false)return;if(permit?.then){this.unlockProcessing();if(!await permit)return;}
  this.cancelPauseFade();this.restoreTransport();this.wantPlay=true;this.fadeFailed='';this.unlockProcessing();
  if(this.singleMedia)this.primeCrossfade();
  const owner=this.bufferTail?.pcmOwner?this.bufferTail:null;
  if(owner){if(owner.paused){const position=owner.position();this.repositionIOSMix(owner,position>=owner.duration-.025?0:position,true)}else if(this.audio.paused)void this.startIOSMixAnchor(owner);return}
  if(this.loading||this.bufferTail?.rateMix)return;
  if(!this.audio.getAttribute('src')||this.audio.error)return this.load(this.track,null,true,this.position,false,false,null,false,{refreshSource:!this.singleMedia&&!!this.audio.error});
  if(!this.singleMedia)return this.resumeCurrentSource();
  this.applyPosition();return this.playSource();
 }
 // Independent transport envelope: never write to the crossfade or EQ gains.
 cancelPauseFade(){
  if(this.singleMedia)return;
  const f=this.pauseFade;if(!f)return;this.pauseFade=null;clearTimeout(f.timer);clearInterval(f.interval);
  try{if(f.gain&&this.context){const at=this.context.currentTime;f.gain.cancelScheduledValues(at);f.gain.setValueAtTime(1,at)}}catch{}
  if(f.native)try{f.audio.volume=this.volume}catch{}
  f.resolve();
 }
 // Native iOS pause has no transport envelope, volume write or timer.
 pauseNative(){this.wantPlay=false;this.cancelGapless();if(this.bufferTail?.pcmOwner){const tail=this.bufferTail;this.repositionIOSMix(tail,tail.position(),false);return}if(!this.preservePreparedMix())this.cancelCrossfade();this.audio.pause();this.syncMediaState();this.emit('update')}
 pause({local=false}={}){
  if(!local&&(this.deviceGate?.('pause')||this.shareGate?.('pause')))return;
  this.cancelResumeAttempt();
  if(this.singleMedia){this.pauseNative();return}
  if(this.pauseFade)return this.pauseFade.promise;
  const audio=this.audio;this.wantPlay=false;this.cancelGapless();
  if(audio.paused||audio.ended||this.loading){this.pauseNative();return}
  const gain=this.context?.state==='running'&&this.graphs.has(audio)?this.pauseGain?.gain:null;
  let resolve;const promise=new Promise(r=>{resolve=r}),start=performance.now();
  const f={audio,gain,native:!gain,factor:1,promise,resolve,timer:0,interval:0};this.pauseFade=f;
  if(gain)try{const at=this.context.currentTime;gain.cancelScheduledValues(at);gain.setValueAtTime(1,at);gain.linearRampToValueAtTime(0,at+.3)}catch{f.gain=null;f.native=true;this.restoreTransport()}
  if(f.native)f.interval=setInterval(()=>{if(this.pauseFade!==f)return;f.factor=Math.max(0,1-(performance.now()-start)/300);try{audio.volume=this.volume*f.factor}catch{}},15);
  f.timer=setTimeout(()=>{
   if(this.pauseFade!==f)return;
   try{if(this.audio===audio){try{if(f.native)audio.volume=0;audio.pause()}catch{}if(!this.preservePreparedMix())this.cancelCrossfade()}}finally{this.cancelPauseFade();this.syncMediaState();this.emit('update')}
  },300);
  this.syncMediaState();return promise;
 }
 toggle(){if(this.deviceGate?.('toggle')||this.shareGate?.('toggle'))return;if(this.pauseFade)return this.resume();if(this.resumeAttempt&&this.resumeAttempt.gen===this.generation&&this.resumeAttempt.audio===this.audio)return this.pause();if(this.bufferTail?.rateMix?this.wantPlay:this.loading?this.wantPlay:!this.audio.paused)return this.pause();return this.resume()}
 seek(t,{native=false,fast=false,mixBoundary=false}={}){
  if(!this.track||!Number.isFinite(t)||this.deviceGate?.('seek',t)||this.shareGate?.('seek',t))return;
  this.cancelResumeAttempt();
  if(this.bufferTail?.pcmOwner){const tail=this.bufferTail;if(!native){clearTimeout(this.nativeSeekTimer);this.nativeSeekUntil=0}this.neural.invalidate();this.cancelGapless();this.seekHoldUntil=mixBoundary?0:Date.now()+1500;this.repositionIOSMix(tail,t,this.wantPlay);if(mixBoundary)this.tickEffects();return}
  if(!native){clearTimeout(this.nativeSeekTimer);this.nativeSeekUntil=0}this.neural.invalidate();this.cancelGapless();if(!this.preservePreparedMix())this.cancelCrossfade();this.fadeFailed='';this.seekHoldUntil=mixBoundary?0:Date.now()+1500;
  const max=this.duration||Infinity;this.pendingPosition=Math.max(0,Math.min(t,max));this.applyPosition();if(!fast)this.syncMediaPosition(true);this.emit('update');if(mixBoundary)this.tickEffects()
 }
 setShuffle(value){if(this.deviceGate?.('shuffle',value))return;this.cancelCrossfade();this.shuffle=!!value;this.shufflePlan=null;this.shuffleHistory=[];this.emit('update')}
 rememberShuffle(next){if(this.shuffle&&this.currentEntryId&&next!==this.currentEntryId){this.shuffleHistory=[...this.shuffleHistory,this.currentEntryId]}}
 entry(t,key=null){return {...t,queueId:typeof key==='string'&&key?key:crypto.randomUUID()}}
 reindex(){this.index=this.queue.findIndex(t=>t.queueId===this.currentEntryId);if(this.index<0&&this.track){this.index=this.queue.findIndex(t=>t.id===this.track.id);this.currentEntryId=this.queue[this.index]?.queueId||null}}
 shuffledIds(){const rows=this.queue.filter(t=>t.queueId!==this.currentEntryId),mix=ids=>{for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}return ids};return [...mix(rows.filter(t=>!t.autoFlow).map(t=>t.queueId)),...mix(rows.filter(t=>t.autoFlow).map(t=>t.queueId))]}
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
  this.cancelCrossfade();const upcoming=this.upcomingTracks(),a=upcoming.findIndex(t=>t.queueId===from),b=upcoming.findIndex(t=>t.queueId===to);
  if(a<0||b<0||a===b)return false;
  const [moved]=upcoming.splice(a,1);upcoming.splice(b,0,moved);
  if(this.shuffle)this.shufflePlan=upcoming.map(t=>t.queueId);
  else{this.queue=[...this.queue.slice(0,this.index+1),...upcoming]}
  this.emit('update');return true;
 }
 removeUpcoming(id){
  if(!id||id===this.currentEntryId)return false;
  const t=this.upcomingTracks().find(t=>t.queueId===id);if(!t)return false;
  this.cancelCrossfade();(this.queueExcluded??=new Set()).add(t.id);
  this.queue=this.queue.filter(t=>t.queueId!==id);if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(key=>key!==id);this.shuffleHistory=this.shuffleHistory.filter(key=>key!==id);this.reindex();this.emit('update');return true;
 }
 isPlayable(t){return !!t&&(!this.canPlayTrack||this.canPlayTrack(t))}
 nextIndex(ended=false,advance=false,{localOnly=false}={}){
  if(!this.queue.length)return -1;
  const available=t=>this.isPlayable(t)&&(!localOnly||this.hasLocalAudio?.(t));
  if(ended&&this.repeatMode()===2&&this.index>=0&&available(this.queue[this.index]))return this.index;
  if(this.shuffle&&this.queue.length>1){
   const indices=new Map(this.queue.map((t,i)=>[t.queueId,i]));
   const find=plan=>{for(const id of plan){const i=indices.get(id);if(available(this.queue[i]))return i}return -1};
   let i=find(this.plan());
   if(i<0&&(!ended||this.repeat===1)){
    if(advance||this.repeat===1){const candidate=this.shuffledIds();if(!localOnly||advance)this.shufflePlan=candidate;i=find(candidate)}
   }
   if(i<0&&this.repeat===1&&available(this.queue[this.index]))return this.index;
   return i;
  }
  const n=this.queue.length;
  for(let step=1;step<=n;step++){const i=this.index+step;if(i>=n&&ended&&!this.repeat)break;const j=(i+n)%n;if(available(this.queue[j]))return j}
  return -1;
 }
 // Queue metadata only: never resolves a URL or creates another audio element.
 upcoming(){if(!this.track)return null;const i=this.nextIndex(true);return i>=0?this.queue[i]||null:null}
 next(ended=false){
  if(this.deviceGate?.(ended?'ended':'next')||this.shareGate?.(ended?'ended':'next'))return;
  if(ended&&!this.repeat&&this.nextIndex(true)<0)this.beforeQueueEnd?.();
  const weak=ended&&this.repeatMode()!==2&&(Date.now()<(this.streamDegradedUntil||0)||/^(?:slow-)?2g$/.test(navigator.connection?.effectiveType||''));
  const local=weak?this.nextIndex(true,false,{localOnly:true}):-1;
  const i=local>=0?local:this.nextIndex(ended,true);
  if(i<0){this.wantPlay=false;this.syncMediaState();this.emit('update');return}
  if(ended&&this.repeatMode()===2&&i===this.index){this.seek(0);return this.resume()}
  return this.load(this.queue[i],null,true,0,true,false,'forward',ended);
 }
 prev(forcePrevious=false){
  if(this.deviceGate?.('prev')||this.shareGate?.('prev'))return;
  if(this.shuffle){
   const byId=new Map(this.queue.map(t=>[t.queueId,t])),history=[...this.shuffleHistory];let previous;
   while(history.length&&!previous){const id=history.pop();if(id!==this.currentEntryId&&this.isPlayable(byId.get(id)))previous=byId.get(id)}
   this.shuffleHistory=history;
   if(previous){const current=this.currentEntryId;this.shufflePlan=[current,...this.plan().filter(id=>id!==current&&id!==previous.queueId)].filter(Boolean);return this.load(previous,null,true,0,true,true)}
   this.seek(0);return;
  }
  if(!forcePrevious&&this.position>3&&this.isPlayable(this.track)){this.seek(0);return}for(let step=1;step<=this.queue.length;step++){const i=(this.index-step+this.queue.length*2)%this.queue.length;if(this.isPlayable(this.queue[i]))return this.load(this.queue[i],null,true,0,true,false,'back')}
 }
 enqueue(t){if(!t||this.deviceGate?.('enqueue',t))return;this.queueExcluded?.delete(t.id);const entry=this.entry(t);if(!this.track){this.restore(t,[entry],0,null,null,entry.queueId);return}this.reindex();const plan=this.shuffle?[...this.plan()]:null;this.queue.splice(this.index+1,0,entry);if(plan)this.shufflePlan=[entry.queueId,...plan];this.emit('update')}
 mediaArtworkSnapshot(){
  const t=this.track;if(!t)return null;
  const fallback=this.mediaTrack?.id===t.id?this.mediaTrack:t;
  const online=!this.offline&&navigator.onLine;
  const src=fallback.cover&&(online||/^(data:image\/|blob:)/i.test(fallback.cover))?fallback.cover:'';
  let artwork;try{artwork=this.resolveMediaArtwork?.(t,fallback)}catch{}
  return {id:t.id,scope:'',title:t.title,artist:t.artist,album:t.album,src,identity:t.coverKey||src,online,...artwork};
 }
 refreshMediaArtwork(options){try{if(navigator.mediaSession&&window.MediaMetadata)this.mediaArtwork.sync(options)}catch{}}
 media(t){if(!navigator.mediaSession)return;this.mediaTrack=t;this.refreshMediaArtwork(t?undefined:{republish:true});if(t)this.bindMediaActions(true);this.syncMediaPosition(true)}
}
