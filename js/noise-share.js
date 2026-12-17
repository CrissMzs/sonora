// Share uses the existing Social socket; RPC only on changes and sparse recovery.
export function sharePosition(room,serverMs,receivedAt,now=Date.now()){
 const elapsed=room.playing?Math.max(0,(serverMs-(room.start_ms??room.updated_ms)+now-receivedAt)/1000):0;
 return Math.max(0,Number(room.position)||0)+elapsed;
}
export function shareNeedsPublish(next,last,now=Date.now(),force=false){
 if(!last||force||next.track!==last.track||next.entry!==last.entry||next.playing!==last.playing)return true;
 const expected=last.position+(last.playing?Math.max(0,(now-last.at)/1000):0);
 return Math.abs(next.position-expected)>1.5;
}
export function shareFallback(active,live){return active?30000:120000}
export const SHARE_LEASE_MS=90000;
export function shareWaiting(room,pending=false){return !!(pending||room?.mode==='both'&&(room.phase==='preparing'||room.phase==='scheduled'&&room.started_count<room.joined_count))}
export function shareTransportChanged(next,last,now,seek=false){return !last||next.track!==last.track||next.entry!==last.entry||next.playing!==last.playing||seek&&shareNeedsPublish(next,last,now)}
export function createNoiseShare({config,account,token,allowed,player,track,shareable,realtime=()=>false,onChange=()=>{},onInvite=()=>{},onNotice=()=>{}}){
 let room=null,members=[],invites=[],roster='',uid=null,epoch=0,timer=0,flight=false,dirty=false,work=[],last=null,error='',phase='idle',preferred='both',notified=new Set(),receivedAt=0,serverMs=0,leaseAt=0,readyKey='',startedKey='',loadingKey='',startTimer=0,startedAt=0,appliedEntry='',commandId='',blockedKey='',internal=0,guestUnlocked=false,observing=false,gestureRequired=false,uiBusy=false,retryAfter=0,pendingRemote=null,remoteTimer=0,commandRunning=false,abandoned=null,partyTimer=0,partyPending='',partyDurationPending='',partyApplied=new Set(),lastAccess=null,exiting=false,recoveringKey='',resumeKey='';
 const permitted=()=>!exiting&&!!account()?.id&&allowed(),host=()=>!!room&&room.host===uid,guest=()=>!!room&&!host(),both=()=>room?.mode==='both';
 const info=()=>({room,members,invites,party:room?.party||null,host:host(),phase,error,busy:uiBusy,waiting:shareWaiting(room,!!pendingRemote),mode:room?.mode||preferred,needsPlay:!!room&&both()&&(!guestUnlocked&&guest()||gestureRequired)});
 const emit=()=>onChange();
 const run=fn=>{internal++;try{return fn()}finally{internal--}};
 function clear(){clearTimeout(partyTimer);partyTimer=0;partyPending=partyDurationPending='';partyApplied.clear();clearTimeout(remoteTimer);pendingRemote=null;commandRunning=false;clearTimeout(timer);clearTimeout(startTimer);timer=startTimer=0;epoch++;if(guest()||both())run(()=>player.pause());room=null;members=[];invites=[];roster='';for(const item of work)item.reject(Error('Sesión interrumpida'));work=[];flight=dirty=false;last=null;readyKey=startedKey=loadingKey=appliedEntry=commandId=blockedKey='';error='';phase='idle';notified.clear();guestUnlocked=gestureRequired=uiBusy=false;retryAfter=0;lastAccess=null;recoveringKey=resumeKey='';uid=account()?.id||null;player.shareBarrier=false;player.audio.preload='none';emit()}
 const abandonKey=()=> 'noise.share.abandon.'+(account()?.id||uid||'local');
 function markHostAbandoned(){if(!host())return null;abandoned={room:room.id,uid};try{localStorage.setItem(abandonKey(),JSON.stringify(abandoned))}catch{}return abandoned}
 function disconnect(){if(room){if(host()){markHostAbandoned();onNotice('Nøise Share finalizado por falta de conexión.')}else onNotice('Sin conexión. Se recuperará la sesión al volver.');run(()=>player.pause())}clear()}
 // Guest exit never sends leave. Host exit is best effort; server lease covers OS termination.
 function releaseOnExit(event){if(event?.persisted||exiting)return;const leave=markHostAbandoned(),jwt=lastAccess;exiting=true;clearTimeout(timer);clearTimeout(startTimer);clearTimeout(partyTimer);if(!leave||!jwt)return;
  try{const base=config.supabaseUrl.endsWith('/')?config.supabaseUrl.slice(0,-1):config.supabaseUrl;void fetch(base+'/rest/v1/rpc/noise_share_v3',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({p_action:'abandon',p_room:leave.room,p_roster:''}),keepalive:true}).catch(()=>{})}catch{}
 }
 function wake(){if(exiting){exiting=false;clear()}sync()}
 function schedule(ms){clearTimeout(timer);timer=0;if(permitted())timer=setTimeout(()=>{timer=0;dirty=true;void drain()},ms)}
 async function rpc(action,args,g){
  const who=uid,body={p_action:action,p_roster:roster,...args};
  const request=jwt=>fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_share_v3',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  let jwt=await token();if(g!==epoch||who!==account()?.id)throw Error('La cuenta cambió');
  lastAccess=jwt;let res=await request(jwt);if(res.status===401){jwt=await token(jwt);if(g!==epoch||who!==account()?.id)throw Error('La cuenta cambió');lastAccess=jwt;res=await request(jwt)}
  if(!res.ok){const e=await res.json().catch(()=>({}));throw Error(e.message||'Nøise Share no disponible')}
  const data=await res.json();if(g!==epoch||who!==account()?.id||exiting)throw Error('La cuenta cambió');return data
 }
 function transport(playing){const t=player.track,ok=t&&shareable(t);return {track:ok?t.id:null,entry:ok?String(player.currentEntryId||t.id):null,position:ok?Math.min(86400,Math.max(0,Number(player.position)||0)):0,playing:playing??!!(ok&&!player.loading&&player.wantPlay&&(player.bufferTail?.pcmOwner?player.playing:!player.audio.paused&&!player.audio.ended))}}
 const argsFor=t=>({p_room:room?.id,p_track:t.track,p_entry:t.entry,p_position:t.position,p_playing:t.playing,p_duration:Math.max(0,Number(player.duration)||Number(player.track?.duration)||0)});
 const key=(r=room)=>r?r.id+':'+r.generation:'';
 function enqueue(action,args={},replace=false){if(!permitted())return Promise.reject(Error('Sin conexión'));return new Promise((resolve,reject)=>{if(replace){const i=work.findIndex(x=>x.action===action);if(i>=0)work.splice(i,1)[0].resolve(false)}work.push({action,args,resolve,reject});void drain()})}
 function send(action,args={},replace=false){void enqueue(action,args,replace).catch(e=>{error=e.message;emit()})}
 function signal(){if(!permitted())return;if(uid!==account()?.id)clear();dirty=true;if(!flight){clearTimeout(timer);timer=setTimeout(()=>{timer=0;void drain()},120)}}
 function merge(data){
  const old=room,oldKey=key();room=data.room||null;receivedAt=Date.now();serverMs=Number(data.server_ms)||receivedAt;
  if(data.roster!==roster){roster=data.roster||'';members=Array.isArray(data.members)?data.members:[]}
  invites=Array.isArray(data.invites)?data.invites:[];phase='live';retryAfter=0;error='';
  if(old?.id!==room?.id){clearTimeout(remoteTimer);pendingRemote=null;last=null;readyKey=startedKey=loadingKey=appliedEntry=commandId=blockedKey='';if(old&&!room){if(old.host!==uid||old.mode==='both')run(()=>player.pause());guestUnlocked=gestureRequired=false;onNotice('Terminó tu sesión de Nøise Share.')}}
  if(oldKey!==key()){clearTimeout(startTimer);startTimer=0;readyKey=startedKey=blockedKey=recoveringKey=resumeKey=''}
  player.shareBarrier=both();player.audio.preload=both()?'auto':'none';if(both()&&(old?.mode!=='both'||oldKey!==key()))player.cancelCrossfade();
  for(const i of invites)if(!notified.has(i.id)){notified.add(i.id);onInvite(i)}const current=new Set(invites.map(i=>i.id));for(const i of notified)if(!current.has(i))notified.delete(i);
  if(pendingRemote?.id&&room?.command_result?.id===pendingRemote.id){if(!room.command_result.ok)onNotice('El anfitrión no pudo completar el cambio.');clearTimeout(remoteTimer);pendingRemote=null}
  if(host()&&!room.party&&room.command&&room.command.id!==commandId){const c=room.command;commandId=c.id;queueMicrotask(()=>void executeCommand(c))}
  if(old?.id!==room?.id){partyApplied.clear();partyPending=partyDurationPending=''}
  if(old?.party?.round!==room?.party?.round)partyPending=partyDurationPending='';
  clearTimeout(partyTimer);partyTimer=0;partyObserve();emit();void reconcile();
 }
 async function drain(){
  if(!permitted()||flight)return;
  if(uid!==account()?.id)clear();flight=true;clearTimeout(timer);const g=epoch;
  try{
   while(g===epoch&&permitted()&&(work.length||dirty||abandoned?.uid===uid)){
    if(abandoned?.uid===uid){const leave=abandoned;try{const data=await rpc('abandon',{p_room:leave.room},g);abandoned=null;try{localStorage.removeItem(abandonKey())}catch{};merge(data)}catch(e){phase='offline';error=e.message;dirty=false;for(const pending of work.splice(0))pending.reject(e);break}continue}
    let item=work.shift();if(!item){dirty=false;if(room)item={action:'heartbeat',args:{p_room:room.id},resolve:()=>{},reject:()=>{}}}
    try{const data=await rpc(item?.action||'snapshot',item?.args||{},g);merge(data);if(['heartbeat','publish','prepare','create'].includes(item?.action))leaseAt=Date.now();data.party_error?item?.reject(Error(data.party_error)):item?.resolve(data)}
    catch(e){if(g!==epoch){item?.reject(e);break}phase='offline';retryAfter=Date.now()+15000;error=e.message;if(room&&Date.now()-receivedAt>=SHARE_LEASE_MS){item?.reject(e);disconnect();break}if(item?.action==='publish')last=null;item?.reject(e);emit();if(!item)break}
   }
  }finally{if(g===epoch){flight=false;emit();schedule(shareFallback(!!room,realtime()));if(work.length||dirty)queueMicrotask(()=>void drain())}}
 }
 function localReady(r){return !player.loading&&player.track?.id===r.track_id&&player.audio.readyState>=3&&!player.audio.seeking&&player.pendingPosition===null&&Math.abs(player.position-r.position)<1.5}
 function prepareHost(position=player.position){
  if(!host()||!both())return;const t=transport(true);if(!t.track)return;
  run(()=>player.pause());t.position=Math.max(0,Math.min(86400,Number(position)||0));last=null;
  send('prepare',argsFor(t),true)
 }
 async function recoverGuest(r,k){
  if(!guest()||!guestUnlocked||gestureRequired||recoveringKey===k)return;
  const t=track(r.track_id);if(!t||!shareable(t))return;recoveringKey=k;
  try{
   const pos=()=>Math.min(Math.max(0,Number(t.duration)||86400),sharePosition(room,serverMs,receivedAt));
   if(player.track?.id!==t.id||!player.audio.getAttribute('src')||appliedEntry!==r.entry_id){appliedEntry=r.entry_id||'';await run(()=>player.load(t,[t],false,pos(),false));if(key()!==k||!permitted())return}
   if(!player.audio.getAttribute('src')){error='Audio no disponible. Pulsa Sincronizar audio.';gestureRequired=true;return}
   run(()=>player.seek(pos()));resumeKey=k;await run(()=>player.resume());if(key()!==k||!permitted())return;
   if(player.audio.paused||!player.wantPlay){gestureRequired=true;guestUnlocked=false;error='Pulsa Sincronizar audio para recuperar la reproducción.';return}
   readyKey=startedKey=k;startedAt=Date.now();send('started',{p_room:r.id,p_generation:r.generation});
  }catch(e){if(key()===k){gestureRequired=true;error=e.message}}
  finally{if(recoveringKey===k)recoveringKey='';if(resumeKey===k)resumeKey='';emit()}
 }
 async function reconcile(){
  const r=room;if(!r||!permitted()||commandRunning)return;const k=key(r);
  if(r.mode==='single'){
   if(guest()){
    if(player.wantPlay||!player.audio.paused)run(()=>player.pause());
    const t=track(r.track_id);if(t&&(player.track?.id!==t.id||appliedEntry!==r.entry_id||player.audio.getAttribute('src'))){appliedEntry=r.entry_id;run(()=>player.restore(t,[t],r.position))}
    return
   }
   if(r.phase==='preparing'&&blockedKey!==k){blockedKey=k;run(()=>player.seek(r.position));void run(()=>player.resume()).then(()=>{if(key()===k){const t=transport();last={...t,at:Date.now()};send('publish',argsFor(t),true)}})}
   return
  }
  if(r.phase==='paused'){if(player.wantPlay||!player.audio.paused)run(()=>player.pause());if(guest()&&r.track_id){const t=track(r.track_id);if(t&&player.track?.id!==t.id)run(()=>player.restore(t,[t],r.position))}return}
  if(r.phase==='preparing'){
   if(player.wantPlay||!player.audio.paused)run(()=>player.pause());
   if(guest()&&!guestUnlocked||gestureRequired)return;
   const t=track(r.track_id);if(!t||!shareable(t)){error='La canción no está disponible en este dispositivo.';emit();return}
   if(loadingKey!==k){loadingKey=k;appliedEntry=r.entry_id||'';player.audio.preload='auto';
    if(player.track?.id!==t.id||!player.audio.getAttribute('src')){await run(()=>player.load(t,host()?null:[t],false,r.position));if(key()!==k)return}
    else run(()=>player.seek(r.position));
   }
   if(localReady(r)&&readyKey!==k){readyKey=k;void enqueue('ready',{p_room:r.id,p_generation:r.generation}).catch(e=>{if(key()===k){readyKey='';error=e.message;emit()}})}
   return
  }
  if(r.phase==='scheduled'){
   if(host()&&player.track?.id!==r.track_id)return;
   if(readyKey!==k&&startedKey!==k){if(host())prepareHost(sharePosition(r,serverMs,receivedAt));else if(Number(r.start_ms)<=serverMs+Date.now()-receivedAt)void recoverGuest(r,k);return}
   if(startedKey===k){if(!player.loading&&!player.audio.paused&&Math.abs(player.position-sharePosition(r,serverMs,receivedAt))>2.5)run(()=>player.seek(sharePosition(r,serverMs,receivedAt)));return}
   if(startTimer)return;
   const remaining=Number(r.start_ms)-serverMs-(Date.now()-receivedAt);
   if(remaining<-2000){if(guest())void recoverGuest(r,k);else if(blockedKey!==k){blockedKey=k;send('blocked',{p_room:r.id,p_generation:r.generation})}return}
   const delay=Math.max(0,remaining);
   startTimer=setTimeout(async()=>{startTimer=0;if(key()!==k||room.phase!=='scheduled'||!permitted())return;if(!localReady(room)){blockedKey=k;send('blocked',{p_room:r.id,p_generation:r.generation});return}startedKey=k;startedAt=Date.now();await run(()=>player.resume());if(key()!==k)return;if(player.audio.paused||!player.wantPlay){gestureRequired=true;guestUnlocked=false;blockedKey=k;send('blocked',{p_room:r.id,p_generation:r.generation});error='Pulsa Sincronizar audio para volver a preparar la sesión.';emit()}else send('started',{p_room:r.id,p_generation:r.generation})},delay)
  }
 }
 function observe(seek=false){
  if(!room||!permitted()||internal||observing||Date.now()<retryAfter)return;
  if(!partyTimer)partyObserve();observing=true;try{
   if(host()&&room.mode==='single'&&!commandRunning&&!player.loading&&room.phase!=='preparing'){const next=transport(),now=Date.now();if(shareTransportChanged(next,last,now,seek)){last={...next,at:now};send('publish',argsFor(next),true)}}
   // Active leases are renewed by the fallback timer, not audio timeupdates.
   if(host()&&both()&&room.phase==='scheduled'&&player.audio.ended&&player.track?.id===room.track_id&&!player.wantPlay&&blockedKey!==key()){blockedKey=key();send('publish',argsFor(transport(false)),true)}
   if(both()&&room.phase==='scheduled'&&startedKey===key()&&Date.now()-startedAt>15000&&room.started_count<room.joined_count&&blockedKey!==key()){blockedKey=key();run(()=>player.pause());send('blocked',{p_room:room.id,p_generation:room.generation})}
   if(both()&&room.phase==='preparing')void reconcile();
  }finally{observing=false}
 }
 async function remoteCommand(type,position,selected){
  if(!guest()||pendingRemote||room?.party)return;
  const rid=room.id,show=type==='next'||type==='prev'||type==='seek'||type==='select'||type==='toggle'||type==='play'||type==='pause';
  if(show){pendingRemote={id:null};emit();remoteTimer=setTimeout(()=>{pendingRemote=null;emit();signal();onNotice('El anfitrión no confirmó el cambio.')},20000)}
  try{const d=await enqueue('command',{p_room:rid,p_command:type,p_position:Number(position)||0,p_track:selected?.id||null});if(room?.id!==rid)return;const id=d?.room?.pending_command;if(pendingRemote){pendingRemote.id=id;if(!id||d?.room?.command_result?.id===id){clearTimeout(remoteTimer);pendingRemote=null;emit()}}}catch(e){clearTimeout(remoteTimer);pendingRemote=null;error=e.message;emit();onNotice(e.message)}
 }
 async function executeCommand(c){
  if(!host()||room?.party||room?.command?.id!==c.id||commandRunning)return;const rid=room.id,g=epoch;commandRunning=true;let ok=false;
  try{if(serverMs-c.at>30000)throw Error('Comando caducado');const before=player.track?.id;
   if(c.type==='select'){const t=track(c.track);if(!t||!shareable(t))throw Error('Canción no disponible en el anfitrión');if(both()){await player.load(t,null,false,0);if(!player.audio.getAttribute('src'))throw Error('Audio no disponible');await enqueue('prepare',argsFor(transport(true)),true)}else await player.load(t,null,true,0)}
   else if(c.type==='next')await player.next();else if(c.type==='prev')await player.prev();else if(c.type==='seek'){player.seek(c.position);if(!both()&&player.audio.seeking)await new Promise(resolve=>{let tm;const finish=()=>{clearTimeout(tm);player.audio.removeEventListener('seeked',finish);resolve()};player.audio.addEventListener('seeked',finish,{once:true});tm=setTimeout(finish,5000)})}
   else if(c.type==='pause'||c.type==='toggle'&&(player.wantPlay||room.phase==='preparing'))player.pause();else if(c.type==='play'||c.type==='toggle')await player.resume();
   if(g!==epoch||room?.id!==rid)return;
   if(!both()){const t=transport();last={...t,at:Date.now()};await enqueue('publish',argsFor(t),true)}
   ok=c.type==='select'?player.track?.id===c.track&&!!player.audio.getAttribute('src'):!!player.track&&!player.audio.error;
  }catch(e){error=e.message;onNotice(e.message)}finally{commandRunning=false;if(g===epoch&&room?.id===rid)send('ack',{p_room:rid,p_command:c.id,p_playing:ok});emit();void reconcile()}
 }
 function control(type,position){
  if(!room)return false;
  if(guest()){if(type==='toggle'&&both()&&(!guestUnlocked||gestureRequired)){void unlock();return true}if(room.party)return true;void remoteCommand(type,position);return true}
  if(type==='toggle'){if(player.wantPlay||room.phase==='preparing')player.pause();else void player.resume()}
  else if(type==='play')void player.resume();else if(type==='pause')player.pause();else if(type==='next')void player.next();else if(type==='prev')void player.prev();else if(type==='seek')player.seek(position);return true
 }
 function gate(type,value){
  if(internal||!room)return false;
  if(guest()){
   if(type==='playSource'&&resumeKey&&resumeKey===key()&&player.track?.id===room.track_id)return false;
   if(type==='ended'||type==='playSource')return true;
   if(type==='load'){if(shareable(value)){if(room.party)void propose(value).catch(e=>onNotice(e.message));else void remoteCommand('select',0,value);}else onNotice('Esta canción no está disponible para compartir.');return true}
   return control(type,value)
  }
  if(!both())return false;
  if(type==='toggle'&&room.phase==='preparing'){player.pause();return true}
  if(type==='playSource'){prepareHost();return true}
  if(type==='pause'){run(()=>player.pause());send('publish',argsFor(transport(false)),true);return true}
  if(type==='seek'&&(room.phase==='preparing'||room.playing)){prepareHost(value);return true}
  return false
 }
 player.shareGate=gate;
 function sync(){if(exiting)return;if(!permitted()){if(room)disconnect();else if(uid!==account()?.id)clear();return}if(uid!==account()?.id)clear();try{const saved=JSON.parse(localStorage.getItem(abandonKey())||'null');if(saved?.uid===uid)abandoned=saved}catch{}if(!timer&&!flight)signal()}
 async function action(a,id){
  if(!permitted())throw Error('Conecta tu cuenta para usar Nøise Share.');if(uid!==account()?.id)clear();if(uiBusy)return;
  uiBusy=true;emit();const g=epoch;
  try{
  if(a==='party-enable'||a==='party-disable'){if(!host())return;await enqueue(a==='party-enable'?'party_enable':'party_disable',{p_room:room.id,p_duration:Number(player.duration)||Number(player.track?.duration)||0});return}
  if(a==='mode'&&!room){preferred=id;emit();return}
  if(a==='invite'&&!room){const t=transport();if(!t.track)throw Error('Elige una canción de tu catálogo.');await enqueue('create',{p_mode:preferred});if(both()){run(()=>player.pause());if(t.playing)await enqueue('prepare',argsFor({...t,playing:true}));else await enqueue('publish',argsFor(t))}else{last={...t,at:Date.now()};await enqueue('publish',argsFor(t))}}
  if(a==='accept'){guestUnlocked=true;run(()=>player.pause())}
  if(a==='mode'&&host()){if(id===room.mode)return;run(()=>player.pause());await enqueue('mode',{p_room:room.id,p_mode:id});return}
  await enqueue(a,{p_room:['accept','decline'].includes(a)?id:room?.id,p_user:['invite','remove'].includes(a)?id:null});
  }finally{if(g===epoch){uiBusy=false;emit()}}
 }
 async function unlock(){guestUnlocked=true;gestureRequired=false;player.unlockProcessing();emit();if(room&&both()&&room.phase==='paused'){if(host())prepareHost();else if(!room.party)send('command',{p_room:room.id,p_command:'play'})}else await reconcile()}
 function partyObserve(){
  const p=room?.party;if(!p||!host())return;
  if(p.closed){
   const marker='party:'+room.id+':'+p.round;
   if(!p.winner||partyApplied.has(marker)||player.currentEntryId!==p.entry||player.track?.id!==p.track)return;
   partyApplied.add(marker);
   if(player.queue.some(t=>t.queueId===marker))return;
   const t=track(p.winner);if(!t||!shareable(t)||!player.isPlayable(t)){onNotice('La canción ganadora no está disponible.');return}
   player.cancelCrossfade();player.reindex();const plan=player.shuffle?[...player.plan()]:null;
   const existing=player.upcomingTracks().find(x=>x.id===t.id);
   if(existing){player.queue=player.queue.filter(x=>x.queueId!==existing.queueId);if(plan){const at=plan.indexOf(existing.queueId);if(at>=0)plan.splice(at,1)}player.reindex()}
   const entry=player.entry(t,marker);player.queue.splice(player.index+1,0,entry);if(plan)player.shufflePlan=[entry.queueId,...plan];player.queueExcluded?.delete(t.id);player.emit('update');onNotice('Ganó '+t.title);return
  }
  if(player.currentEntryId!==p.entry||player.track?.id!==p.track)return;
  const duration=Number(player.duration)||Number(player.track?.duration)||0;
  if(duration>0&&(!p.duration||Math.abs(duration-p.duration)>1)&&partyDurationPending!==p.round){
   partyDurationPending=p.round;void enqueue('party_duration',{p_room:room.id,p_entry:p.entry,p_duration:duration}).catch(()=>{partyDurationPending=''});return
  }
  if(!p.duration||partyPending===p.round||!room.playing||partyTimer)return;
  const remaining=p.duration-20-sharePosition(room,serverMs,receivedAt);
  if(remaining<=0){partyPending=p.round;void enqueue('party_close',{p_room:room.id,p_entry:p.round}).then(()=>{if(room?.party?.round===p.round&&!room.party.closed){partyPending='';partyTimer=setTimeout(()=>{partyTimer=0;partyObserve()},800)}}).catch(()=>{partyPending='';partyTimer=setTimeout(()=>{partyTimer=0;partyObserve()},1500)});return}
  partyTimer=setTimeout(()=>{partyTimer=0;partyObserve()},Math.max(100,remaining*1000+40))
 }
 async function propose(t){const p=room?.party;if(!p||p.closed)throw Error('La votación terminó');if(!t||!shareable(t))throw Error('Esta canción no está disponible para compartir.');const result=await enqueue('party_propose',{p_room:room.id,p_entry:p.round,p_track:t.id},true);if(result!==false)onNotice('Propuesta enviada')}
 async function vote(id){const p=room?.party;if(!p||p.closed)throw Error('La votación terminó');await enqueue('party_vote',{p_room:room.id,p_entry:p.round,p_track:id})}
 return {info,sync,signal,observe,action,unlock,disconnect,releaseOnExit,wake,stop:clear,guest,control,propose,vote,partyRemaining:()=>room?.party?Math.max(0,Math.ceil(Number(room.party.duration||0)-20-sharePosition(room,serverMs,receivedAt))):0,position:()=>guest()&&!both()&&room?sharePosition(room,serverMs,receivedAt):player.position};
}
