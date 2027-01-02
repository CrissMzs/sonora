import './tauri-http.js';
export const nativeIOS=!!globalThis.__TAURI__ && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints>0 || /iPhone|iPad|iPod/.test(navigator.userAgent));
const invoke=(payload)=>globalThis.__TAURI__.core.invoke('plugin:native-audio|execute',{payload});
const b64=bytes=>{let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text)};
const extension=(blob,url)=>({ 'audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/flac':'flac','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/aiff':'aiff','video/mp4':'mp4' }[blob.type.split(';')[0]]||url.match(/\.(mp3|m4a|aac|wav|flac|ogg|mp4|aiff?)(?:\?|$)/i)?.[1]?.toLowerCase()||'mp3');
export class NativeAudio extends EventTarget {
  constructor(owner){
    super();this.owner=owner;this.generation=Date.now()*1000;this._src='';this._position=0;this._clockAt=performance.now();this._actualRate=0;this.duration=NaN;this.paused=true;this.ended=false;this.seeking=false;this.readyState=0;this.error=null;this.preload='metadata';this._volume=1;this._rate=1;this.metadata=null;this.pending=Promise.resolve();this.buffered={length:0,start(){throw RangeError()},end(){throw RangeError()}};
    this.reset();
    this.listen('state',s=>{if(s.generation!==this.generation)return;this.apply(s)});
    this.listen('transport',s=>{if(s.generation===this.generation&&this._src){this.intentRevision++;this.requestedPlay=!s.paused;this.owner.transportChoice=(this.owner.transportChoice||0)+1;this.owner.wantPlay=!s.paused;if(s.paused)this.owner.cancelPlaybackRecovery?.();this.owner.emit?.('update')}});
    this.listen('remote',s=>{if(s.generation===this.generation&&this._src){if(s.action==='next')this.owner.next();if(s.action==='prev')this.owner.prev(true)}});
    this.timer=setInterval(()=>{if(!this._src||this.polling||document.hidden&&this.paused)return;this.polling=true;const gen=this.generation;this.command('snapshot',{},gen).catch(()=>{}).finally(()=>{this.polling=false})},500);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&this._src)this.command('snapshot').catch(()=>{})});
  }
  listen(event,fn){globalThis.noiseNativeListen?.('native-audio',event,fn).catch(console.warn)}
  emit(name){this.dispatchEvent(new Event(name))}
  get src(){return this._src}
  set src(value){const src=String(value||'');this.reset();this._src=src;if(!src)return;const gen=this.generation;this.pending=this.pending.then(()=>this.prepare(src,gen));this.pending.catch(e=>{if(gen===this.generation){this.error={code:2,message:String(e)};this.emit('error')}})}
  getAttribute(name){return name==='src'&&this._src?this._src:null}
  removeAttribute(name){if(name==='src')this.reset()}
  load(){}
  reset(){
    this.generation++;this.intentRevision=0;this.requestedPlay=false;this.seekRequest=0;this.pendingSeek=null;this.lastSequence=-1;this.waiting=false;this.interrupted=false;this.staged=null;this.activeEntry=null;this._src='';this._position=0;this._clockAt=performance.now();this._actualRate=0;this.duration=NaN;this.paused=true;this.ended=false;this.seeking=false;this.readyState=0;this.error=null;
    this.pending=this.command('reset',{},this.generation);this.pending.catch(()=>{});
  }
  async command(op,extra={},gen=this.generation){const s=await invoke({op,generation:gen,...extra});if(gen===this.generation)this.apply(s);return s}
  async prepare(src,gen){
    if(gen!==this.generation)return;
    if(/^https:\/\//i.test(src))await this.command('load',{url:src},gen);
    else {
      const r=await fetch(src);if(!r.ok)throw Error('No se pudo leer el audio local');const blob=await r.blob();
      if(gen!==this.generation)return;
      await this.command('begin',{extensionHint:extension(blob,src)},gen);
      for(let i=0;i<blob.size;i+=256*1024){if(gen!==this.generation)return;const bytes=new Uint8Array(await blob.slice(i,i+256*1024).arrayBuffer());if(gen!==this.generation)return;await this.command('chunk',{bytes:b64(bytes)},gen)}
      if(gen!==this.generation)return;await this.command('finish',{},gen);
    }
    if(gen!==this.generation)return;
    if(this.metadata)void this.command('metadata',this.metadata,gen).catch(()=>{});
    await this.command('volume',{value:this._volume},gen);
    await this.command('rate',{value:this._rate},gen);
  }
  async stageNext(item,src){
    const gen=this.generation,entry=item.key+'|'+Date.now(),stage={item,src,entry};
    this.staged=stage;
    const valid=()=>gen===this.generation&&this.staged===stage&&this.owner.gaplessPending===item;
    const meta={entry,title:item.metadata?.title||item.track.title,artist:item.metadata?.artist||item.track.artist,album:item.metadata?.album||item.track.album};
    if(!valid())return;
    if(!item.blob){await this.command('queueLoad',{...meta,url:src},gen);return}
    const blob=item.blob;
    await this.command('queueBegin',{...meta,extensionHint:extension(blob,src)},gen);
    for(let i=0;i<blob.size;i+=256*1024){
      if(!valid())return;const bytes=new Uint8Array(await blob.slice(i,i+256*1024).arrayBuffer());
      if(!valid())return;await this.command('queueChunk',{entry,bytes:b64(bytes)},gen);
    }
    if(valid())await this.command('queueFinish',{entry},gen);
  }
  cancelStage(item){
    const stage=this.staged;if(!stage||stage.item!==item)return;
    this.staged=null;void this.command('queueCancel',{entry:stage.entry}).catch(()=>{});
  }
  apply(s){
    if(!s||s.generation!==this.generation||!this._src)return;
    if(Number.isFinite(s.sequence)){if(s.sequence<=this.lastSequence)return;this.lastSequence=s.sequence}
    let advanced=false,stageToAccept=null;
    if(s.entry&&s.entry!==this.activeEntry){
      const stage=this.staged;this.activeEntry=s.entry;
      if(stage?.entry===s.entry){
        this.staged=null;this._src=stage.src;
        stageToAccept=stage.item;
      }else{const next=this.owner.upcoming?.();if(next)void this.owner.load(next,null,this.owner.wantPlay,0);else this.pause();return}
    }

    const old={paused:this.paused,ended:this.ended,ready:this.readyState,duration:this.duration,seeking:this.seeking,error:this.error,position:this._position,waiting:this.waiting};
    this._position=this.pendingSeek?.target??s.position;this._clockAt=performance.now();this._actualRate=s.rate||0;this.duration=s.duration||NaN;this.paused=s.paused;this.ended=s.ended;this.readyState=s.ready;this.seeking=!!this.pendingSeek||s.seeking;this.waiting=!!s.waiting;this.interrupted=!!s.interrupted;this.error=s.error?{code:s.error}:null;
    if(stageToAccept){advanced=this.owner.acceptNativeGapless(stageToAccept);if(!advanced){const next=this.owner.upcoming?.();if(next)void this.owner.load(next,null,this.owner.wantPlay,0);else this.pause();return}}
    if((advanced||old.ready<1)&&this.readyState>=1){this.emit('loadedmetadata');this.emit('canplay')}
    if(Number.isFinite(this.duration)&&old.duration!==this.duration)this.emit('durationchange');
    if(old.seeking&&!this.seeking)this.emit('seeked');
    if(!old.waiting&&this.waiting)this.emit('waiting');if(old.waiting&&!this.waiting&&!this.paused&&!this.ended)this.emit('canplay');
    if(old.paused!==this.paused){this.emit(this.paused?'pause':'play');if(!this.paused)this.emit('playing')}
    if(!old.ended&&this.ended)this.emit('ended');
    if(!old.error&&this.error)this.emit('error');
    if(advanced||old.position!==this._position||old.paused!==this.paused)this.emit('timeupdate');
  }
  async play(){
    const gen=this.generation,revision=++this.intentRevision;this.requestedPlay=true;
    await this.pending;
    if(gen!==this.generation||!this._src)throw new DOMException('Fuente cancelada','AbortError');
    if(revision!==this.intentRevision||!this.requestedPlay)return;
    await this.command('play',{},gen);
  }
  pause(){
    const gen=this.generation,revision=++this.intentRevision;this.requestedPlay=false;
    if(!this._src)return;
    this.pending.then(()=>{if(gen===this.generation&&revision===this.intentRevision&&!this.requestedPlay)return this.command('pause',{},gen)}).catch(()=>{})
  }
  async pauseForWebAudio(){const gen=this.generation,revision=++this.intentRevision;this.requestedPlay=false;await this.pending.catch(()=>{});if(gen===this.generation&&revision===this.intentRevision)await this.command('webAudio',{},gen).catch(()=>{});}
  get currentTime(){const delta=!this.paused&&!this.ended&&!this.seeking&&this.readyState>=2?Math.min(0.8,Math.max(0,(performance.now()-this._clockAt)/1000))*this._actualRate:0;return Math.min(Number.isFinite(this.duration)?this.duration:Infinity,this._position+delta)}
  set currentTime(t){
    if(!Number.isFinite(t))return;
    const gen=this.generation,revision=++this.seekRequest,target=Math.max(0,t);this.pendingSeek={revision,target};this._position=target;this._clockAt=performance.now();this.seeking=true;this.emit('seeking');
    this.pending.then(()=>{if(gen!==this.generation||revision!==this.seekRequest)return;this.pendingSeek=null;return this.command('seek',{value:target},gen)}).catch(()=>{if(gen===this.generation&&revision===this.seekRequest){this.pendingSeek=null;this.seeking=false;this.emit('seeked')}});
  }
  get volume(){return this._volume}
  set volume(v){this._volume=v;if(this._src){const gen=this.generation;this.pending.then(()=>{if(gen===this.generation)return this.command('volume',{value:v},gen)}).catch(()=>{})}}
  get playbackRate(){return this._rate}
  set playbackRate(v){this._rate=v;if(this._src){const gen=this.generation;this.pending.then(()=>{if(gen===this.generation)return this.command('rate',{value:v},gen)}).catch(()=>{})}}
  publish(metadata){this.metadata=metadata?{title:metadata.title,artist:metadata.artist,album:metadata.album,artwork:metadata.artwork?.find(a=>a.src.startsWith('data:'))?.src}:null;const gen=this.generation;if(this._src&&this.metadata)this.pending.then(()=>{if(gen===this.generation)return this.command('metadata',this.metadata,gen)}).catch(()=>{});return true}
}
