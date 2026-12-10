import {extractTags} from './audio-processing.js';
const BOT='DeezLoadApp',MAX=25*1024*1024;
export function spotifyTrackId(value){
 const v=String(value||'').trim(),uri=v.match(/^spotify:track:([A-Za-z0-9]{22})$/);if(uri)return uri[1];
 try{const u=new URL(v);if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.username||u.password||u.port)return null;return u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?track\/([A-Za-z0-9]{22})\/?$/)?.[1]||null}catch{return null}
}
// The server resolves the exact requested alias; the primary username may differ.
export function resolvedBotUser(resolved){
 const id=resolved?.peer?.userId;
 if(id==null)throw Error('El nombre consultado no corresponde a una cuenta de usuario de Telegram.');
 const user=resolved.users?.find(u=>u?.id!=null&&String(u.id)===String(id));
 if(!user)throw Error('Telegram no devolvió el perfil del destinatario.');
 if(user.bot!==true||user.deleted)throw Error('Telegram no identifica al destinatario como un bot activo.');
 if(user.accessHash==null)throw Error('Telegram no devolvió la autorización del destinatario.');
 return user;
}
export async function resolveStorePeer(client,api){
 const resolved=await client.invoke(new api.contacts.ResolveUsername({username:BOT.toLowerCase()}));
 const user=resolvedBotUser(resolved);
 return {peer:new api.InputPeerUser({userId:user.id,accessHash:user.accessHash}),username:user.username||user.usernames?.find(x=>x.active)?.username||BOT};
}
export function freshResponses(messages,after){
 return Array.from(messages||[]).filter(m=>!m.out&&Number.isSafeInteger(Number(m.id))&&Number(m.id)>after).sort((a,b)=>Number(a.id)-Number(b.id));
}
export function audioInfo(m){
 const d=m?.media?.document;if(!d)return null;
 const attrs=d.attributes||[],file=attrs.find(x=>typeof x.fileName==='string')?.fileName||'',audio=attrs.find(x=>typeof x.duration==='number'&&('title'in x||'performer'in x)&&!x.voice);
 const mime=String(d.mimeType||'').toLowerCase(),ext=file.match(/\.(mp3|m4a|flac|ogg|opus|wav|aac)$/i)?.[1]?.toLowerCase();
 if(!/^audio\//.test(mime)&&!ext)return null;
 if(!ext&&!/^audio\/(?:mpeg|mp3|mp4|x-m4a|flac|x-flac|ogg|opus|wav|x-wav|aac)$/.test(mime))return null;
 const size=Number(d.size);if(!Number.isSafeInteger(size)||size<=0)return null;
 const extension=ext||({'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/flac':'flac','audio/x-flac':'flac','audio/ogg':'ogg','audio/opus':'opus','audio/wav':'wav','audio/x-wav':'wav','audio/aac':'aac'}[mime]);
 const type=/^audio\//.test(mime)?mime:({mp3:'audio/mpeg',m4a:'audio/mp4',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',aac:'audio/aac'}[extension]);
 return {file,extension,type,size,title:audio?.title||'',artist:audio?.performer||''};
}

const PAGE=10,MAX_BATCH=150*1024*1024,MAX_HISTORY=500;
export function pageResults(rows,page=0){const total=Math.max(1,Math.ceil(rows.length/PAGE)),index=Math.max(0,Math.min(total-1,Number(page)||0));return {index,total,items:rows.slice(index*PAGE,(index+1)*PAGE)}}
export function pollFloor(after,cursor){return Math.max(after,Math.max(0,cursor-50))}
export function eligibleUpload(info){return !!info&&['mp3','m4a','wav'].includes(info.extension)&&info.size<=MAX}
const storageKey=uid=>'noise.telegram.local.v2.'+encodeURIComponent(uid);
function stored(uid){try{const v=JSON.parse(localStorage.getItem(storageKey(uid))||'null');return v&&typeof v.session==='string'&&v.session&&Number.isSafeInteger(v.apiId)&&/^[a-f0-9]{32}$/i.test(v.apiHash)?v:null}catch{return null}}
function put(uid,value){try{localStorage.setItem(storageKey(uid),JSON.stringify(value));return true}catch{return false}}
function remove(uid){try{localStorage.removeItem(storageKey(uid))}catch{}}
function make(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
function button(text,cls='secondary'){const b=make('button',text,cls);b.type='button';return b}
function errorText(e){const msg=String(e?.errorMessage||e?.message||'');if(/FLOOD_WAIT|FloodWait/i.test(msg))return 'Telegram limitó las consultas. Intenta más tarde.';if(/PASSWORD|PHONE_CODE|API_ID/i.test(msg))return 'Telegram rechazó los datos de acceso o el código.';return msg.replace(/[\r\n]/g,' ').slice(0,160)||'No se pudo completar la operación.'}
export function mountTelegramStore({host,account,importFiles,canImport=()=>true}){
 const uid=account();if(!host||!uid)return ()=>{};
 let client=null,api=null,peer=null,closed=false,busy=false,pending=null,timer=0,searchTimer=0,polling=false,cooldown=0,inlineEnabled=true,searchSerial=0,searchBusy=false,after=0,cursor=0,rows=new Map(),page=0,submitted=new Set(),record=stored(uid),urls=[],previewId=null;
 let suggestions=[],suggestionsPage=0,suggestionOffset='',suggestionQuery='';
 if(record){after=Math.max(0,Number(record.after)||0);submitted=new Set(Array.isArray(record.submitted)?record.submitted.filter(Number.isSafeInteger):[])}
 host.innerHTML='<section class="tg-store"><div class="tg-intro"><span class="tg-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M21 3 3 10l7 3 3 7 8-17ZM10 13l11-10" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg></span><div><h2>Telegram</h2><p class="sub" data-tg-connection>Conectando…</p></div><button type="button" class="secondary" data-tg-disconnect hidden>Desconectar</button></div><form data-tg-login class="settings-card tg-form" hidden><h3>Conectar cuenta</h3><label>API ID<input name="apiId" class="field" inputmode="numeric" autocomplete="off" required></label><label>API Hash<input name="apiHash" class="field" type="password" autocomplete="off" required></label><label>Teléfono<input name="phone" class="field" type="tel" autocomplete="off" placeholder="+52…" required></label><p class="sub"><a href="https://my.telegram.org/apps" target="_blank" rel="noopener noreferrer">Obtener credenciales</a></p><button type="submit" class="primary">Conectar Telegram</button></form><div data-tg-credential class="settings-card" hidden></div><div class="settings-card" data-tg-resolve hidden><button type="button" class="primary" data-tg-retry>Reintentar conexión</button><button type="button" class="secondary" data-tg-forget>Olvidar sesión local</button></div><div data-tg-main hidden><form data-tg-query class="tg-search"><label for="tg-query">Buscar canciones</label><div class="tg-searchbar"><input id="tg-query" class="field" name="link" type="search" autocomplete="off" placeholder="Canción, artista o link de Spotify" required maxlength="512"><button type="submit" class="primary">Buscar</button></div><p class="sub" data-tg-search-hint>Busca por nombre o pega un enlace individual.</p></form><div data-tg-suggestions hidden></div><div class="tg-results-head"><div><h2>Audios recibidos</h2><p class="sub" data-tg-count>0 audios</p></div><button type="button" class="secondary" data-tg-refresh>Actualizar</button></div><button type="button" class="primary tg-wide" data-tg-upload>Subir audios de respuesta</button><p class="sub" data-tg-status role="status" aria-live="polite"></p><progress data-tg-progress hidden style="width:100%"></progress><div data-tg-responses class="tg-messages"></div><div data-tg-results class="tg-audio-list"></div><div data-tg-pager></div><div data-tg-preview></div><button type="button" class="primary tg-wide" data-tg-all>Subir todos</button><p class="sub tg-footnote">Solo audio con permiso de descarga e importación. <a href="https://t.me/DeezLoadApp" target="_blank" rel="noopener noreferrer">Abrir chat</a></p></div><p data-tg-global class="sub" role="status" aria-live="polite"></p></section>';
 const q=s=>host.querySelector(s),login=q('[data-tg-login]'),credential=q('[data-tg-credential]'),main=q('[data-tg-main]'),query=q('[data-tg-query]'),input=q('#tg-query'),global=q('[data-tg-global]'),status=q('[data-tg-status]'),connection=q('[data-tg-connection]'),resolvePanel=q('[data-tg-resolve]'),suggest=q('[data-tg-suggestions]'),progress=q('[data-tg-progress]'),preview=q('[data-tg-preview]');
 const live=()=>!closed&&host.isConnected&&account()===uid;
 const note=s=>{if(live()){(main.hidden?global:status).textContent=String(s||'');if(!main.hidden)global.textContent=''}};
 function persist(){if(!record)return false;record.after=after;record.submitted=[...submitted].slice(-MAX_HISTORY);return put(uid,record)}
 function clearPreview(){preview.querySelector('audio')?.pause();preview.replaceChildren();for(const u of urls)URL.revokeObjectURL(u);urls=[];previewId=null}
 function refreshControls(){if(!live())return;for(const el of host.querySelectorAll('[data-tg-upload],[data-tg-all],[data-tg-refresh],[data-tg-query] button,[data-tg-disconnect]'))el.disabled=busy||!peer;const n=[...rows.values()].filter(m=>eligibleUpload(audioInfo(m))&&!submitted.has(Number(m.id))).length;for(const el of host.querySelectorAll('[data-tg-upload],[data-tg-all]'))el.disabled=busy||!n;q('[data-tg-all]').textContent='Subir todos'+(n?' ('+n+')':'')}
 function setBusy(value){busy=value;refreshControls();if(!value)progress.hidden=true}
 function stopPoll(){clearTimeout(timer);timer=0}
 function schedule(delay=4500){stopPoll();if(live()&&peer&&!document.hidden)timer=setTimeout(()=>void refresh(),Math.max(delay,cooldown-Date.now()))}
 function rememberSession(){if(!client||!record)return;const saved=client.session.save();if(typeof saved==='string'&&saved){record.session=saved;if(!persist())note('No se pudo guardar la sesión en este dispositivo.')}}
 function ask(label,type='text'){
  return new Promise((resolve,reject)=>{
   if(!live())return reject(Error('Cancelado'));credential.replaceChildren();credential.hidden=false;
   const form=make('form'),l=make('label',label),i=make('input'),ok=make('button','Continuar','primary'),cancel=button('Cancelar');i.className='field';i.type=type;i.required=true;i.autocomplete=type==='password'?'off':'one-time-code';l.append(i);form.append(l,ok,cancel);credential.append(form);i.focus();pending={reject};
   cancel.onclick=()=>{pending=null;i.value='';credential.hidden=true;reject(Error('Cancelado'))};
   form.onsubmit=e=>{e.preventDefault();e.stopPropagation();const v=i.value;i.value='';pending=null;credential.hidden=true;resolve(v)};
  })
 }
 async function disconnect(revoke=false,forget=false){
  stopPoll();clearTimeout(searchTimer);searchSerial++;pending?.reject(Error('Cancelado'));pending=null;credential.hidden=true;const old=client;client=null;peer=null;
  if(forget){remove(uid);record=null;after=0;cursor=0;submitted.clear();rows.clear();page=0}
  if(old){if(revoke)try{await old.invoke(new api.auth.LogOut())}catch{}try{await old.disconnect()}catch{}}
  if(live()){main.hidden=true;login.hidden=false;resolvePanel.hidden=true;q('[data-tg-disconnect]').hidden=true;connection.textContent='Sin conexión';login.reset();login.querySelector('button').disabled=false;setBusy(false)}
 }
 async function connect(saved,phone=''){
  if(busy||!live())return;setBusy(true);login.querySelector('button').disabled=true;global.textContent='Conectando a Telegram…';resolvePanel.hidden=true;
  try{
   const lib=await import('../vendor/telegram-browser.mjs');if(!live())return;
   api=lib.Api;const c=new lib.TelegramClient(new lib.StringSession(saved.session||''),saved.apiId,saved.apiHash,{connectionRetries:2,reconnectRetries:2,floodSleepThreshold:0});client=c;
   await c.start({phoneNumber:async()=>{if(!phone)throw Error('SESSION_EXPIRED');return phone},phoneCode:async()=>{if(!phone)throw Error('SESSION_EXPIRED');return ask('Código de Telegram')},password:async()=>ask('Contraseña de verificación en dos pasos','password'),emailAddress:async()=>ask('Correo de verificación','email'),emailVerification:async()=>ask('Código de correo'),onError:e=>{throw e}});
   if(!live()||client!==c){await c.disconnect();return}
   record={...saved,session:c.session.save()};rememberSession();
   const resolved=await resolveStorePeer(c,api);if(!live()||client!==c)return;
   peer=resolved.peer;connection.textContent='Conectado · @'+resolved.username;login.reset();login.hidden=true;main.hidden=false;q('[data-tg-disconnect]').hidden=false;global.textContent='';note('Esperando audios del bot.');
   if(!after){const recent=Array.from(await c.getMessages(peer,{limit:50})||[]);if(!live())return;const ids=recent.map(m=>Number(m.id)).filter(Number.isSafeInteger);if(ids.length){after=Math.max(0,Math.min(...ids)-1);for(const m of recent)capture(m);cursor=Math.max(...ids);persist()}}
   paint();void refresh();
  }catch(e){const msg=errorText(e),invalid=/SESSION_EXPIRED|AUTH_KEY_UNREGISTERED|SESSION_REVOKED/i.test(msg);await disconnect(false,invalid);if(live()){if(record&&!invalid){login.hidden=true;resolvePanel.hidden=false}note(invalid?'La sesión caducó. Conecta Telegram otra vez.':msg)}}
  finally{if(live()){login.querySelector('button').disabled=false;setBusy(false)}}
 }
 login.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();if(busy)return;const id=Number(login.elements.apiId.value),hash=login.elements.apiHash.value.trim(),phone=login.elements.phone.value.trim();if(!Number.isSafeInteger(id)||id<=0||!/^[a-f0-9]{32}$/i.test(hash)||!/^\+[1-9]\d{6,14}$/.test(phone)){note('Revisa las credenciales y el teléfono.');return}login.elements.apiHash.value='';void connect({apiId:id,apiHash:hash,session:''},phone)});
 q('[data-tg-retry]').onclick=()=>{if(record&&!busy)void connect(record)};
 q('[data-tg-forget]').onclick=()=>{if(!busy)void disconnect(false,true)};
 q('[data-tg-disconnect]').onclick=()=>{if(!busy&&confirm('¿Cerrar la sesión de Telegram en este dispositivo?')){clearPreview();void disconnect(true,true)}};
 function pager(container,n,current,change){container.replaceChildren();if(n<=1)return;const bar=make('div',undefined,'tg-pager'),prev=button('Anterior'),next=button('Siguiente');prev.disabled=current===0;next.disabled=current===n-1;prev.onclick=()=>change(current-1);next.onclick=()=>change(current+1);bar.append(prev,make('span',(current+1)+' / '+n,'sub'),next);container.append(bar)}
 function paint(){
  if(!live())return;const all=[...rows.values()].sort((a,b)=>Number(b.id)-Number(a.id)),files=all.filter(m=>audioInfo(m)),view=pageResults(files,page);page=view.index;
  q('[data-tg-count]').textContent=files.length+' '+(files.length===1?'audio':'audios')+' · '+files.filter(m=>submitted.has(Number(m.id))).length+' importados';
  const textRows=all.filter(m=>!audioInfo(m)&&m.message).slice(0,3),messages=q('[data-tg-responses]');messages.replaceChildren();for(const m of textRows){const el=make('p',String(m.message).slice(0,500),'sub');messages.append(el)}
  const list=q('[data-tg-results]');list.replaceChildren();if(!files.length)list.append(make('p','Los audios aparecerán aquí cuando el bot responda.','tg-empty sub'));
  for(const m of view.items){const info=audioInfo(m),id=Number(m.id),row=make('article',undefined,'tg-audio-row'),art=make('span','♫','tg-art'),copy=make('div',undefined,'tg-copy'),title=make('strong',info.title||info.file||'Audio'),meta=make('small',[info.artist,info.extension.toUpperCase(),(info.size/1e6).toFixed(2)+' MB'].filter(Boolean).join(' · '),'sub'),actions=make('div',undefined,'tg-row-actions'),play=button('Escuchar'),up=button(submitted.has(id)?'Importado':'Subir','primary');
   play.disabled=busy||info.size>MAX;up.disabled=busy||submitted.has(id)||!eligibleUpload(info);if(!eligibleUpload(info))meta.textContent+=' · No compatible con importador';
   play.onclick=()=>void listen(m);up.onclick=()=>void upload([m]);copy.append(title,meta);actions.append(play,up);row.append(art,copy,actions);list.append(row)
  }
  pager(q('[data-tg-pager]'),view.total,page,i=>{page=i;paint()});refreshControls()
 }
 function capture(m,allowOutgoing=false){const id=Number(m?.id);if(!Number.isSafeInteger(id)||id<=after||m.out&&!allowOutgoing&&String(m.viaBotId||'')!==String(peer?.userId||''))return false;const prev=rows.get(id);rows.set(id,m);return !prev||prev.message!==m.message||!!audioInfo(prev)!==!!audioInfo(m)}
 async function refresh(){
  if(!live()||!peer||!client||polling||document.hidden||Date.now()<cooldown){schedule();return}
  polling=true;const c=client,base=after,floor=pollFloor(base,cursor);
  try{
   let offsetId=0,changed=false,newest=cursor;for(let i=0;i<10;i++){const batch=await c.getMessages(peer,{limit:50,minId:floor,...(offsetId?{offsetId}:{})});if(!live()||client!==c||base!==after)return;const arr=Array.from(batch||[]);for(const m of arr){changed=capture(m)||changed;if(Number.isSafeInteger(Number(m.id)))newest=Math.max(newest,Number(m.id))}if(arr.length<50)break;const next=Math.min(...arr.map(x=>Number(x.id)).filter(Number.isSafeInteger));if(!Number.isFinite(next)||next===offsetId)break;offsetId=next}
   cursor=newest;if(rows.size>MAX_HISTORY){const ids=[...rows.keys()].sort((a,b)=>b-a);for(const id of ids.slice(MAX_HISTORY))rows.delete(id);changed=true}
   if(changed)paint();if(!busy&&changed)note('Respuestas actualizadas · '+[...rows.values()].filter(m=>audioInfo(m)).length+' audios.');
  }catch(e){if(live()){if(/FLOOD_WAIT|FloodWait/i.test(String(e?.errorMessage||e?.message)))cooldown=Date.now()+Math.max(30,Number(e.seconds)||60)*1000;note(errorText(e))}}
  finally{polling=false;schedule()}
 }
 q('[data-tg-refresh]').onclick=()=>void refresh();
 function onVisible(){if(document.hidden)stopPoll();else if(peer)void refresh()}
 document.addEventListener('visibilitychange',onVisible);
 async function fileFrom(m,report){
  const info=audioInfo(m);if(!info||info.size>MAX)throw Error('Audio no válido o superior a 25 MB.');
  const c=client,bytes=await c.downloadMedia(m,{progressCallback:(n,t)=>{if(live()&&report)report(Number(n),Number(t))}});
  if(!live()||client!==c)throw Error('Sesión interrumpida.');
  if(!bytes||typeof bytes==='string'||!Number.isFinite(bytes.byteLength)||bytes.byteLength<=0||bytes.byteLength>MAX)throw Error('Archivo no válido.');
  const name=(info.file||((info.artist?info.artist+' - ':'')+(info.title||'Audio')+'.'+info.extension)).replace(/[\\/:*?"<>|]/g,'_');
  return new File([bytes],name,{type:info.type})
 }
 async function listen(m){
  if(busy||!peer)return;setBusy(true);paint();clearPreview();progress.hidden=false;progress.removeAttribute('value');note('Descargando vista previa…');
  try{const file=await fileFrom(m,(n,t)=>{if(t>0){progress.max=t;progress.value=n}});const tags=await extractTags(file).catch(()=>({}));if(!live())return;const url=URL.createObjectURL(file);urls.push(url);previewId=Number(m.id);const card=make('div',undefined,'settings-card tg-preview');if(tags.cover){const u=URL.createObjectURL(tags.cover);urls.push(u);const img=make('img');img.src=u;img.alt='Portada';card.append(img)}const title=make('strong',tags.title||audioInfo(m).title||file.name);const audio=make('audio');audio.controls=true;audio.src=url;audio.preload='metadata';const save=make('a','Guardar archivo','secondary');save.href=url;save.download=file.name;card.append(title,audio,save);preview.append(card);note('Audio listo para escuchar.');preview.scrollIntoView({block:'nearest',behavior:'smooth'})}catch(e){note(errorText(e))}finally{setBusy(false);paint()}
 }
 async function upload(messages){
  if(busy||!peer||!live())return;if(!canImport()){note('Termina o limpia la importación actual antes de añadir más audios.');return}
  const todo=messages.filter(m=>eligibleUpload(audioInfo(m))&&!submitted.has(Number(m.id)));if(!todo.length)return;
  let used=0,batch=[];for(const m of todo){const size=audioInfo(m).size;if(used+size>MAX_BATCH)break;batch.push(m);used+=size}
  setBusy(true);paint();progress.hidden=false;let files=[],ids=[],errors=0;
  try{
   for(let i=0;i<batch.length;i++){if(!live())return;note('Recibiendo audio '+(i+1)+' de '+batch.length+'…');progress.max=batch.length;progress.value=i;
    try{const file=await fileFrom(batch[i],(n,t)=>{if(t>0)progress.value=i+Math.min(1,n/t)});files.push(file);ids.push(Number(batch[i].id))}catch(e){if(!live())return;errors++}
   }
   if(!files.length){note('No se pudo recibir ningún audio. Reintenta.');return}
   if(!canImport()){note('La cola de importación está ocupada. Reintenta.');return}
   note('Abriendo importación normal · '+files.length+' audios'+(errors?' · '+errors+' fallidos':'')+(todo.length>batch.length?' · Lote limitado a 150 MiB; pulsa Subir todos nuevamente para el resto.':''));
   const ok=await importFiles(files,orders=>{for(const i of orders)if(ids[i]!=null)submitted.add(ids[i]);persist();if(live())paint()});
   if(live()&&!ok)note('No se pudo iniciar la importación. Los audios permanecen disponibles.');
  }catch(e){note(errorText(e))}finally{setBusy(false);paint()}
 }
 const allUploads=()=>void upload([...rows.values()].sort((a,b)=>Number(a.id)-Number(b.id)));
 q('[data-tg-upload]').onclick=allUploads;q('[data-tg-all]').onclick=allUploads;
 async function submitLink(link){
  if(busy||!peer||!live())return;setBusy(true);paint();try{note('Enviando enlace…');const sent=await client.sendMessage(peer,{message:'https://open.spotify.com/track/'+link});if(!live())return;if(!after){after=Math.max(0,Number(sent.id)-1);persist()}note('Enlace enviado. Consultando respuestas del bot…');void refresh()}catch(e){note(errorText(e))}finally{setBusy(false);paint()}
 }
 function paintSuggestions(){
  suggest.replaceChildren();suggest.hidden=!suggestions.length;if(!suggestions.length)return;
  const view=pageResults(suggestions,suggestionsPage);suggestionsPage=view.index;const title=make('h3','Resultados de búsqueda');suggest.append(title);
  for(const item of view.items){const row=button('','tg-suggestion'),label=make('strong',String(item.title||item.result?.title||item.original?.title||item.description||'Resultado del bot')),desc=make('small',String(item.description||item.result?.description||item.original?.description||''),'sub');row.append(label,desc);row.onclick=()=>void choose(item);suggest.append(row)}
  const pg=make('div');pager(pg,view.total,suggestionsPage,i=>{suggestionsPage=i;paintSuggestions()});suggest.append(pg);
  if(suggestionOffset){const more=button('Más resultados');more.onclick=()=>void find(suggestionQuery,true);suggest.append(more)}
 }
 async function find(value,more=false){
  const term=value.trim();if(!live()||!peer||busy||!inlineEnabled||term.length<3||spotifyTrackId(term)||searchBusy)return;
  const serial=++searchSerial;searchBusy=true;q('[data-tg-search-hint]').textContent='Consultando sugerencias…';
  try{const result=await client.inlineQuery(BOT,term,peer,more?suggestionOffset:'');if(!live()||serial!==searchSerial||input.value.trim()!==term)return;const found=Array.from(result||[]);suggestions=more?[...suggestions,...found]:found;suggestionQuery=term;suggestionOffset=String(result.nextOffset||result.result?.nextOffset||'');if(!more)suggestionsPage=0;paintSuggestions();q('[data-tg-search-hint]').textContent=found.length?'Selecciona un resultado.':'Sin sugerencias. Puedes pegar un enlace de Spotify.'}
  catch(e){if(!live()||serial!==searchSerial)return;const msg=errorText(e);if(/BOT_INLINE_DISABLED|BOT_INVALID|INLINE_BOT_REQUIRED|BOT_METHOD_INVALID/i.test(msg))inlineEnabled=false;q('[data-tg-search-hint]').textContent='Búsqueda inline no disponible. Pega un enlace de Spotify.';suggestions=[];paintSuggestions()}
  finally{searchBusy=false;if(live()&&serial!==searchSerial&&!busy){clearTimeout(searchTimer);searchTimer=setTimeout(()=>void find(input.value),600)}}
 }
 async function choose(item){
  if(busy||!peer||!live())return;setBusy(true);paint();try{note('Solicitando resultado al bot…');const sent=await item.click(peer);if(!live())return;if(sent?.id)capture(sent,true);for(const update of sent?.updates||[])if(update.message?.id)capture(update.message,true);suggestions=[];suggest.hidden=true;paint();void refresh();note('Resultado solicitado. Esperando audios…')}catch(e){note(errorText(e))}finally{setBusy(false);paint()}
 }
 input.addEventListener('input',()=>{clearTimeout(searchTimer);searchSerial++;suggestions=[];suggestionOffset='';paintSuggestions();const value=input.value.trim();if(!spotifyTrackId(value)&&value.length>=3)searchTimer=setTimeout(()=>void find(value),650)});
 query.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();clearTimeout(searchTimer);const value=input.value.trim(),id=spotifyTrackId(value);if(id)void submitLink(id);else if(inlineEnabled)void find(value);else note('Pega un enlace individual de Spotify.')});
 if(record)void connect(record);else{login.hidden=false;connection.textContent='Sin conexión';global.textContent='Inicia sesión una vez para conservar tu conexión.'}
 return ()=>{closed=true;stopPoll();clearTimeout(searchTimer);document.removeEventListener('visibilitychange',onVisible);pending?.reject(Error('Vista cerrada'));pending=null;clearPreview();const old=client;client=null;peer=null;if(old)void old.disconnect().catch(()=>{})};
}
