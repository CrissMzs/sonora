// Share transmits only the host's transport state. Audio stays on each device.
export function sharePosition(room,serverMs,receivedAt,now=Date.now()){
 const elapsed=room.playing?Math.max(0,(serverMs-room.updated_ms+now-receivedAt)/1000):0;
 return Math.max(0,Number(room.position)||0)+elapsed;
}
export function shareNeedsPublish(next,last,now=Date.now(),force=false){
 if(!last||force||next.track!==last.track||next.entry!==last.entry||next.playing!==last.playing)return true;
 const expected=last.position+(last.playing?Math.max(0,(now-last.at)/1000):0);
 return Math.abs(next.position-expected)>1.1||now-last.at>=15000;
}
export function createNoiseShare({config,account,token,allowed,player,track,shareable,onChange=()=>{},onInvite=()=>{},onNotice=()=>{}}){
 let room=null,members=[],invites=[],roster='',uid=null,epoch=0,timer=0,flight=null,mutation=false,disposed=false,last=null,force=false,error='',unlocked=false,applying=false,receivedAt=0,serverMs=0,appliedEntry='',notified=new Set(),phase='idle';
 const emit=()=>onChange(),permitted=()=>!disposed&&!!account()?.id&&allowed();
 const host=()=>!!room&&room.host===uid;
 const info=()=>({room,members,invites,host:host(),phase,error,busy:mutation,needsPlay:!!room&&!host()&&!unlocked});
 function clear(){clearTimeout(timer);timer=0;++epoch;room=null;members=[];invites=[];roster='';last=null;force=false;unlocked=false;appliedEntry='';error='';phase='idle';notified.clear();uid=account()?.id||null;flight=null;mutation=false;emit()}
 function schedule(delay){clearTimeout(timer);timer=0;if(permitted())timer=setTimeout(()=>{timer=0;void poll()},delay)}
 async function rpc(action,args={},g=epoch){
  const who=uid,body={p_action:action,p_roster:roster,...args};
  const request=jwt=>fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_share',{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  let jwt=await token();if(g!==epoch||who!==account()?.id)throw Error('La cuenta cambió');
  let response=await request(jwt);if(response.status===401){jwt=await token(jwt);if(g!==epoch||who!==account()?.id)throw Error('La cuenta cambió');response=await request(jwt)}
  if(!response.ok){const data=await response.json().catch(()=>({}));const e=Error(response.status===404?'Nøise Share requiere la migración del servidor.':data.message||'No se pudo conectar con Nøise Share.');e.status=response.status;throw e}
  const data=await response.json();if(g!==epoch||who!==account()?.id)throw Error('La cuenta cambió');return data;
 }
 function transport(){const t=player.track,ok=t&&shareable(t);return {track:ok?t.id:null,entry:ok?String(player.currentEntryId||t.id):null,position:ok?Math.min(86400,Math.max(0,Number(player.position)||0)):0,playing:!!ok&&!player.loading&&!!player.wantPlay&&!player.audio.paused&&!player.audio.ended}}
 function merge(data){
  const previous=room?.id;room=data.room||null;if(data.roster!==roster){roster=data.roster||'';members=Array.isArray(data.members)?data.members:[]}
  invites=Array.isArray(data.invites)?data.invites:[];receivedAt=Date.now();serverMs=Number(data.server_ms)||receivedAt;phase='live';error='';
  if(previous&&previous!==room?.id){last=null;appliedEntry='';unlocked=false;if(!mutation)onNotice('Terminó tu sesión de Nøise Share.')}
  const current=new Set(invites.map(i=>i.id));for(const i of invites)if(!notified.has(i.id)){notified.add(i.id);onInvite(i)}for(const id of notified)if(!current.has(id))notified.delete(id);
  emit();
 }
 async function follow(){
  if(!room||host()||applying||!unlocked||!permitted())return;
  const r=room;if(!r.track_id){if(player.wantPlay)player.pause();return}
  const t=track(r.track_id);if(!t||!shareable(t)){error='La canción compartida no está disponible en tu biblioteca.';emit();return}
  const position=Math.min(Math.max(0,(t.duration||86401)-.2),sharePosition(r,serverMs,receivedAt));
  applying=true;
  try{
   if(player.track?.id!==t.id||appliedEntry!==r.entry_id){appliedEntry=r.entry_id||'';player.cancelCrossfade();player.shuffle=false;player.repeat=0;await player.load(t,[t],!!r.playing,position);if(r.playing&&!player.wantPlay){unlocked=false;emit()}return}
   if(player.loading)return;
   if(Math.abs(player.position-position)>(r.playing?1.8:.35))player.seek(position);
   if(!r.playing&&player.wantPlay)player.pause();
   else if(r.playing&&!player.wantPlay){await player.resume();if(!player.wantPlay){unlocked=false;emit()}}
  }finally{applying=false}
 }
 async function poll(){
  if(!permitted()){if(room||uid!==account()?.id)clear();return}
  if(uid!==account()?.id)clear();
  if(flight||mutation){schedule(500);return}
  const g=epoch;
  const task=(async()=>{
   try{
    if(host()){
     const next=transport(),now=Date.now(),send=shareNeedsPublish(next,last,now,force);
     if(send){force=false;const data=await rpc('publish',{p_room:room.id,p_track:next.track,p_entry:next.entry,p_position:next.position,p_playing:next.playing},g);last={...next,at:now};merge(data)}
     else merge(await rpc('snapshot',{},g));
    }else merge(await rpc('snapshot',{},g));
    await follow();
   }catch(e){if(g!==epoch)return;error=e.message;phase=e.status===404?'setup':'offline';emit()}
  })();
  flight=task;try{await task}finally{if(flight===task)flight=null;if(g===epoch)schedule(phase==='setup'?60000:room?2200:20000)}
 }
 function sync(){if(uid!==account()?.id||!permitted()){clear();if(!permitted())return}if(!timer&&!flight&&!mutation)schedule(0)}
 function observe(seek=false){if(!host()||!permitted()||mutation)return;force||=seek;if(shareNeedsPublish(transport(),last,Date.now(),force)&&!flight)schedule(100)}
 async function action(action,id){
  if(!permitted()||mutation)throw Error('Conecta tu cuenta para usar Nøise Share.');
  if(uid!==account()?.id)clear();
  mutation=true;emit();clearTimeout(timer);const g=epoch;
  try{
   if(flight)await flight;if(g!==epoch)throw Error('La cuenta cambió');
   const args={p_room:['accept','decline'].includes(action)?id:room?.id||null,p_user:['invite','remove'].includes(action)?id:null};
   if(action==='invite'&&!room){const t=transport();if(!t.track)throw Error('Reproduce una canción de tu catálogo para comenzar.');merge(await rpc('create',{},g));merge(await rpc('publish',{p_room:room.id,p_track:t.track,p_entry:t.entry,p_position:t.position,p_playing:t.playing},g));last={...t,at:Date.now()};args.p_room=room.id}
   merge(await rpc(action,args,g));
   if(action==='accept'){unlocked=true;appliedEntry='';await follow();if(room?.playing&&!player.wantPlay){unlocked=false;emit()}}
   if(action==='end'||action==='leave'){unlocked=false;appliedEntry=''}
  }catch(e){if(g===epoch){error=e.message;emit()}throw e}
  finally{if(g===epoch){mutation=false;emit();schedule(0)}}
 }
 async function unlock(){if(!room||host())return;unlocked=true;await follow();if(room?.playing&&!player.wantPlay)unlocked=false;emit()}
 return {info,sync,observe,action,unlock,stop:clear,guest:()=>!!room&&!host()};
}
