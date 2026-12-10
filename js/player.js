import {getAudio} from './database.js';
import {audioURL} from './cloud.js';
import {defaultEQ,normalizeEQ,createEQBus,applyEQ} from './equalizer.js';

export class Player extends EventTarget{
 constructor(){
  super();this.audio=new Audio();this.audio.preload='none';this.track=null;this.queue=[];this.index=-1;this.currentEntryId=null;this.shuffle=false;this.repeat=0;this.offline=false;this.quality='128';this.generation=0;this.url=null;this.pendingPosition=null;this.loading=false;this.wantPlay=false;this.shufflePlan=null;this.shuffleHistory=[];this.volume=1;this.context=null;this.graphs=new WeakMap();this.eq=defaultEQ();this.eqBus=null;this.mediaPositionAt=0;this.mediaPositionKey='';
  this.audioSession();this.bindAudio(this.audio);this.bindMediaActions();
  document.addEventListener('visibilitychange',()=>{this.audioSession();this.bindMediaActions();this.syncMediaState();if(!this.audio.paused)this.resumeEQ()});
  window.addEventListener('pageshow',()=>{this.audioSession();this.bindMediaActions();this.syncMediaState()});
 }
 audioSession(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch{}}
 bindMediaActions(){
  const session=navigator.mediaSession;if(!session)return;
  // iOS prioritizes skip-interval controls if those handlers are active.
  // Explicitly unregister them before advertising music-track controls.
  const actions={
   seekbackward:null,seekforward:null,
   play:()=>this.resume(),pause:()=>this.pause(),
   previoustrack:()=>this.prev(true),nexttrack:()=>this.next(),
   seekto:d=>{if(Number.isFinite(d?.seekTime))this.seek(d.seekTime)}
  };
  for(const [name,fn] of Object.entries(actions))try{session.setActionHandler(name,fn)}catch{}
 }
 syncMediaState(){
  const session=navigator.mediaSession;if(!session)return;
  try{session.playbackState=!this.track?'none':this.audio.paused||this.audio.ended?'paused':'playing'}catch{}
  this.syncMediaPosition(true);
 }
 syncMediaPosition(force=false){
  const session=navigator.mediaSession;if(typeof session?.setPositionState!=='function')return;
  try{
   const duration=this.duration,rate=this.audio.playbackRate;
   if(!this.track||!Number.isFinite(duration)||duration<=0){if(force)session.setPositionState();this.mediaPositionKey='';return}
   const position=Math.max(0,Math.min(duration,Number(this.position)||0)),now=Date.now();
   const key=this.currentEntryId+'|'+duration+'|'+rate;
   if(!force&&key===this.mediaPositionKey&&now-this.mediaPositionAt<750)return;
   session.setPositionState({duration,position,playbackRate:Number.isFinite(rate)&&rate>0?rate:1});this.mediaPositionAt=now;this.mediaPositionKey=key;
  }catch{}
 }
 bindAudio(audio){
  audio.addEventListener('ended',()=>{if(audio===this.audio&&this.wantPlay&&!this.loading)this.next(true)});
  audio.addEventListener('loadedmetadata',()=>{if(audio===this.audio){this.applyPosition();this.bindMediaActions();this.syncMediaState()}});
  // applyPosition clears only the seek that was actually applied; a late seeked
  // event from the previous source must not discard a new pending position.
  for(const event of ['play','playing','pause','timeupdate','loadedmetadata','durationchange','waiting','canplay','seeking','seeked','ratechange','ended']){
   audio.addEventListener(event,()=>{if(audio!==this.audio)return;if(event==='playing')this.resumeEQ();if(['play','playing','pause','ended'].includes(event))this.syncMediaState();else this.syncMediaPosition(event!=='timeupdate');this.emit('update',event)});
  }
  audio.addEventListener('error',()=>{if(audio===this.audio&&audio.getAttribute('src')){this.syncMediaState();this.emit('problem','No se pudo reproducir este archivo. Comprueba la conexión o la descarga.')}});
 }
 configure({equalizer=this.eq}={}){this.setEqualizer(equalizer)}
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));try{this.audio.volume=this.volume}catch{}}
 setEqualizer(value,unlock=false){this.eq=normalizeEQ(value);if(this.eqBus&&this.context)applyEQ(this.eqBus,this.eq,this.context);if(unlock)this.unlockProcessing()}
 resumeEQ(){try{if(this.context&&this.context.state!=='running'&&this.context.state!=='closed')void this.context.resume().catch(()=>{})}catch{}}
 unlockProcessing(){
  this.audioSession();
  if(!this.eq.enabled&&!this.graphs.has(this.audio))return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   if(!this.context)this.context=new C({latencyHint:'playback'});
   if(this.eq.enabled&&this.audio.getAttribute('src'))this.graph(this.audio);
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
   const ctx=this.context;if(!this.eqBus)this.eqBus=createEQBus(ctx,this.eq);const source=ctx.createMediaElementSource(audio);source.connect(this.eqBus.input);
   const g={source};this.graphs.set(audio,g);return g;
  }catch{return null}
 }
 get position(){return this.pendingPosition!==null?this.pendingPosition:(Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0)}
 get duration(){if(!this.track)return 0;return this.audio.getAttribute('src')&&this.audio.readyState>=1&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:(Number(this.track.duration)||0)}
 emit(name,detail){this.dispatchEvent(new CustomEvent(name,{detail}))}
 release(){this.audio.pause();this.audio.removeAttribute('src');this.audio.load();if(this.url){URL.revokeObjectURL(this.url);this.url=null}}
 stop(){++this.generation;this.loading=false;this.wantPlay=false;this.track=null;this.queue=[];this.index=-1;this.currentEntryId=null;this.pendingPosition=null;this.shufflePlan=null;this.shuffleHistory=[];this.sourceQuality='';this.release();this.media(null);this.syncMediaState();this.emit('stopped');this.emit('update')}
 suspend(){const pos=this.position;++this.generation;this.loading=false;this.wantPlay=false;this.pendingPosition=pos;this.sourceQuality='En pausa';this.release();this.syncMediaState();this.emit('update')}
 restore(track,queue,position=0,localQuality=null,shufflePlan=null,currentEntryId=null,shuffleHistory=[]){
  if(!track)return;
  ++this.generation;this.loading=false;this.wantPlay=false;this.track=track;this.queue=queue.map(t=>this.entry(t,t.queueId));this.index=this.queue.findIndex(t=>t.queueId===currentEntryId&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id);if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];this.pendingPosition=Math.max(0,Math.min(Number(position)||0,Number(track.duration)||Infinity));const entryIds=new Set(this.queue.map(t=>t.queueId)),legacyIds=new Map(this.queue.map(t=>[t.id,t.queueId]));this.shufflePlan=Array.isArray(shufflePlan)?shufflePlan.map(id=>entryIds.has(id)?id:legacyIds.get(id)).filter(Boolean):null;this.shuffleHistory=Array.isArray(shuffleHistory)?shuffleHistory.filter(id=>entryIds.has(id)):[];const quality=localQuality|| (track.sources?.['128']?'128':track.sources?.original?'original':Object.keys(track.sources||{})[0]);this.sourceQuality=quality?(quality==='original'?'Original':quality+' kbps')+' · '+(localQuality?'Descargado':'Streaming'):'En pausa';this.release();this.media(track);this.syncMediaState();this.emit('update');
 }
 applyPosition(){
  if(this.pendingPosition===null||!this.audio.getAttribute('src')||!Number.isFinite(this.audio.duration)||this.audio.readyState<1)return;
  const t=Math.max(0,Math.min(this.pendingPosition,this.audio.duration));
  try{if(Math.abs(this.audio.currentTime-t)>.015)this.audio.currentTime=t;this.pendingPosition=null;return true}catch{}
 }
 async load(track,queue=null,autoplay=true,position=0,record=true,backward=false){
  if(!track)return;
  this.unlockProcessing();const gen=++this.generation;this.loading=true;this.wantPlay=autoplay;this.pendingPosition=Math.max(0,Number(position)||0);this.track=track;
  if(queue){this.queue=queue.map(t=>this.entry(t));this.shufflePlan=null;this.shuffleHistory=[];this.index=this.queue.findIndex(t=>t.id===track.id)}else{this.index=this.queue.findIndex(t=>t.queueId===(track.queueId||this.currentEntryId)&&t.id===track.id);if(this.index<0)this.index=this.queue.findIndex(t=>t.id===track.id)}if(this.index<0){this.queue.push(this.entry(track));this.index=this.queue.length-1}if(!queue&&!backward)this.rememberShuffle(this.queue[this.index].queueId);this.currentEntryId=this.queue[this.index].queueId;this.track=this.queue[this.index];if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==this.currentEntryId);
  this.sourceQuality='Preparando audio…';this.release();this.media(track);this.syncMediaState();if(record)this.emit('track',track);this.emit('update');
  try{
   const local=await getAudio(track.id);if(gen!==this.generation)return;let src;
   if(local){this.url=URL.createObjectURL(local.blob);src=this.url;this.sourceQuality=(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Audio no disponible');src=await audioURL(variants[q]);if(gen!==this.generation)return;this.sourceQuality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(gen!==this.generation)return;this.audio.crossOrigin='anonymous';this.audio.src=src;if(local?.track)this.media(local.track);
   // Setting currentTime before metadata is supported on many browsers; loadedmetadata retries it on Safari.
   this.applyPosition();this.loading=false;
   if(this.wantPlay)await this.playSource(gen);else this.syncMediaState();
   if(gen===this.generation)this.emit('update');
  }catch(e){if(gen===this.generation){this.loading=false;this.wantPlay=false;this.sourceQuality='En pausa';this.emit('update');this.emit('problem',e.message)}}
 }
 async playSource(gen=this.generation){
  const audio=this.audio;this.audioSession();
  try{if(this.eq.enabled){this.unlockProcessing();this.graph(audio)}await audio.play();if(gen!==this.generation||audio!==this.audio)return;if(!this.wantPlay)audio.pause();this.syncMediaState()}
  catch(e){if(gen===this.generation&&audio===this.audio&&this.wantPlay){this.wantPlay=false;this.emit('problem',e.name==='NotAllowedError'?'Pulsa reproducir para iniciar el audio.':e.message);this.emit('update')}}
 }
 async resume(){
  if(!this.track)return;
  this.wantPlay=true;this.unlockProcessing();
  if(this.loading)return;
  if(!this.audio.getAttribute('src')||this.audio.error)return this.load(this.track,null,true,this.position,false);
  if(this.applyPosition())this.syncMediaPosition(true);return this.playSource();
 }
 pause(){this.wantPlay=false;this.audio.pause();this.syncMediaState();this.emit('update')}
 toggle(){if(this.loading?this.wantPlay:!this.audio.paused)this.pause();else this.resume()}
 seek(t){
  if(!this.track||!Number.isFinite(t))return;
  const max=this.duration||Infinity;this.pendingPosition=Math.max(0,Math.min(t,max));this.applyPosition();this.syncMediaPosition(true);this.emit('update')
 }
 setShuffle(value){this.shuffle=!!value;this.shufflePlan=null;this.shuffleHistory=[];this.emit('update')}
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
  const upcoming=this.upcomingTracks(),a=upcoming.findIndex(t=>t.queueId===from),b=upcoming.findIndex(t=>t.queueId===to);
  if(a<0||b<0||a===b)return false;
  const [moved]=upcoming.splice(a,1);upcoming.splice(b,0,moved);
  if(this.shuffle)this.shufflePlan=upcoming.map(t=>t.queueId);
  else{this.queue=[...this.queue.slice(0,this.index+1),...upcoming]}
  this.emit('update');return true;
 }
 isPlayable(t){return !!t&&(!this.canPlayTrack||this.canPlayTrack(t))}
 nextIndex(ended=false,advance=false){
  if(!this.queue.length)return -1;
  if(ended&&this.repeat===2&&this.index>=0&&this.isPlayable(this.queue[this.index]))return this.index;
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
  const i=this.nextIndex(ended,true);
  if(i<0){this.wantPlay=false;this.syncMediaState();this.emit('update');return}
  if(ended&&this.repeat===2&&i===this.index){this.seek(0);return this.resume()}
  return this.load(this.queue[i]);
 }
 prev(forcePrevious=false){
  if(this.shuffle){
   const byId=new Map(this.queue.map(t=>[t.queueId,t])),history=[...this.shuffleHistory];let previous;
   while(history.length&&!previous){const id=history.pop();if(id!==this.currentEntryId&&this.isPlayable(byId.get(id)))previous=byId.get(id)}
   this.shuffleHistory=history;
   if(previous){const current=this.currentEntryId;this.shufflePlan=[current,...this.plan().filter(id=>id!==current&&id!==previous.queueId)].filter(Boolean);return this.load(previous,null,true,0,true,true)}
   this.seek(0);return;
  }
  if(!forcePrevious&&this.position>3&&this.isPlayable(this.track)){this.seek(0);return}for(let step=1;step<=this.queue.length;step++){const i=(this.index-step+this.queue.length*2)%this.queue.length;if(this.isPlayable(this.queue[i]))return this.load(this.queue[i])}
 }
 enqueue(t){if(!t)return;const entry=this.entry(t);if(!this.track){this.restore(t,[entry],0,null,null,entry.queueId);return}this.reindex();const plan=this.shuffle?[...this.plan()]:null;this.queue.splice(this.index+1,0,entry);if(plan)this.shufflePlan=[entry.queueId,...plan];this.emit('update')}
 media(t){if(!navigator.mediaSession)return;try{if(!t)navigator.mediaSession.metadata=null;else if(window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album,artwork:t.cover&&(!(this.offline||!navigator.onLine)||/^(data:image\/|blob:)/i.test(t.cover))?[{src:new URL(t.cover,document.baseURI).href}]:[]})}catch{}if(t)this.bindMediaActions();this.syncMediaPosition(true)}
}
