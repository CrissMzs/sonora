// Account-scoped audio owner. Only transport changes and lease renewals use RPC.
export const DEVICE_LEASE_MS=90000, DEVICE_HEARTBEAT_MS=30000;
export function devicePosition(s,serverMs,received,now=Date.now()){
 const p=s?.state||{};return Math.max(0,Math.min(Number(p.duration)||Infinity,(Number(p.position)||0)+(p.playing?Math.max(0,serverMs-(s.updated_ms||serverMs)+now-received)/1000:0)))
}
const DEVICE_ID_KEY='noise.device.control.id';
const validDeviceId=id=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||'');
// Installation identity survives closing an iOS PWA. Migrate the previous
// session ID when available so an upgrade does not create a second device.
export function installDeviceId(storage=globalThis.localStorage,legacy=globalThis.sessionStorage,random=()=>crypto.randomUUID()){
 try{let id=storage.getItem(DEVICE_ID_KEY);if(validDeviceId(id))return id;id=legacy?.getItem(DEVICE_ID_KEY);if(!validDeviceId(id))id=random();storage.setItem(DEVICE_ID_KEY,id);return id}catch{try{let id=legacy?.getItem(DEVICE_ID_KEY);if(!validDeviceId(id)){id=random();legacy?.setItem(DEVICE_ID_KEY,id)}return id}catch{return random()}}
}
// Concurrent tabs sharing the same storage are separate players. Keep the
// installation identity for one live document; a second gets its own ID.
function reserveIdentity(stable,locks=globalThis.navigator?.locks){
 if(!locks?.request)return Promise.resolve(stable);
 return new Promise(resolve=>{try{void locks.request('noise-playback-installation:'+stable,{ifAvailable:true},lock=>{if(!lock){resolve(crypto.randomUUID());return}resolve(stable);return new Promise(()=>{})}).catch(()=>resolve(stable))}catch{resolve(stable)}})
}
export function createDeviceControl({config,account,token,allowed,player,track,label,realtime=()=>false,onChange=()=>{},onNotice=()=>{},onRemote=()=>{},id=null}){
 const identityReady=id?Promise.resolve(id):reserveIdentity(installDeviceId());
 const identity=identityReady.then(value=>{id=value;return value});
 let uid=null,session=null,serverMs=0,received=0,epoch=0,lease=0,timer=0,signalTimer=0,flight=Promise.resolve(),syncing=false,claiming=null,executing=false,internal=0,last=null,lastRenew=0,remoteEntry='',remoteKey='',commands=new Set(),remoteWas=false,ready=false,lastAccess=null,exiting=false,claimRetryAt=0;
 const permitted=()=>!exiting&&!!account()?.id&&allowed(),owns=()=>!!id&&session?.device===id,remote=()=>permitted()&&!!session&&session.device!==id&&Date.now()<lease;
 const info=()=>({remote:remote(),owner:owns(),device:session?.device||null,label:session?.label||'',playing:remote()&&!!session.state?.playing,position:devicePosition(session,serverMs,received),duration:Number(session?.state?.duration)||0});
 function run(fn){internal++;try{return fn()}finally{internal--}}
 function clear(){epoch++;clearTimeout(timer);clearTimeout(signalTimer);timer=signalTimer=0;session=null;last=null;lease=0;lastRenew=0;remoteEntry=remoteKey='';claiming=null;syncing=false;commands.clear();flight=Promise.resolve();remoteWas=false;ready=false;lastAccess=null;exiting=false;claimRetryAt=0;uid=account()?.id||null}
 function ensure(){if(uid!==account()?.id)clear();return permitted()}
 function request(action,args={}){
  const g=epoch,who=uid;
  const work=async()=>{await identity;if(g!==epoch||!permitted()||who!==account()?.id)throw Error('Sesión no disponible');
   const send=jwt=>fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_device_control',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p_device:id,...args}),signal:AbortSignal.timeout(10000)});
   let jwt=await token();if(g!==epoch||!permitted())throw Error('Sesión no disponible');lastAccess=jwt;let r=await send(jwt);if(r.status===401){jwt=await token(jwt);if(g!==epoch||!permitted())throw Error('Sesión no disponible');lastAccess=jwt;r=await send(jwt)}
   if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.message||'Control remoto no disponible')}
   const d=await r.json();if(g!==epoch||who!==account()?.id||exiting)throw Error('La sesión cambió');merge(d);return d
  };const p=flight.then(work,work);flight=p.catch(()=>{});return p
 }
 function schedule(){
  clearTimeout(timer);timer=0;if(!permitted())return;
  const remaining=lease-Date.now();const pendingLocal=player.wantPlay&&!remote()&&(!owns()||remaining<=0);const delay=pendingLocal?Math.max(3000,claimRetryAt-Date.now()):owns()?remaining<=0?5000:Math.min(DEVICE_HEARTBEAT_MS,Math.max(500,remaining)):remote()?Math.min(realtime()?60000:30000,Math.max(500,remaining+50)):session?15000:120000;
  timer=setTimeout(()=>{timer=0;if(!ensure())return;
   if(owns()&&player.wantPlay&&Date.now()<lease){void publish(true)}else if(player.wantPlay&&!remote())void claimLocal();else void sync();
  },delay)
 }
 function merge(d){
  ready=true;const old=session,wasOwner=owns();session=d.session||null;serverMs=Number(d.server_ms)||Date.now();received=Date.now();lease=session?received+Math.max(0,Number(session.expires_ms)-serverMs):0;
  const isRemote=remote();
  if(isRemote){
   if(!remoteWas){remoteWas=true;run(()=>{onRemote();if(wasOwner||player.loading)player.suspend();else player.pause()})}
   const s=session.state||{},key=(s.track||'')+'|'+(s.entry||'');
   if(s.track&&key!==remoteKey){const t=track(s.track);if(t){remoteKey=key;run(()=>player.restore(t,[t],devicePosition(session,serverMs,received),null,null,s.entry||null))}}
  }else{remoteWas=false;remoteKey='';if(wasOwner&&session&&!owns()&&(player.wantPlay||player.loading)){run(()=>player.suspend())}}
  if(owns()&&Array.isArray(session.commands)&&session.commands.length)queueMicrotask(()=>void execute());
  if(old?.device!==session?.device||old?.state?.track!==session?.state?.track||old?.state?.entry!==session?.state?.entry||old?.state?.playing!==session?.state?.playing||isRemote)onChange();
  schedule()
 }
 function transport(){return {track:player.track?.id||null,entry:player.currentEntryId||null,position:Math.min(86400,Math.max(0,Number(player.position)||0)),duration:Math.min(86400,Math.max(0,Number(player.duration)||0)),playing:!!(player.track&&player.wantPlay&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended)&&!player.loading)}}
 let publishing=false,again=false;
 async function publish(heartbeat=false){if(!ensure()||!owns())return;if(publishing){again=true;return}publishing=true;
  const state=transport();last={...state,at:Date.now()};lastRenew=Date.now();
  try{await request(heartbeat?'heartbeat':'publish',{p_state:state})}catch(e){last=null;if(Date.now()>=lease){void sync()}schedule()}
  finally{publishing=false;if(again){again=false;observe()}}
 }
 function observe(seek=false){if(internal||!ensure()||!owns())return;
  const n=transport(),now=Date.now();if(player.loading)return;
  const expected=last?last.position+(last.playing?(now-last.at)/1000:0):0;
  if(!last||n.track!==last.track||n.entry!==last.entry||n.playing!==last.playing||Math.abs(n.duration-last.duration)>1||seek&&Math.abs(n.position-expected)>.5)void publish();
  else if(n.playing&&now-lastRenew>=DEVICE_HEARTBEAT_MS)void publish(true)
 }
 let queueTransfer=null;
 async function takeover(expectedDevice){
 if(!ensure())throw Error('Conéctate para cambiar de dispositivo');
 const before=player.track,position=remote()?devicePosition(session,serverMs,received):player.position;
 player.unlockProcessing?.();
 const data=await request('takeover',{p_label:label(),p_command:{device:expectedDevice||null}});
 if(!owns())throw Error('No se pudo transferir la reproducción');
 const state=data.session?.state||{},t=state.track?track(state.track):before;
 if(!t){onChange();return false}
 const pos=state.track?Number(state.position)||0:Number(position)||0;
 const start=Number(t.duration)>0&&pos>=Number(t.duration)-.25?0:pos;
 if(queueTransfer&&await queueTransfer(t,start))await player.resume();else await player.load(t,[t],true,start,false);
 observe(true);return !!player.wantPlay
 }
 async function sync(){if(!ensure()||syncing)return;syncing=true;const g=epoch;try{await request('snapshot');if(!session&&player.wantPlay)await claimLocal();else if(owns())observe()}catch{schedule()}finally{if(g===epoch)syncing=false}}
 function signal(record){if(record?.sender===id||!ensure())return;clearTimeout(signalTimer);signalTimer=setTimeout(()=>{signalTimer=0;void sync()},90)}
 async function command(type,value){if(!remote())return;try{await request('command',{p_command:{type,track:type==='select'||type==='enqueue'?value?.id:null,position:type==='seek'||type==='repeat'?Number(value)||0:0}})}catch(e){onNotice(e.message)}}
 function gate(type,value){if(internal||!ensure()||!remote())return false;if(type==='ended'||type==='playSource')return true;void command(type==='load'?'select':type,value);return true}
 // A slow/unreachable control server is not a playback authorization
 // failure. Claim in the background, but respect a confirmed remote lease.
 function claimLocal(){
  if(!ensure()||remote()||owns()&&Date.now()<lease)return Promise.resolve(null);
  if(claiming)return claiming;
  if(Date.now()<claimRetryAt){schedule();return Promise.resolve(null)}
  const g=epoch;
  const task=request('claim',{p_label:label()}).then(data=>{
   if(g!==epoch)return null;claimRetryAt=0;if(owns()&&player.wantPlay)observe();return data;
  }).catch(()=>{if(g===epoch){claimRetryAt=Date.now()+5000;schedule()}return null})
  .finally(()=>{if(g===epoch&&claiming===task)claiming=null});
  claiming=task;return task;
 }
 function authorize(type,value){
  if(internal||!ensure())return true;
  if(remote()){void command(type==='load'?'select':'play',value);return false}
  if(owns()&&Date.now()<lease)return true;
  void claimLocal();return true;
 }
 async function execute(){if(executing||!owns()||!permitted())return;executing=true;const g=epoch;
  try{for(const c of session.commands||[]){if(g!==epoch||!owns())break;if(commands.has(c.id))continue;commands.add(c.id);if(commands.size>128)commands.delete(commands.values().next().value);
   try{if(serverMs-Number(c.at)<=30000){const t=c.track&&track(c.track);
    if(c.type==='select'&&t)await player.load(t,[t]);else if(c.type==='enqueue'&&t)player.enqueue(t);else if(c.type==='toggle')await player.toggle();else if(c.type==='play')await player.resume();else if(c.type==='pause')player.pause();else if(c.type==='next')await player.next();else if(c.type==='prev')await player.prev();else if(c.type==='seek')player.seek(c.position);else if(c.type==='shuffle')player.setShuffle(!player.shuffle);else if(c.type==='repeat'){player.repeat=(player.repeat+1)%3;player.emit('update')}
   }}catch(e){onNotice(e.message||'No se pudo aplicar el control remoto')}
   if(g!==epoch||!owns())break;await request('ack',{p_ack:c.id});observe(true)
  }}catch{schedule()}finally{executing=false;if(g===epoch&&owns()&&session.commands?.some(c=>!commands.has(c.id)))queueMicrotask(()=>void execute())}
 }
 function releaseOnExit(){
  if(exiting)return;
  const active=owns()&&session&&lastAccess&&uid===account()?.id&&allowed();exiting=true;clearTimeout(timer);clearTimeout(signalTimer);timer=signalTimer=0;
  if(!active)return;
  // Best effort only: iOS can terminate a process without a pagehide event.
  // A timestamp guard prevents an old document releasing a renewed lease.
  try{void fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_device_control',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+lastAccess,'Content-Type':'application/json'},body:JSON.stringify({p_action:'release',p_device:id,p_command:{updated_ms:session.updated_ms}}),keepalive:true}).catch(()=>{})}catch{}
 }
 function wake(){exiting=false;return sync()}
 async function stop(){if(ensure()&&owns()){run(()=>player.pause());try{await request('release')}catch{}}clear()}
 return {setQueueTransfer:fn=>{queueTransfer=fn},get id(){return id},info,ready:()=>ready,remote,authorize,gate,observe,sync,signal,stop,takeover,releaseOnExit,wake,position:()=>remote()?devicePosition(session,serverMs,received):player.position}
}
