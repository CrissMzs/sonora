import {getAudio} from './database.js';
import {audioURL} from './cloud.js';

export class Player extends EventTarget{
 constructor(){
  super();this.audio=new Audio();this.audio.preload='metadata';this.track=null;this.queue=[];this.index=-1;this.shuffle=false;this.repeat=0;this.offline=false;this.quality='128';this.generation=0;this.url=null;this.pendingPosition=null;this.loading=false;this.wantPlay=false;this.plannedNext=null;this.shufflePlan=null;
  this.audio.addEventListener('ended',()=>this.next(true));
  this.audio.addEventListener('loadedmetadata',()=>this.applyPosition());this.audio.addEventListener('seeked',()=>{if(this.pendingPosition!==null&&Math.abs(this.audio.currentTime-this.pendingPosition)<.5)this.pendingPosition=null});
  for(const event of ['play','pause','timeupdate','loadedmetadata','durationchange','waiting','canplay','seeked'])this.audio.addEventListener(event,()=>this.emit('update'));
  this.audio.addEventListener('error',()=>{if(this.audio.getAttribute('src'))this.emit('problem','No se pudo reproducir este archivo. Comprueba la conexión o la descarga.')});
  if('mediaSession'in navigator){
   const handlers={play:()=>this.resume(),pause:()=>this.pause(),previoustrack:()=>this.prev(),nexttrack:()=>this.next(),seekto:d=>this.seek(d.seekTime),seekbackward:d=>this.seek(this.position-(d.seekOffset||10)),seekforward:d=>this.seek(this.position+(d.seekOffset||10))};
   for(const [k,v] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(k,v)}catch{}
  }
 }
 get position(){return this.pendingPosition!==null?this.pendingPosition:(Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0)}
 get duration(){if(!this.track)return 0;return this.audio.getAttribute('src')&&this.audio.readyState>=1&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:(Number(this.track.duration)||0)}
 emit(name,detail){this.dispatchEvent(new CustomEvent(name,{detail}))}
 release(){this.audio.pause();this.audio.removeAttribute('src');this.audio.load();if(this.url){URL.revokeObjectURL(this.url);this.url=null}}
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
  const gen=++this.generation;this.loading=true;this.wantPlay=autoplay;this.pendingPosition=Math.max(0,Number(position)||0);this.track=track;this.plannedNext=null;
  if(queue){this.queue=[...new Map(queue.map(t=>[t.id,t])).values()];this.shufflePlan=null}else if(this.shufflePlan)this.shufflePlan=this.shufflePlan.filter(id=>id!==track.id);if(!this.queue.some(t=>t.id===track.id))this.queue.push(track);this.index=this.queue.findIndex(t=>t.id===track.id);
  this.sourceQuality='Preparando audio…';this.release();if(record)this.emit('track',track);this.emit('update');
  try{
   const local=await getAudio(track.id);if(gen!==this.generation)return;let src;
   if(local){this.url=URL.createObjectURL(local.blob);src=this.url;this.sourceQuality=(local.quality==='original'?'Original':local.quality+' kbps')+' · Descargado'}
   else{if(this.offline||!navigator.onLine)throw Error('Esta canción no está descargada');const variants=track.sources||{},q=variants['128']?'128':variants.original?'original':Object.keys(variants)[0];if(!q)throw Error('Audio no disponible');src=await audioURL(variants[q]);if(gen!==this.generation)return;this.sourceQuality=(q==='original'?'Original':q+' kbps')+' · Streaming'}
   if(gen!==this.generation)return;this.audio.src=src;this.media(local?.track||track);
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
  this.wantPlay=true;
  if(this.loading)return;
  if(!this.audio.getAttribute('src')||this.audio.error)return this.load(this.track,null,true,this.position,false);
  this.applyPosition();return this.playSource();
 }
 pause(){this.wantPlay=false;this.audio.pause();this.emit('update')}
 toggle(){if(this.loading?this.wantPlay:!this.audio.paused)this.pause();else this.resume()}
 seek(t){
  if(!Number.isFinite(t))return;
  const max=this.duration||Infinity;this.pendingPosition=Math.max(0,Math.min(t,max));this.applyPosition();this.emit('update')
 }
 setShuffle(value){this.shuffle=!!value;this.shufflePlan=null;this.plannedNext=null;this.emit('update')}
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
  this.plannedNext=null;this.emit('update');return true;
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
 next(ended=false){const i=this.nextIndex(ended,true);if(i<0){this.wantPlay=false;this.emit('update');return}if(ended&&this.repeat===2){this.seek(0);this.resume();return}this.load(this.queue[i])}
 prev(){if(this.position>3){this.seek(0);return}if(this.queue.length)this.load(this.queue[(this.index-1+this.queue.length)%this.queue.length])}
 enqueue(t){if(!this.queue.some(x=>x.id===t.id)){this.queue.push(t);if(this.shuffle&&Array.isArray(this.shufflePlan))this.shufflePlan.push(t.id);this.plannedNext=null}this.emit('update')}
 media(t){if(!('mediaSession'in navigator)||!window.MediaMetadata)return;try{navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album,artwork:t.cover?[{src:new URL(t.cover,document.baseURI).href}]:[]})}catch{}}
}
