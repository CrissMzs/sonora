// Catalog-only, versioned account and Share queues. Playback never waits on sync.
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
export function snapshotQueue(player,origin={}){
 const current=player.queue[player.index]||player.track;if(!uuid(current?.id))return null;
 const map=new Map(player.queue.map(t=>[t.queueId,t]));
 const prior=player.shuffle?(player.shuffleHistory||[]).map(id=>map.get(id)).filter(t=>t&&t.queueId!==current.queueId):player.queue.slice(0,player.index);
 const before=prior.filter(t=>uuid(t.id)).slice(-4999),after=player.upcomingTracks().filter(t=>uuid(t.id)).slice(0,4999-before.length);
 return {track_ids:[...before,current,...after].map(t=>t.id),index:before.length,position:Math.max(0,Math.min(86400,Number(player.position)||0)),shuffle:!!player.shuffle,repeat:['off','all','one'][player.repeat]||'off',...(origin?.kind==='playlist'&&origin.route?{origin_playlist:origin.route.slice(9,137)}:{}),...(origin?.kind==='album'&&origin.route?{origin_album:origin.route.slice(6,306)}:{})};
}
export function validQueue(s){return !!s&&Array.isArray(s.track_ids)&&s.track_ids.length>0&&s.track_ids.length<=5000&&s.track_ids.every(uuid)&&Number.isInteger(s.index)&&s.index>=0&&s.index<s.track_ids.length&&Number.isFinite(s.position)&&s.position>=0&&s.position<=86400&&typeof s.shuffle==='boolean'&&['off','all','one'].includes(s.repeat)}
export function sameOrder(a,b){return !!a&&!!b&&a.index===b.index&&a.shuffle===b.shuffle&&a.repeat===b.repeat&&a.origin_playlist===b.origin_playlist&&a.origin_album===b.origin_album&&a.track_ids.length===b.track_ids.length&&a.track_ids.every((x,i)=>x===b.track_ids[i])}
const changed=(a,b)=>!!a&&(!sameOrder(a,b)||Math.abs(a.position-b.position)>=10);
export function alignQueue(s,id,position){if(!validQueue(s))return null;let at=-1;for(let i=0;i<s.track_ids.length;i++)if(s.track_ids[i]===id&&(at<0||Math.abs(i-s.index)<Math.abs(at-s.index)))at=i;return at<0?null:{...s,index:at,position:Math.max(0,Math.min(86400,Number(position)||0))}}
export function queueRows(s,track){if(!validQueue(s))return {current:null,upcoming:[]};const row=(id,i)=>{const t=track(id);return t?{...t,queueId:'shared:'+i+':'+id}:null};return {current:row(s.track_ids[s.index],s.index),upcoming:s.track_ids.slice(s.index+1).map((id,i)=>row(id,i+s.index+1)).filter(Boolean)}}
export function restoreQueue(player,track,s,setOrigin=()=>{}){
 if(!validQueue(s))return false;
 const rows=s.track_ids.map(track);if(rows.some(t=>!t))return false; // retry after catalog sync rather than discard entries
 const entries=rows.map(t=>player.entry(t)),current=entries[s.index];player.shuffle=s.shuffle;player.repeat=['off','all','one'].indexOf(s.repeat);setOrigin(s);
 player.restore(current,entries,s.position,null,s.shuffle?entries.slice(s.index+1).map(t=>t.queueId):null,current.queueId,s.shuffle?entries.slice(0,s.index).map(t=>t.queueId):[]);return true;
}
export function createQueueSync({config,account,token,allowed,player,track,device,share,getOrigin,getUpdatedMS=()=>0,setOrigin,onChange=()=>{},remotePosition=()=>null}){
 let scope=null,roomId=null,accountReplica={},roomReplica={},busy=false,timer=null,stopped=false;
 const local=()=>snapshotQueue(player,getOrigin());
 const owner=()=>device.info();
 async function rpc(room=null,state=null,revision=null){
  const uid=account()?.id,id=device.id;if(!uid||!id||!allowed())throw Error('Sesión no disponible');
  const send=jwt=>fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_queue_sync',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({p_device:id,p_room:room,p_state:state,p_revision:revision}),signal:AbortSignal.timeout(8000)});
  let jwt=await token();if(account()?.id!==uid)throw Error('La cuenta cambió');let r=await send(jwt);if(r.status===401){jwt=await token(jwt);if(account()?.id!==uid)throw Error('La cuenta cambió');r=await send(jwt)}if(!r.ok)throw Error('Cola no disponible');const answer=await r.json();if(account()?.id!==uid||!allowed())throw Error('La cuenta cambió');return answer
 }
 function show(s){
  const before=player.noiseRemoteQueue;if(before===null&&!s)return;
  if(before&&s&&sameOrder(before.state,s)&&before.rows.current&&before.rows.upcoming.length===queueRows(s,track).upcoming.length)return;
  player.noiseRemoteQueue=s?{state:s,rows:queueRows(s,track)}:null;onChange();
 }
 async function replica(cache,room,writable,live,s){
  const data=await rpc(room),wasReadOnly=cache.writable===false,prior=wasReadOnly&&writable?undefined:cache.revision,old=cache.local;cache.writable=writable;const previousState=cache.state;cache.updatedMS=Number(data.updated_ms)||0;
  if((share().room?.id||null)!==roomId)throw Error('La sala cambió');
  const current=validQueue(data.state)?data.state:null,canWrite=writable&&(!data.active_device||data.active_device===device.id);
  cache.revision=data.revision;cache.state=current;
  const locallyNewer=!room&&!wasReadOnly&&prior===undefined&&getUpdatedMS()>0&&(getUpdatedMS()>cache.updatedMS||data.writer===device.id);
  const update=canWrite&&s&&(room||live||!current||locallyNewer||(prior!==undefined&&changed(s,old)&&(prior===data.revision||!sameOrder(s,old))));
  if(update&&changed(s,current)){
   const posted=await rpc(room,s,data.revision);cache.revision=posted.revision;cache.state=validQueue(posted.state)?posted.state:null;cache.local=s;cache.updatedMS=Number(posted.updated_ms)||0;if(room&&!sameOrder(previousState,cache.state))onChange();return posted.conflict?cache.state:null
  }
  cache.local=s;
  return prior!==data.revision||cache.pending?current:null
 }
 async function tick(){
  if(busy||stopped)return;busy=true;
  try{
   const uid=account()?.id;if(scope!==uid){scope=uid;roomId=null;accountReplica={};roomReplica={};show(null)}
   if(!allowed()||!device.id||!device.ready())return;
   const info=share(),room=info.room?.id||null,guest=!!room&&!info.host,remote=owner().remote||owner().receiving;
   if(room!==roomId){if(roomId)accountReplica={writable:false};roomId=room;roomReplica={};show(null)}
   const captured=local(),playing=!!(player.wantPlay||player.loading);
   if(room){await replica(roomReplica,room,!guest,playing,guest?null:captured);if(guest){show(roomReplica.state);return}}
   const recovered=await replica(accountReplica,null,!remote,playing,remote?null:captured);
   if(remote){const state=accountReplica.state;const pos=remotePosition();show(state&&pos?.id?alignQueue(state,pos.id,pos.position)||state:state);return}
   show(null);
   if(!room&&recovered&&!player.wantPlay&&!player.loading&&(!captured||sameOrder(captured,local()))){
    if(!sameOrder(captured,recovered)||Math.abs(captured.position-recovered.position)>2){accountReplica.pending=!restoreQueue(player,track,recovered,s=>setOrigin(s,accountReplica.updatedMS));if(!accountReplica.pending)accountReplica.local=recovered}
   }
  }catch{}finally{busy=false}
 }
 async function transfer(t,position){try{const data=await rpc(),s=alignQueue(data.state,t.id,position);return !!s&&restoreQueue(player,track,s,q=>setOrigin(q,Number(data.updated_ms)||0))}catch{return false}}
 function start(){if(timer)return;stopped=false;timer=setInterval(()=>void tick(),3000);void tick()}
 function stop(){stopped=true;clearInterval(timer);timer=null}
 return {start,stop,transfer,tick}
}
