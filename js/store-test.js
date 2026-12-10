import {extractTags} from './audio-processing.js';
export function spotifyTrackId(value){
 const raw=String(value||'').trim(),uri=raw.match(/^spotify:track:([A-Za-z0-9]{22})$/);if(uri)return uri[1];
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.port||u.username||u.password)return null;return u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?track\/([A-Za-z0-9]{22})\/?$/)?.[1]||null}catch{return null}
}
const MAX_BYTES=25*1024*1024;
export async function getStoreAudio({workerUrl,id,token,signal,request=fetch}){
 if(!/^[A-Za-z0-9]{22}$/.test(id||''))throw Error('Pega el enlace de una sola canción de Spotify.');
 const u=new URL(workerUrl.replace(/\/+$/,'')+'/store-test');u.searchParams.set('id',id);
 const r=await request(u,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});
 if(!r.ok){if(r.status===404)throw Error('Actualiza el Worker de Cloudflare para activar Tienda (Test).');throw Error((await r.text()).slice(0,220)||'Error de descarga: HTTP '+r.status)}
 if(!/^audio\/mpeg(?:;|$)/i.test(r.headers.get('Content-Type')||''))throw Error('El servidor no devolvió un archivo MP3.');
 if(Number(r.headers.get('Content-Length'))>MAX_BYTES)throw Error('El archivo excede 25 MB.');
 const reader=r.body?.getReader();if(!reader)throw Error('Respuesta sin audio.');let total=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES){await reader.cancel();throw Error('El archivo excede 25 MB.')}chunks.push(value)}}finally{reader.releaseLock()}
 if(!total)throw Error('El archivo de audio está vacío.');
 return new Blob(chunks,{type:'audio/mpeg'});
}
export function mountStoreTest({host,modal,workerUrl,account,token,offline=()=>false}){
 if(!host||!account())return;
 const uid=account();let active=null,closed=false,urls=[];
 host.innerHTML='<form data-store-form><label>Enlace de una canción de Spotify<input class="field" name="link" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://open.spotify.com/track/…" required></label><label class="setting-row" style="margin:12px 0"><span>Confirmo que tengo autorización para descargar esta canción.</span><input type="checkbox" name="permission" required></label><div class="inline-buttons"><button type="submit" class="primary">Descargar canción</button><button type="button" class="secondary" data-store-cancel hidden>Cancelar</button></div></form><p class="sub" role="status" data-store-status aria-live="polite">Solo una canción. No se subirá al catálogo automáticamente.</p><progress data-store-progress hidden aria-label="Descarga en proceso" style="width:100%"></progress><div data-store-result hidden></div>';
 const q=s=>host.querySelector(s),form=q('[data-store-form]'),submit=form.querySelector('[type=submit]'),cancel=q('[data-store-cancel]'),status=q('[data-store-status]'),progress=q('[data-store-progress]'),result=q('[data-store-result]');
 function clear(){result.querySelector('audio')?.pause();result.replaceChildren();result.hidden=true;for(const url of urls)URL.revokeObjectURL(url);urls=[]}
 function dispose(){closed=true;active?.abort();clear()}
 modal.addEventListener('close',dispose,{once:true});cancel.addEventListener('click',()=>active?.abort());
 const live=()=>!closed&&host.isConnected&&modal.open&&account()===uid;
 form.addEventListener('submit',async event=>{
  event.preventDefault();event.stopPropagation();
  if(active||!live())return;
  const id=spotifyTrackId(form.elements.link.value);
  if(!id){status.textContent='Enlace inválido. Usa un enlace de canción, no de álbum o playlist.';return}
  if(!form.elements.permission.checked){status.textContent='Confirma que tienes autorización.';return}
  if(offline()){status.textContent='Necesitas conexión a internet.';return}
  clear();const controller=new AbortController();active=controller;submit.disabled=true;cancel.hidden=false;progress.hidden=false;
  status.textContent='Buscando y descargando el audio…';
  const timer=setTimeout(()=>controller.abort(),180000);
  try{
   const access=await token();if(!live()||controller.signal.aborted)return;
   const blob=await getStoreAudio({workerUrl,id,token:access,signal:controller.signal});
   if(!live()||controller.signal.aborted)return;
   status.textContent='Leyendo metadatos y portada…';
   const tags=await extractTags(new File([blob],id+'.mp3',{type:'audio/mpeg'})).catch(()=>({}));
   if(!live()||controller.signal.aborted)return;
   const url=URL.createObjectURL(blob);urls.push(url);
   const card=document.createElement('div');card.className='settings-card';
   if(tags.cover){const image=document.createElement('img'),cover=URL.createObjectURL(tags.cover);urls.push(cover);image.src=cover;image.alt='Portada';image.style.cssText='width:112px;height:112px;border-radius:14px;object-fit:cover;display:block;margin-bottom:12px';card.append(image)}
   const title=document.createElement('h2');title.textContent=tags.title||'Canción descargada';card.append(title);
   const meta=document.createElement('p');meta.className='sub';meta.textContent=[tags.artist,tags.album,(blob.size/1e6).toFixed(2)+' MB · MP3'].filter(Boolean).join(' · ');card.append(meta);
   const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=url;audio.style.width='100%';card.append(audio);
   const save=document.createElement('a');save.className='secondary';save.href=url;save.download=((tags.artist?tags.artist+' - ':'')+(tags.title||id)).replace(/[\\/:*?"<>|]/g,'_')+'.mp3';save.textContent='Guardar MP3';save.style.cssText='display:inline-flex;margin-top:12px';card.append(save);
   result.replaceChildren(card);result.hidden=false;status.textContent='Descarga completada. Revisa la coincidencia antes de guardar.';
  }catch(e){if(live())status.textContent=controller.signal.aborted?'Descarga cancelada o tiempo agotado.':e.message||'No se pudo descargar.'}
  finally{clearTimeout(timer);if(active===controller)active=null;if(live()){submit.disabled=false;cancel.hidden=true;progress.hidden=true;if(controller.signal.aborted&&status.textContent.includes('…'))status.textContent='Descarga cancelada o tiempo agotado.'}}
 });
}
