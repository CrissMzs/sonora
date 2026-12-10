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
export function mountTelegramStore({host,modal,account}){
 if(!host||!account())return;
 const uid=account();let client=null,api=null,peer=null,closed=false,busy=false,pending=null,urls=[],lastSent=0,requestEpoch=0,seen=new Set();
 host.innerHTML='<p class="sub">Sesión temporal de Telegram: los datos de acceso no se guardan ni se envían a Nøise, Supabase o Cloudflare. Usa preferentemente una cuenta de prueba. Solo descarga grabaciones con permiso.</p><form data-tg-login><label>API ID<input name="apiId" class="field" inputmode="numeric" autocomplete="off" required></label><label>API Hash<input name="apiHash" class="field" type="password" autocomplete="off" required></label><label>Teléfono con código de país<input name="phone" class="field" type="tel" autocomplete="off" placeholder="+52…" required></label><p class="sub"><a href="https://my.telegram.org" target="_blank" rel="noopener noreferrer">Obtener API ID y API Hash</a></p><button type="submit" class="primary">Conectar Telegram</button></form><div data-tg-credential hidden></div><div data-tg-resolve hidden><p class="sub">La sesión está conectada. Puedes volver a verificar el destinatario sin introducir otro código.</p><div class="inline-buttons"><button type="button" class="primary" data-tg-retry>Reintentar verificación</button><button type="button" class="secondary" data-tg-logout>Desconectar</button></div></div><form data-tg-query hidden><label>Enlace de canción Spotify<input class="field" name="link" type="text" inputmode="url" autocomplete="off" required placeholder="https://open.spotify.com/track/…"></label><label class="setting-row"><span>Tengo autorización para descargar este audio.</span><input name="permission" type="checkbox" required></label><div class="inline-buttons"><button type="submit" class="primary">Consultar canción</button><button type="button" class="secondary" data-tg-start>Iniciar bot (/start)</button><button type="button" class="secondary" data-tg-disconnect>Cerrar sesión</button></div></form><p class="sub" role="status" aria-live="polite" data-tg-status></p><progress hidden data-tg-progress style="width:100%"></progress><div data-tg-responses></div><div data-tg-result></div><a href="https://t.me/DeezLoadApp" target="_blank" rel="noopener noreferrer">Abrir chat en Telegram</a>';
 const q=s=>host.querySelector(s),login=q('[data-tg-login]'),query=q('[data-tg-query]'),credential=q('[data-tg-credential]'),status=q('[data-tg-status]'),responses=q('[data-tg-responses]'),result=q('[data-tg-result]'),progress=q('[data-tg-progress]');
 const resolvePanel=q('[data-tg-resolve]'),retry=q('[data-tg-retry]');
 const live=()=>!closed&&host.isConnected&&modal.open&&account()===uid;
 const note=s=>{if(live())status.textContent=String(s||'')};
 function clearAudio(){result.querySelector('audio')?.pause();result.replaceChildren();for(const u of urls)URL.revokeObjectURL(u);urls=[]}
 function unlock(){busy=false;if(live()){for(const e of query.querySelectorAll('button,input'))e.disabled=false;progress.hidden=true}}
 function lock(){busy=true;for(const e of query.querySelectorAll('button,input'))e.disabled=true}
 async function forget(revoke=false){
  requestEpoch++;pending?.reject(Error('Cancelado'));pending=null;credential.hidden=true;const old=client;client=null;peer=null;lastSent=0;seen.clear();
  if(old){if(revoke)try{await old.invoke(new api.auth.LogOut())}catch{note('No se pudo revocar la sesión. Revócala en Telegram → Dispositivos.')}try{await old.disconnect()}catch{}}
  clearAudio();responses.replaceChildren();if(live()){query.hidden=true;resolvePanel.hidden=true;login.hidden=false;login.reset();login.querySelector('button').disabled=false;unlock()}
 }
 modal.addEventListener('close',()=>{closed=true;void forget(false)},{once:true});
 function ask(label,type='text'){
  return new Promise((resolve,reject)=>{
   if(!live())return reject(Error('Cancelado'));
   credential.replaceChildren();credential.hidden=false;
   const form=document.createElement('form'),l=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button'),cancel=document.createElement('button');
   l.textContent=label;input.type=type;input.className='field';input.autocomplete=type==='password'?'off':'one-time-code';input.required=true;l.append(input);button.textContent='Continuar';button.className='primary';cancel.textContent='Cancelar';cancel.type='button';cancel.className='secondary';form.append(l,button,cancel);credential.append(form);input.focus();
   pending={reject};cancel.onclick=()=>{pending=null;input.value='';credential.hidden=true;reject(Error('Cancelado'))};
   form.onsubmit=e=>{e.preventDefault();e.stopPropagation();const v=input.value;input.value='';pending=null;credential.hidden=true;resolve(v)};
  });
 }
 function errorText(e){const code=String(e?.errorMessage||e?.message||'');if(/FLOOD_WAIT|FloodWait/i.test(code))return 'Telegram limitó las consultas. Espera antes de volver a intentar.';if(/PASSWORD|PHONE_CODE|API_ID/i.test(code))return 'Telegram rechazó los datos de acceso o el código.';return 'No se pudo completar la operación de Telegram. '+code.replace(/[\r\n]/g,' ').slice(0,140)}
 async function verifyDestination(c){
  if(!live()||client!==c)return;
  login.hidden=true;resolvePanel.hidden=false;retry.disabled=true;
  note('Sesión conectada. Verificando el destinatario en Telegram…');
  try{
   const resolved=await resolveStorePeer(c,api);
   if(!live()||client!==c)return;
   peer=resolved.peer;resolvePanel.hidden=true;query.hidden=false;
   note('Telegram conectado · @'+resolved.username+'. Si es tu primera vez, pulsa Iniciar bot.');
  }catch(e){if(live()&&client===c)note('Inicio de sesión correcto. '+errorText(e))}
  finally{retry.disabled=false}
 }
 retry.onclick=async()=>{if(busy||!client||!live())return;busy=true;try{await verifyDestination(client)}finally{busy=false}};
 q('[data-tg-logout]').onclick=async()=>{if(!busy){await forget(true);note('Sesión cerrada.')}};
 login.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(client||busy||!live())return;
  const id=Number(login.elements.apiId.value),hash=login.elements.apiHash.value.trim(),phone=login.elements.phone.value.trim();
  if(!Number.isSafeInteger(id)||id<=0||!/^[a-f0-9]{32}$/i.test(hash)||!/^\+[1-9]\d{6,14}$/.test(phone)){note('Revisa API ID, API Hash y teléfono internacional.');return}
  busy=true;login.querySelector('button').disabled=true;note('Cargando cliente MTProto…');
  try{
   const lib=await import('../vendor/telegram-browser.mjs');if(!live())return;
   api=lib.Api;const c=new lib.TelegramClient(new lib.MemorySession(),id,hash,{connectionRetries:2,floodSleepThreshold:0});client=c;login.elements.apiHash.value='';
   note('Conectando directamente a Telegram…');
   await c.start({phoneNumber:async()=>phone,phoneCode:async()=>ask('Código recibido en Telegram'),password:async()=>ask('Contraseña de verificación en dos pasos','password'),emailAddress:async()=>ask('Correo de verificación','email'),emailVerification:async()=>ask('Código de correo'),onError:e=>{throw e}});
   if(!live()||client!==c){await c.disconnect();return}
   login.reset();await verifyDestination(c);
  }catch(e){const message=errorText(e);await forget();note(message)}
  finally{busy=false;if(live())login.querySelector('button').disabled=false}
 });
 q('[data-tg-disconnect]').onclick=async()=>{if(!busy){await forget(true);note('Sesión local cerrada. Verifica Dispositivos en Telegram si deseas revocarla.')}};
 async function download(m,info,epoch){
  if(!live()||epoch!==requestEpoch||!client)return;
  if(info.size>MAX){note('El archivo supera 25 MB. Usa Telegram para guardarlo.');return}
  lock();clearAudio();progress.hidden=false;progress.max=1;progress.removeAttribute('value');note('Descargando audio recibido desde Telegram…');
  try{
   const c=client,bytes=await c.downloadMedia(m,{progressCallback:(received,total)=>{if(live()&&epoch===requestEpoch){const n=Number(total);if(n>0)progress.value=Math.min(1,Number(received)/n)}}});
   if(!live()||epoch!==requestEpoch||client!==c)return;
   if(!bytes||typeof bytes==='string'||!Number.isFinite(bytes.byteLength)||bytes.byteLength<=0||bytes.byteLength>MAX)throw Error('Audio no válido.');
   const file=new File([bytes],info.file||'cancion.'+info.extension,{type:info.type}),tags=await extractTags(file).catch(()=>({}));
   if(!live()||epoch!==requestEpoch)return;
   const url=URL.createObjectURL(file);urls.push(url);
   const card=document.createElement('div');card.className='settings-card';
   if(tags.cover){const cover=URL.createObjectURL(tags.cover);urls.push(cover);const img=document.createElement('img');img.src=cover;img.alt='Portada';img.style.cssText='width:112px;height:112px;object-fit:cover;border-radius:14px';card.append(img)}
   const title=document.createElement('h2');title.textContent=tags.title||info.title||info.file||'Audio recibido';card.append(title);
   const meta=document.createElement('p');meta.className='sub';meta.textContent=[tags.artist||info.artist,tags.album,(file.size/1e6).toFixed(2)+' MB',info.extension.toUpperCase()].filter(Boolean).join(' · ');card.append(meta);
   const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=url;audio.style.width='100%';card.append(audio);
   const save=document.createElement('a');save.href=url;save.download=(info.file||((tags.title||info.title||'cancion')+'.'+info.extension)).replace(/[\\/:*?"<>|]/g,'_');save.className='secondary';save.textContent='Guardar archivo';card.append(save);result.append(card);
   note('Audio recibido. Revisa que coincida con tu canción; no se añadió al catálogo.');
  }catch(e){note(errorText(e))}finally{unlock()}
 }
 function show(m,epoch){
  const id=Number(m.id);if(seen.has(id))return;seen.add(id);
  const card=document.createElement('div');card.className='settings-card';
  const msg=document.createElement('p');msg.textContent=String(m.message||'Respuesta del bot').slice(0,1500);card.append(msg);
  const info=audioInfo(m);
  if(info){const button=document.createElement('button');button.type='button';button.className='primary';button.textContent='Recibir '+(info.file||info.title||'audio')+' · '+(info.size/1e6).toFixed(2)+' MB';button.onclick=()=>{if(!busy&&query.elements.permission.checked)void download(m,info,epoch);else note('Confirma autorización y espera la consulta.');};card.append(button)}
  if(m.replyMarkup){const hint=document.createElement('p');hint.className='sub';hint.textContent='El bot incluye opciones interactivas. Ábrelas en Telegram y pulsa Actualizar respuestas aquí.';card.append(hint)}
  responses.append(card);
 }
 async function poll(epoch,after,seconds=75){
  const deadline=Date.now()+seconds*1000;
  while(live()&&client&&requestEpoch===epoch&&Date.now()<deadline){
   const c=client,rows=await c.getMessages(peer,{limit:25,minId:after});if(!live()||epoch!==requestEpoch||client!==c)return;
   const incoming=freshResponses(rows,after);for(const m of incoming)show(m,epoch);
   const files=incoming.filter(m=>audioInfo(m));
   if(files.length===1&&query.elements.permission.checked){await download(files[0],audioInfo(files[0]),epoch);return}
   if(files.length>1){note('Hay varios audios; selecciona el correcto.');return}
   if(incoming.length)note('Respuesta recibida; esperando el archivo de audio…');
   if(seconds===0)return;
   await new Promise(r=>setTimeout(r,4000));
  }
  if(live()&&epoch===requestEpoch)note('No llegó un archivo en el tiempo de prueba. Revisa las respuestas o el chat de Telegram.');
 }
 const refresh=document.createElement('button');refresh.type='button';refresh.className='secondary';refresh.textContent='Actualizar respuestas';query.append(refresh);
 refresh.onclick=async()=>{if(busy||!lastSent||!client)return;lock();try{await poll(requestEpoch,lastSent,15)}catch(e){note(errorText(e))}finally{unlock()}};
 q('[data-tg-start]').onclick=async()=>{if(busy||!client||!live())return;lock();try{await client.sendMessage(peer,{message:'/start'});note('Se envió /start. Consulta una canción cuando el bot esté listo.')}catch(e){note(errorText(e))}finally{unlock()}};
 query.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(busy||!client||!live())return;
  const id=spotifyTrackId(query.elements.link.value);if(!id||!query.elements.permission.checked){note('Enlace de canción inválido o autorización pendiente.');return}
  lock();const epoch=++requestEpoch;seen.clear();responses.replaceChildren();clearAudio();note('Enviando enlace al bot…');
  try{const c=client,sent=await c.sendMessage(peer,{message:'https://open.spotify.com/track/'+id});if(!live()||requestEpoch!==epoch)return;lastSent=Number(sent.id);note('Esperando respuesta de @'+BOT+'…');await poll(epoch,lastSent)}catch(e){note(errorText(e))}finally{unlock()}
 });
}
