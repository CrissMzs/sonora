const TOPIC='realtime:noise-social-v1';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const validId=v=>typeof v==='string'&&UUID.test(v);
export function liveActivity(r,now=Date.now()){return !!r&&validId(r.user_id)&&validId(r.listen_id)&&typeof r.track_id==='string'&&['playing','paused'].includes(r.status)&&Date.parse(r.expires_at)>now}
export function newerActivity(old,next){return !old||Date.parse(next.updated_at)>=Date.parse(old.updated_at)}
export function playbackStatus(p,canShare){const t=p.track;if(!t||!canShare(t)||(!p.bufferTail?.pcmOwner&&p.audio.ended)||p.loading)return null;return {track:t.id,entry:p.currentEntryId||t.id,playing:(p.bufferTail?.pcmOwner?p.playing:!p.audio.paused)&&!!p.wantPlay,remaining:Math.max(0,Math.ceil((p.duration||t.duration||0)-(p.position||0)))}}
export function activityPayload(now,old,{makeId,force=false}){
 if(!now||!now.playing){if(!old||old.status==='stopped')return null;const same=now&&now.track===old.track&&now.entry===old.entry;if(same&&old.status==='paused')return null;return {...old,status:same?'paused':'stopped',remaining:0}}
 const same=old&&old.status!=='stopped'&&now.track===old.track&&now.entry===old.entry;
 if(same&&old.status==='playing'&&!force)return null;
 return {track:now.track,entry:now.entry,listen:same?old.listen:makeId(),status:'playing',remaining:now.remaining};
}
export const socialSocketStale=(readyState,lastReceived,now=Date.now())=>readyState>=2||readyState===1&&lastReceived>0&&now-lastReceived>50000;
export const socialRetryDelay=attempt=>Math.min(60000,1500*2**Math.min(attempt,6));
export function createSocial({config,account,token,allowed,sharing,playback,getTop=()=>[],getRecent=()=>[],onChange,onNotice,onShareSignal=()=>{},onDeviceSignal=()=>{},canPublish=()=>true,onKaraokeSignal=()=>{},onKaraokeConnection=()=>{},onChatSignal=()=>{},onBlendSignal=()=>{},onPlaylistSignal=()=>{},onCatalogSignal=()=>{},onPermissionsSignal=()=>{},friendAllowed=allowed}){
 const activities=new Map(),notifications=new Map(),liked=new Set(),seen=new Set();
 let topRows=[],topEnabled=false,topReady=false,topBusy=false,topChanging=false,topRevision=0,topTimer=0,topSignature='';
 let profile=null,code='',people=new Map(),friendsReady=false,directoryTimer=0,directoryBusy=false,directoryAgain=false,directoryRevision=0,friendBusy=false;
 let friendSession=0,friendRevision=0,friendFlight=null,friendFetchedAt=0,friendError='',fallbackAttempted=false;
 let uid=null,ws=null,epoch=0,phase='idle',retry=0,blocked=false,reconnect=0,beat=0,joinTimer=0,expireTimer=0,serial=0,joinRef=null,beatRef=null,access=null,controller=null,published=null,desired=null,publishTimer=0,publishing=false,forcePublish=false;
 let karaokeRef=null,karaokeReady=false,karaokeTopic='',karaokeRetry=0,karaokeTimer=0,lastReceived=0,publishFailures=0;
 function karaokeState(value){if(karaokeReady!==value){karaokeReady=value;onKaraokeConnection(value)}}
 const emit=()=>onChange?.(),permitted=()=>!!account()?.id&&allowed(),current=g=>g===epoch&&uid===account()?.id&&permitted();
 function state(next){if(phase!==next){phase=next;emit();if(next==='connecting'||next==='setup')onShareSignal()}}
 function clearTransport(){
  clearTimeout(karaokeTimer);karaokeTimer=0;karaokeRetry=0;lastReceived=0;publishFailures=0;
  clearInterval(topTimer);topTimer=0;topRows=[];topEnabled=topReady=topBusy=topChanging=false;topSignature='';topRevision++;
  ++epoch;clearTimeout(reconnect);clearInterval(beat);clearTimeout(joinTimer);clearTimeout(publishTimer);clearTimeout(expireTimer);clearTimeout(directoryTimer);directoryTimer=0;directoryBusy=directoryAgain=false;directoryRevision++;reconnect=beat=joinTimer=publishTimer=expireTimer=0;
  controller?.abort();controller=null;const old=ws;ws=null;try{old?.close()}catch{}
  karaokeState(false);karaokeRef=null;karaokeTopic='';joinRef=beatRef=access=null;desired=null;publishing=false;forcePublish=false;
 }
 function stop({forget=false}={}){
  clearTransport();blocked=false;retry=0;activities.clear();liked.clear();published=null;
  if(forget){friendSession++;friendRevision++;friendFlight=null;friendFetchedAt=0;friendError='';fallbackAttempted=false;friendBusy=false;notifications.clear();seen.clear();uid=null;profile=null;code='';people.clear();friendsReady=false}
  state('idle');emit()
 }
 async function rpc(name,body,g=epoch,{valid=()=>current(g),signal=controller?.signal}={}){
  if(!valid())throw Error('Sin conexión');
  let jwt=await token();if(!valid())throw Error('Sin conexión');
  const c=new AbortController(),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});const timeout=setTimeout(abort,10000);if(signal?.aborted)abort();
  try{
  const request=jwt=>fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/noise_social_'+name,{method:'POST',headers:{apikey:config.supabaseKey,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(body||{}),signal:c.signal});
  let r=await request(jwt);if(r.status===401&&valid()){jwt=await token(jwt);if(!valid())throw Error('Sin conexión');r=await request(jwt)}
  if(!r.ok){const e=Error(r.status===403?'Activa Nøise Social para esta cuenta.':r.status===404?'Falta instalar la migración social.':name==='like'&&r.status===400?'La actividad ya cambió.':name==='add_friend'&&r.status===400?'Código de amigo inválido, propio o no disponible.':'No se pudo conectar con Nøise Social.');e.status=r.status;throw e}
  if(!valid())throw Error('La sesión cambió');const raw=await r.text();return raw?JSON.parse(raw):null
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}
 }
 async function publishTop(g=epoch){
  if(!topEnabled||!current(g))return;
  const ids=[...new Set(getTop().filter(x=>typeof x==='string'&&x.length>0&&x.length<=128))].slice(0,10);
  const recent=sharing()?[...new Set(getRecent().filter(x=>typeof x==='string'&&x.length>0&&x.length<=128))].slice(0,10):[];const signature=JSON.stringify([ids,recent]);if(signature===topSignature)return;
  const ok=await rpc('publish_top_v2',{p_tracks:ids,p_recent:recent},g);if(current(g)&&ok)topSignature=signature;
 }
 async function refreshTops(){
  if(phase!=='live'||!permitted()||topBusy||topChanging)return;const g=epoch,rev=topRevision;topBusy=true;
  try{
   const data=await rpc('top_snapshot',{},g);if(!current(g)||rev!==topRevision)return;
   if(!data||!Array.isArray(data.friends))return;
   const next=data.friends.filter(x=>validId(x.user_id)&&people.get(x.user_id)?.is_friend&&Array.isArray(x.tracks)).map(x=>({user_id:x.user_id,tracks:x.tracks.filter(id=>typeof id==='string'&&id.length<=128).slice(0,10),recent_tracks:(Array.isArray(x.recent_tracks)?x.recent_tracks:[]).filter(id=>typeof id==='string'&&id.length<=128).slice(0,10)})).sort((a,b)=>a.user_id.localeCompare(b.user_id));
   const changed=!topReady||topEnabled!==!!data.enabled||JSON.stringify(topRows)!==JSON.stringify(next);topReady=true;topEnabled=!!data.enabled;topRows=next;if(changed)emit();
   if(!topEnabled){topSignature='';const enabled=await rpc('set_top_sharing',{p_enabled:true},g);if(!current(g)||rev!==topRevision)return;topEnabled=!!enabled;}if(topEnabled)await publishTop(g);
  }catch{}finally{if(current(g))topBusy=false}
 }
 async function setTopSharing(enabled){
  if(phase!=='live'||!permitted()||!topReady||topChanging)throw Error('Conecta Nøise Social primero.');
  const g=epoch;topChanging=true;topRevision++;
  try{const result=await rpc('set_top_sharing',{p_enabled:!!enabled},g);if(!current(g))return false;topEnabled=!!result;topSignature='';emit();if(topEnabled)try{await publishTop(g)}catch{}return true}
  finally{if(current(g)){topChanging=false;emit();void refreshTops()}}
 }
 function expiration(){clearTimeout(expireTimer);expireTimer=0;const now=Date.now();let end=Infinity;const active=new Set();for(const r of activities.values())if(liveActivity(r,now)){active.add(r.listen_id);end=Math.min(end,Date.parse(r.expires_at))}for(const id of liked)if(!active.has(id))liked.delete(id);if(Number.isFinite(end))expireTimer=setTimeout(()=>{emit();expiration()},Math.max(30,end-now+20))}
 function mergeActivity(r){if(!friendsReady||!people.get(r?.user_id)?.is_friend||!r||!validId(r.user_id)||r.user_id===uid||!validId(r.listen_id)||!Number.isFinite(Date.parse(r.updated_at)))return;if(newerActivity(activities.get(r.user_id),r)){activities.set(r.user_id,r);expiration();emit()}}
 function mergeNotice(r,announce=true){
  if(!r||!validId(r.id)||r.recipient_id!==uid)return;
  if(notifications.get(r.id)?.read_at&&!r.read_at)return;notifications.set(r.id,r);
  if(!r.read_at&&!seen.has(r.id)){seen.add(r.id);if(announce)onNotice?.(r)}
  if(notifications.size>100){const sorted=[...notifications.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));notifications.clear();for(const n of sorted.slice(0,100))notifications.set(n.id,n)}
  if(seen.size>500)for(const id of seen){if(!notifications.has(id))seen.delete(id);if(seen.size<=500)break}
  emit()
 }
 function setDirectory(data){if(!data||data.profile?.user_id!==uid||!Array.isArray(data.people))throw Error('Falta instalar la migración de amistades.');profile=data.profile;code=typeof data.code==='string'?data.code:'';people=new Map(data.people.filter(p=>validId(p.user_id)&&p.user_id!==uid).map(p=>[p.user_id,p]));friendsReady=true;friendError='';friendRevision++;friendFetchedAt=Date.now();for(const id of activities.keys())if(!people.get(id)?.is_friend)activities.delete(id);expiration();emit()}
 // Friend management uses authenticated REST independently of the Realtime socket.
 function friendScope(){const id=account()?.id,session=friendSession;return {valid:()=>!!id&&id===uid&&id===account()?.id&&session===friendSession&&friendAllowed(),signal:null}}
 function loadFriends(force=false){
  if(uid!==account()?.id)sync();
  const scope=friendScope();if(!scope.valid())return Promise.resolve(false);
  if(friendBusy)return Promise.resolve(false);
  if(friendFlight)return friendFlight;
  if(!force&&friendsReady&&Date.now()-friendFetchedAt<5000)return Promise.resolve(true);
  const rev=friendRevision;friendError='';
  const task=Promise.resolve().then(async()=>{
   try{const data=await rpc('directory',{},epoch,scope);if(!scope.valid()||rev!==friendRevision||friendBusy)return false;setDirectory(data);return true}
   catch(e){if(scope.valid()&&rev===friendRevision){friendError=e.status===404?'No se encuentra la función de amistades en Supabase.':e.status===403?'Esta cuenta no tiene acceso a Nøise Social.':'No se pudo consultar tus amistades. Reintenta.'}return false}
   finally{if(friendFlight===task){friendFlight=null;emit()}}
  });friendFlight=task;emit();return task
 }
 function fallbackFriends(){if(!friendsReady&&!fallbackAttempted&&friendAllowed()){fallbackAttempted=true;void loadFriends()}}
 function refreshDirectory(invalidate=false){
  if(invalidate)directoryRevision++;
  if(!permitted())return;
  if(phase!=='live'){if(phase==='connecting')directoryAgain=true;return}
  if(directoryBusy||friendBusy){directoryAgain=true;return}
  if(directoryTimer)return;
  directoryTimer=setTimeout(async()=>{
   directoryTimer=0;const g=epoch,revision=directoryRevision;directoryBusy=true;
   try{
    const data=await rpc('snapshot',{},g);if(!current(g))return;
    if(data?.friendsVersion!==1){unavailable();return}
    if(revision!==directoryRevision||friendBusy){directoryAgain=true;return}
    setDirectory(data.directory);for(const r of data.activity||[])mergeActivity(r);void refreshTops();
   }catch{}finally{if(current(g)){directoryBusy=false;if(directoryAgain){directoryAgain=false;refreshDirectory()}}}
  },150)
 }
 async function friendMutation(name,body,apply){
  const scope=friendScope();if(!scope.valid()||!friendsReady)throw Error('Consulta tus amistades antes de continuar.');
  if(friendBusy)throw Error('Hay otra operación de amistad en curso.');
  const session=friendSession;friendBusy=true;directoryRevision++;friendRevision++;
  try{const result=await rpc(name,body,epoch,scope);if(!scope.valid())throw Error('La sesión cambió');directoryRevision++;friendRevision++;apply(result);return result}
  finally{if(session===friendSession){friendBusy=false;if(scope.valid()){if(phase==='live')refreshDirectory(true);else void loadFriends(true)}}}
 }
 const friendAction=(name,body)=>friendMutation(name,body,setDirectory);
 const rotateCode=()=>friendMutation('my_code',{p_rotate:true},result=>{code=String(result||'');emit()});
 function send(event,payload={},topic=TOPIC,ref=String(++serial)){if(ws?.readyState!==1)return false;try{ws.send(JSON.stringify({topic,event,payload,ref,join_ref:topic==='phoenix'?null:topic===karaokeTopic?karaokeRef:joinRef}));return true}catch{return false}}
 function unavailable(){clearTransport();blocked=true;activities.clear();state('setup');fallbackFriends();emit()}
 function reconnectLater(g){if(!current(g)||blocked)return;clearTransport();activities.clear();state('connecting');emit();fallbackFriends();reconnect=setTimeout(()=>{reconnect=0;void connect()},socialRetryDelay(retry++))}
 async function snapshot(g){
  try{const revision=directoryRevision;const data=await rpc('snapshot',{},g);if(!current(g))return;
   if(data?.friendsVersion!==1){unavailable();return}if(revision===directoryRevision&&!friendBusy)setDirectory(data.directory);else directoryAgain=true;
   for(const r of data?.activity||[])mergeActivity(r);
   const pending=(data?.notifications||[]).filter(r=>!r.read_at&&!seen.has(r.id));for(const r of data?.notifications||[])mergeNotice(r,false);
   liked.clear();for(const id of data?.liked||[])if(validId(id))liked.add(id);
   if(pending.length)onNotice?.(pending[0],pending.length);
   retry=0;fallbackAttempted=false;state('live');onShareSignal();onDeviceSignal();void refreshTops();clearInterval(topTimer);topTimer=setInterval(()=>void refreshTops(),300000);if(directoryAgain){directoryAgain=false;refreshDirectory()}observe(true);emit()
  }catch(e){if(current(g)){if([403,404].includes(e.status))unavailable();else reconnectLater(g)}}
 }
 async function connect(){
  if(!permitted()||blocked||ws||controller)return;
  uid=account().id;const g=++epoch;controller=new AbortController();state('connecting');
  try{
   access=await token();if(!current(g))return;
   const url=new URL(config.supabaseUrl.replace(/\/$/,'')+'/realtime/v1/websocket');url.protocol='wss:';url.searchParams.set('apikey',config.supabaseKey);url.searchParams.set('vsn','1.0.0');
   const socket=new WebSocket(url.href);ws=socket;let joined=false,subscribed=false,reading=false;
   function joinKaraoke(){if(!current(g)||ws!==socket||socket.readyState!==1)return;clearTimeout(karaokeTimer);karaokeRef=String(++serial);send('phx_join',{config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[]},access_token:access},karaokeTopic,karaokeRef);karaokeTimer=setTimeout(retryKaraoke,20000)}
   function retryKaraoke(){if(!current(g)||ws!==socket)return;clearTimeout(karaokeTimer);karaokeState(false);karaokeTimer=setTimeout(joinKaraoke,socialRetryDelay(karaokeRetry++))}
   const ready=()=>{if(joined&&subscribed&&!reading&&current(g)){reading=true;clearTimeout(joinTimer);void snapshot(g)}};
   joinTimer=setTimeout(()=>reconnectLater(g),30000);
   socket.onopen=()=>{if(!current(g)||ws!==socket)return;lastReceived=Date.now();karaokeTopic='realtime:noise-k-v1:'+uid;joinKaraoke();joinRef=String(++serial);send('phx_join',{config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[{event:'*',schema:'public',table:'noise_social_activity'},{event:'*',schema:'public',table:'noise_social_notifications',filter:'recipient_id=eq.'+uid},{event:'*',schema:'public',table:'noise_social_friendships'},{event:'*',schema:'public',table:'noise_social_profiles'},{event:'*',schema:'public',table:'noise_share_signals',filter:'user_id=eq.'+uid},{event:'*',schema:'public',table:'noise_device_signals',filter:'user_id=eq.'+uid}]},access_token:access},TOPIC,joinRef);
    beat=setInterval(async()=>{if(!current(g)||ws!==socket)return;if(beatRef||socialSocketStale(socket.readyState,lastReceived)||socket.readyState!==1){reconnectLater(g);return}beatRef=String(++serial);if(!send('heartbeat',{},'phoenix',beatRef)){reconnectLater(g);return}
     try{const next=await token();if(current(g)&&ws===socket&&next!==access){access=next;send('access_token',{access_token:next});if(karaokeReady)send('access_token',{access_token:next},karaokeTopic)}}catch{if(current(g))reconnectLater(g)}},25000)
   };
   socket.onmessage=e=>{if(!current(g)||ws!==socket)return;let m;try{m=JSON.parse(e.data)}catch{return}lastReceived=Date.now();
    if(m.topic==='phoenix'&&m.event==='phx_reply'&&m.ref===beatRef){beatRef=null;return}if(m.topic===karaokeTopic){if(m.event==='phx_reply'&&m.ref===karaokeRef){clearTimeout(karaokeTimer);karaokeTimer=0;if(m.payload?.status==='ok'){karaokeRetry=0;karaokeState(true)}else retryKaraoke()}else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='karaoke')onKaraokeSignal(m.payload.payload);else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='chat')onChatSignal(m.payload.payload);else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='blend-changed')onBlendSignal(m.payload.payload);else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='playlist-changed')onPlaylistSignal(m.payload.payload);else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='catalog-approved')onCatalogSignal(m.payload.payload);else if(m.event==='broadcast'&&karaokeReady&&m.payload?.event==='permissions-changed')onPermissionsSignal();else if(['phx_error','phx_close'].includes(m.event))retryKaraoke();return}if(m.topic!==TOPIC)return;
    if(m.event==='phx_reply'&&m.ref===joinRef){if(m.payload?.status!=='ok'){reconnectLater(g);return}joined=true;ready()}
    else if(m.event==='system'&&m.payload?.extension==='postgres_changes'){if(m.payload.status==='ok'){subscribed=true;ready()}else reconnectLater(g)}
    else if(m.event==='postgres_changes'){const d=m.payload?.data;if(!d||d.schema!=='public'||!['INSERT','UPDATE'].includes(d.type))return;if(d.table==='noise_social_activity')mergeActivity(d.record);else if(d.table==='noise_social_notifications')mergeNotice(d.record);else if(d.table==='noise_social_friendships'){if(d.record?.active===false){const other=d.record.user_a===uid?d.record.user_b:d.record.user_a;activities.delete(other);const person=people.get(other);if(person)people.set(other,{...person,is_friend:false,avatar:null});emit()}refreshDirectory(true)}else if(d.table==='noise_social_profiles')refreshDirectory(true);else if(d.table==='noise_share_signals'&&d.record?.user_id===uid)onShareSignal();else if(d.table==='noise_device_signals'&&d.record?.user_id===uid)onDeviceSignal(d.record)}
    else if(['phx_error','phx_close'].includes(m.event))reconnectLater(g)
   };
   socket.onerror=socket.onclose=()=>{if(current(g)&&ws===socket)reconnectLater(g)}
  }catch{if(current(g))reconnectLater(g)}
 }
 function sync(){const next=account()?.id||null;if(uid!==next){stop({forget:true});uid=next}if(!permitted()){if(ws||controller||reconnect||phase!=='idle')stop();return}if(!ws&&!controller&&!reconnect&&!blocked)void connect()}
 function wake(){sync();if(!permitted()||blocked)return;if(ws&&socialSocketStale(ws.readyState,lastReceived)){reconnectLater(epoch);return}if(reconnect){clearTimeout(reconnect);reconnect=0;void connect()}}
 function observe(force=false){
  if(!permitted()||phase!=='live'||!canPublish())return;
  desired=sharing()?playback():null;forcePublish=forcePublish||force;
  const changed=activityPayload(desired,published,{makeId:()=>null,force:forcePublish});
  if(!changed&&!publishing){forcePublish=false;return}
  if(!publishTimer&&!publishing)publishTimer=setTimeout(()=>{publishTimer=0;void flush()},220)
 }
 async function flush(){
  if(publishing||phase!=='live'||!permitted()||!canPublish())return;
  const g=epoch,next=activityPayload(desired,published,{makeId:()=>crypto.randomUUID(),force:forcePublish});forcePublish=false;if(!next)return;
  publishing=true;
  try{await rpc('publish',{p_track:next.track,p_listen:next.listen,p_status:next.status,p_remaining:next.remaining},g);if(current(g)){published=next;publishFailures=0}}
  catch(e){if(current(g)){if([400,403,404].includes(e.status)){published=next;forcePublish=false}else{forcePublish=true;publishTimer=setTimeout(()=>{publishTimer=0;void flush()},socialRetryDelay(publishFailures++))}}}
  finally{if(current(g)){publishing=false;observe()}}
 }
 async function like(row){if(phase!=='live'||!permitted()||!people.get(row.user_id)?.is_friend||!liveActivity(row)||liked.has(row.listen_id))return false;const g=epoch;liked.add(row.listen_id);emit();try{await rpc('like',{p_recipient:row.user_id,p_listen:row.listen_id},g);return current(g)}catch(e){if(current(g)){liked.delete(row.listen_id);emit()}throw e}}
 async function read(ids){if(phase!=='live'||!permitted()||!ids.length)return;const g=epoch;await rpc('read',{p_ids:ids.slice(0,100)},g);if(!current(g))return;for(const id of ids){const n=notifications.get(id);if(n&&!n.read_at)notifications.set(id,{...n,read_at:new Date().toISOString()})}emit()}
 function retryNow(){if(!permitted())return;stop();sync()}
 function info(){const now=Date.now();return {phase,profile,code,topReady,topEnabled,topChanging,tops:phase==='live'?topRows.filter(r=>people.get(r.user_id)?.is_friend):[],people:[...people.values()],friendsReady,friendsLoading:!!friendFlight||directoryBusy,friendsError:friendError,activity:phase==='live'&&friendsReady?[...activities.values()].filter(r=>people.get(r.user_id)?.is_friend&&liveActivity(r,now)).sort((a,b)=>Number(b.status==='playing')-Number(a.status==='playing')||Date.parse(b.updated_at)-Date.parse(a.updated_at)):[],notifications:[...notifications.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)),liked:new Set(liked)}}
 return {karaokeReady:()=>karaokeReady,sync,wake,stop,observe,like,read,retry:retryNow,info,loadFriends,refreshDirectory,refreshTops,setTopSharing,editProfile:(name,avatar)=>friendAction('edit_profile',{p_name:name,p_avatar:avatar}),addFriend:code=>friendAction('add_friend',{p_code:code}),removeFriend:id=>friendAction('remove_friend',{p_user:id}),rotateCode}
}
