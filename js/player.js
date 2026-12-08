import {getAudio} from './database.js';
import {audioURL} from './cloud.js';

export class Player extends EventTarget{
 constructor(){
  super();this.audio=new Audio();this.audio.preload='metadata';this.track=null;this.queue=[];this.index=-1;this.shuffle=false;this.repeat=0;this.offline=false;this.quality='128';this.generation=0;this.url=null;this.pendingPosition=null;this.loading=false;this.wantPlay=false;this.plannedNext=null;this.shufflePlan=null;this.gapless=true;this.crossfade=0;this.normalize=false;this.volume=1;this.prepared=null;this.fade=null;this.context=null;this.graphs=new WeakMap();this.transitionSerial=0;this.preloadRetryAt=0;
  this.bindAudio(this.audio);
  if('mediaSession'in navigator){
   const handlers={play:()=>this.resume(),pause:()=>this.pause(),previoustrack:()=>this.prev(),nexttrack:()=>this.next(),seekto:d=>this.seek(d.seekTime),seekbackward:d=>this.seek(this.position-(d.seekOffset||10)),seekforward:d=>this.seek(this.position+(d.seekOffset||10))};
   for(const [k,v] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(k,v)}catch{}
  }
 }
 bindAudio(audio){
  audio.addEventListener('ended',()=>{if(audio===this.audio)this.next(true)});
  audio.addEventListener('loadedmetadata',()=>{if(audio===this.audio)this.applyPosition()});
  audio.addEventListener('seeked',()=>{if(audio===this.audio&&this.pendingPosition!==null&&Math.abs(audio.currentTime-this.pendingPosition)<.5)this.pendingPosition=null});
  for(const event of ['play','pause','timeupdate','loadedmetadata','durationchange','waiting','canplay','seeked']){
   audio.addEventListener(event,()=>{if(audio!==this.audio)return;if(event==='timeupdate'){this.updateNormalization();this.tickTransition()}this.emit('update')});
  }
  audio.addEventListener('error',()=>{if(audio===this.audio&&audio.getAttribute('src'))this.emit('problem','No se pudo reproducir este archivo. Comprueba la conexión o la descarga.')});
 }
 configure({gapless=this.gapless,crossfade=this.crossfade,normalize=this.normalize}={}){
  this.gapless=!!gapless;this.crossfade=Math.max(0,Math.min(12,Number(crossfade)||0));this.normalize=!!normalize;
  if(!this.gapless)this.cancelPrepared();
  else if(this.fade)this.cancelPrepared();
  if(!this.normalize){for(const audio of [this.audio,this.prepared?.audio]){const g=audio&&this.graphs.get(audio);if(g){g.level=1;g.normal.gain.setTargetAtTime(1,this.context.currentTime,.2)}}}
 }
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));for(const a of [this.audio,this.prepared?.audio])if(a)try{a.volume=this.volume}catch{}}
 unlockProcessing(){
  if(!this.normalize&&!(this.gapless&&this.crossfade>0))return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C();
   // Resume inside the user gesture; Safari may otherwise refuse audio mixing.
   if(this.context.state!=='running')void this.context.resume().catch(()=>{});
  }catch{}
 }
 graph(audio){
  if(!this.context||this.context.state!=='running')return null;
  if(this.graphs.has(audio))return this.graphs.get(audio);
  try{
   const ctx=this.context,source=ctx.createMediaElementSource(audio),analyser=ctx.createAnalyser(),normal=ctx.createGain(),mix=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
   analyser.fftSize=2048;limiter.threshold.value=-2;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.15;
   source.connect(analyser);analyser.connect(normal);normal.connect(mix);mix.connect(limiter);limiter.connect(ctx.destination);
   const g={source,analyser,normal,mix,limiter,samples:new Float32Array(analyser.fftSize),level:1};this.graphs.set(audio,g);return g;
  }catch{return null}
 }
 gain(audio,value,seconds=.035){const g=this.graphs.get(audio);if(g&&this.context){const at=this.context.currentTime;g.mix.gain.cancelScheduledValues(at);g.mix.gain.setTargetAtTime(value,at,seconds)}}
 updateNormalization(){
  if(!this.normalize||this.audio.paused||!this.context||this.context.state!=='running')return;
  const g=this.graph(this.audio);if(!g)return;
  g.analyser.getFloatTimeDomainData(g.samples);let power=0;for(const v of g.samples)power+=v*v;
  const rms=Math.sqrt(power/g.samples.length);if(rms<.015)return;
  // Smoothed RMS correction with bounded gain and peak limiting; not an EBU LUFS scan.
  const target=Math.max(.45,Math.min(1.65,.125/rms));g.level=g.level*.93+target*.07;g.normal.gain.setTargetAtTime(g.level,this.context.currentTime,.35);
 }
 disposeAudio(audio,url){
  if(!audio)return;audio.pause();audio.removeAttribute('src');audio.load();
  const g=this.graphs.get(audio);if(g){for(const n of [g.source,g.analyser,g.normal,g.mix,g.limiter])try{n.disconnect()}catch{}this.graphs.delete(audio)}
  if(url)URL.revokeObjectURL(url);
 }
 cancelPrepared(){
  ++this.transitionSerial;const p=this.prepared;this.prepared=null;this.fade=null;
  if(p)this.disposeAudio(p.audio,p.url);this.gain(this.audio,1);
 }
 async sourceFor(track){
  const local=await getAudio(track.id);if(local)return {src:URL.createObjectURL(local.blob),local:true,quality:local.quality,track:local.track};
  if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');
  const v=track.sources||{},q=v['128']?'128':v.original?'original':Object.keys(v)[0];if(!q)throw Error('Audio no disponible');
  return {src:await audioURL(v[q]),local:false,quality:q,track};
 }
 async prepare(track){
  if(this.prepared||!track||track.id===this.track?.id||!this.gapless)return;
  const serial=++this.transitionSerial,gen=this.generation,audio=new Audio();audio.preload='auto';audio.crossOrigin='anonymous';try{audio.volume=this.volume}catch{}
  const p={id:track.id,track,audio,url:null,source:null,ready:false,starting:false};this.prepared=p;
  try{
   const source=await this.sourceFor(track);
   if(serial!==this.transitionSerial||gen!==this.generation||this.prepared!==p){if(source.local)URL.revokeObjectURL(source.src);return}
   p.source=source;p.url=source.local?source.src:null;audio.src=source.src;audio.load();p.ready=true;
   audio.addEventListener('error',()=>{if(this.prepared===p){this.preloadRetryAt=Date.now()+10000;this.cancelPrepared()}},{once:true});
  }catch{if(this.prepared===p){this.preloadRetryAt=Date.now()+10000;this.cancelPrepared()}}
 }
 tickTransition(){
  if(!this.gapless||!this.wantPlay||this.audio.paused||this.loading||this.repeat===2)return;
  const remaining=this.duration-this.position;if(!Number.isFinite(remaining)||remaining<0)return;
  const next=this.upcoming();
  if(this.prepared&&this.prepared.id!==next?.id)this.cancelPrepared();
  if(!next||next.id===this.track?.id)return;
  if(remaining<=Math.max(15,this.crossfade+8)&&!this.prepared&&Date.now()>=this.preloadRetryAt)void this.prepare(next);
  const p=this.prepared;if(!p||!p.ready||p.starting||this.fade||this.crossfade<=0||remaining>this.crossfade||remaining<.15||p.audio.readyState<2)return;
  // Only overlap when a working Web Audio mixer exists. Native playback stays the fallback.
  const old=this.graph(this.audio),incoming=this.graph(p.audio);if(!old||!incoming)return;
  p.starting=true;incoming.mix.gain.cancelScheduledValues(this.context.currentTime);incoming.mix.gain.setValueAtTime(0,this.context.currentTime);
  const gen=this.generation;void p.audio.play().then(()=>{
   if(this.prepared!==p||gen!==this.generation||!this.wantPlay||this.audio.paused){if(this.prepared===p)this.cancelPrepared();return}
   const duration=Math.max(.1,this.duration-this.position);this.fade={p};
   const at=this.context.currentTime;for(const [g,end] of [[old,0],[incoming,1]]){g.mix.gain.cancelScheduledValues(at);g.mix.gain.setValueAtTime(g===old?1:0,at);g.mix.gain.linearRampToValueAtTime(end,at+duration)}
  }).catch(()=>{if(this.prepared===p){p.starting=false;this.gain(p.audio,1)}});
 }
 promote(p,index){
  const old=this.audio,oldUrl=this.url;this.prepared=null;this.fade=null;++this.transitionSerial;++this.generation;
  this.emit('beforeaudiochange');this.audio=p.audio;this.url=p.url;this.track=p.track;this.index=index;this.pendingPosition=null;this.loading=false;this.wantPlay=true;
  if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==p.id);
  this.sourceQuality=(p.source.quality==='original'?'Original':p.source.quality+' kbps')+' · '+(p.source.local?'Descargado':'Streaming');
  this.bindAudio(this.audio);this.emit('audiochange',this.audio);this.disposeAudio(old,oldUrl);this.gain(this.audio,1);this.media(p.source.track||p.track);this.emit('track',p.track);this.emit('update');
  if(this.audio.paused)void this.playSource();
 }
 get position(){return this.pendingPosition!==null?this.pendingPosition:(Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0)}
 get duration(){if(!this.track)return 0;return this.audio.getAttribute('src')&&this.audio.readyState>=1&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:(Number(this.track.duration)||0)}
 emit(name,detail){this.dispatchEvent(new CustomEvent(name,{detail}))}
 release(){this.cancelPrepared();this.audio.pause();this.audio.removeAttribute('src');this.audio.load();if(this.url){URL.revokeObjectURL(this.url);this.url=null}}
 stop(){++this.generation;this.loading=false;this.wantPlay=false;this.track=null;this.index=-1;this.pendingPosition=null;this.plannedNext=null;this.shufflePlan=null;this.sourceQuality='';this.release();this.emit('stopped');this.emit('update')}
 suspend(){const pos=this.position;++this.generation;this.loading=false;this.wantPlay=false;this.pendingPosition=pos;this.sourceQuality='En pausa';this.release();this.emit('update')}
 restore(track,queue,position=0,localQuality=null,shufflePlan=null){
  if(!track)return;
  ++this.generation;this.loading=false;this.wantPlay=false;this.track=track;this.queue=[...queue];if(!this.queue.some(t=>t.id===track.id))this.queue.push(track);this.index=this.queue.findIndex(t=>t.id===track.id);this.pendingPosition=Math.max(0,Math.min(Number(position)||0,Number(track.duration)||Infinity));this.plannedNext=null;this.shufflePlan=Array.isArray(shufflePlan)?shufflePlan.filter(id=>typeof id==='string'&&id!==track.id&&this.queue.some(t=>t.id===id)):null;const quality=localQuality|| (track.sources?.['128']?'128':track.sources?.original?'original':Object.keys(track.sources||{})[0]);this.sourceQuality=quality?(quality==='original'?'Original':quality+' kbps')+' · '+(localQuality?'Descargado':'Streaming'):'En pausa';this.release();this.media(track);this.emit('update');
 }
 applyPosition(){
  if(this.pendingPosition===null||!this.audio.getAttribute('src')||!Number.isFinite(this.audio.duration)||this.audio.readyState<1)return;
  const t=Math.max(0,Math.min(this.pendingPosition,this.audio.duration));
  try{this.audio.currentTime=t;if(Math.abs(this.audio.currentTime-t)<.3)this.pendingPosition=null}catch{}
 }
 async load(track,queue=null,autoplay=true,position=0,record=true){
  if(!track)return;
  this.unlockProcessing();const gen=++this.generation;this.loading=true;this.wantPlay=autoplay;this.pendingPosition=Math.max(0,Number(position)||0);this.track=track;this.plannedNext=null;
  if(queue){this.queue=[...new Map(queue.map(t=>[t.id,t])).values()];this.shufflePlan=null}else if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==track.id);if(!this.queue.some(t=>t.id===track.id))this.queue.push(track);this.index=this.queue.findIndex(t=>t.id===track.id);
  this.sourceQuality='Preparando audio…';this.preloadRetryAt=0;this.release();if(record)this.emit('track',track);this.emit('update');
  try{
   const local=await getAudio(track.id);if(gen!==this.generation)return;let src;
   if(local){this.url=URL.createObjectURL(local.blob);src=this.url;this.sourceQuality=(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Audio no disponible');src=await audioURL(variants[q]);if(gen!==this.generation)return;this.sourceQuality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(gen!==this.generation)return;this.audio.crossOrigin='anonymous';this.audio.src=src;this.media(local?.track||track);
   // Setting currentTime before metadata is supported on many browsers; loadedmetadata retries it on Safari.
   this.applyPosition();this.loading=false;
   if(this.wantPlay)await this.playSource(gen);
   if(gen===this.generation)this.emit('update');
  }catch(e){if(gen===this.generation){this.loading=false;this.wantPlay=false;this.sourceQuality='En pausa';this.emit('update');this.emit('problem',e.message)}}
 }
 async playSource(gen=this.generation){
  try{await this.audio.play();if(gen!==this.generation)return;if(!this.wantPlay)this.audio.pause()}
  catch(e){if(gen===this.generation&&this.wantPlay){this.wantPlay=false;this.emit('problem',e.name==='NotAllowedError'?'Pulsa reproducir para iniciar el audio.':e.message);this.emit('update')}}
 }
 async resume(){
  if(!this.track)return;
  this.wantPlay=true;this.unlockProcessing();
  if(this.loading)return;
  if(!this.audio.getAttribute('src')||this.audio.error)return this.load(this.track,null,true,this.position,false);
  this.applyPosition();return this.playSource();
 }
 pause(){this.wantPlay=false;this.loading=false;this.cancelPrepared();this.audio.pause();this.emit('update')}
 toggle(){if(this.loading?this.wantPlay:!this.audio.paused)this.pause();else this.resume()}
 seek(t){
  if(!Number.isFinite(t))return;
  this.cancelPrepared();const max=this.duration||Infinity;this.pendingPosition=Math.max(0,Math.min(t,max));this.applyPosition();this.emit('update')
 }
 setShuffle(value){this.cancelPrepared();this.shuffle=!!value;this.shufflePlan=null;this.plannedNext=null;this.emit('update')}
 shuffledIds(){const ids=this.queue.filter(t=>t.id!==this.track?.id).map(t=>t.id);for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}return ids}
 plan(){
  if(!this.shuffle)return [];
  if(!Array.isArray(this.shufflePlan))this.shufflePlan=this.shuffledIds();
  this.shufflePlan=[...new Set(this.shufflePlan)].filter(id=>id!==this.track?.id&&this.queue.some(t=>t.id===id));
  return this.shufflePlan;
 }
 upcomingTracks(){
  if(!this.track)return [];
  if(this.shuffle)return this.plan().map(id=>this.queue.find(t=>t.id===id)).filter(Boolean);
  return this.queue.slice(Math.max(0,this.index+1));
 }
 moveUpcoming(from,to){
  const upcoming=this.upcomingTracks(),a=upcoming.findIndex(t=>t.id===from),b=upcoming.findIndex(t=>t.id===to);
  if(a<0||b<0||a===b)return false;
  const [moved]=upcoming.splice(a,1);upcoming.splice(b,0,moved);
  if(this.shuffle)this.shufflePlan=upcoming.map(t=>t.id);
  else{this.queue=[...this.queue.slice(0,this.index+1),...upcoming]}
  this.cancelPrepared();this.plannedNext=null;this.emit('update');return true;
 }
 nextIndex(ended=false,advance=false){
  if(!this.queue.length)return -1;
  if(ended&&this.repeat===2&&this.index>=0)return this.index;
  if(this.shuffle&&this.queue.length>1){
   let plan=this.plan();
   if(!plan.length&&(!ended||this.repeat===1)){
    if(advance)this.shufflePlan=plan=this.shuffledIds();
    else if(this.repeat===1)this.shufflePlan=plan=this.shuffledIds();
   }
   return plan.length?this.queue.findIndex(t=>t.id===plan[0]):-1;
  }
  const i=this.index+1;return i<this.queue.length?i:ended&&!this.repeat?-1:0;
 }
 upcoming(){const i=this.nextIndex(true);return i>=0?this.queue[i]:null}
 next(ended=false){const i=this.nextIndex(ended,true);if(i<0){this.wantPlay=false;this.cancelPrepared();this.emit('update');return}if(ended&&this.repeat===2){this.seek(0);this.resume();return}const p=this.prepared;if(ended&&this.gapless&&p?.ready&&p.id===this.queue[i].id&&p.audio.readyState>=2){if(!p.audio.paused){this.promote(p,i);return}const gen=this.generation;this.loading=true;this.emit('update');void p.audio.play().then(()=>{if(gen===this.generation&&this.prepared===p&&this.wantPlay)this.promote(p,i)}).catch(()=>{if(gen===this.generation&&this.prepared===p&&this.wantPlay)this.load(this.queue[i])});return}this.load(this.queue[i])}
 prev(){if(this.position>3){this.seek(0);return}if(this.queue.length)this.load(this.queue[(this.index-1+this.queue.length)%this.queue.length])}
 enqueue(t){if(!this.queue.some(x=>x.id===t.id)){this.queue.push(t);if(this.shuffle&&Array.isArray(this.shufflePlan))this.shufflePlan.push(t.id);this.plannedNext=null}this.emit('update')}
 media(t){if(!('mediaSession'in navigator)||!window.MediaMetadata)return;try{navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album,artwork:t.cover?[{src:new URL(t.cover,document.baseURI).href}]:[]})}catch{}}
}
