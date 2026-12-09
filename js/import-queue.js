import * as cloud from './cloud.js';import {runImportPipeline,UPLOAD_CONCURRENCY} from './import-pipeline.js';import {planImport,playlistImportResult} from './import-dedup.js';
import {decodeAudio,encodeAudio,CLOUD_QUALITY} from './audio-processing.js';import {reviewArtists,fillAlbumArtists,albumSort,albumArtist,numberTag,nameKey,canonicalNames,canonicalFields} from './music-metadata.js';

const accept='.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav';
const normalize=nameKey;
const albumKey=r=>normalize(r.album)&&normalize(r.album)!=='sencillos'?JSON.stringify([normalize(albumArtist(r)),normalize(r.album)]):'';
const hashBlob=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
const compare=(a,b)=>String(a.album||'Sencillos').localeCompare(String(b.album||'Sencillos'),'es',{sensitivity:'base'})||String(albumArtist(a)).localeCompare(String(albumArtist(b)),'es',{sensitivity:'base'})||albumSort(a,b)||a.order-b.order;
export function createImporter({inspect,getCatalog,refreshCatalog,onTrack,onBatch,notify,icon,esc,fmt,bytes,canStart}){
 const modal=document.getElementById('import-dialog'),body=modal.querySelector('.import-content'),top=document.querySelector('.upload-button');
 let rows=[],reading=false,running=false,reviewing=false,owner=null,message='',expanded=new Set(),generation=0,selectedCount=0,readCount=0,groupDirty=false,topActive=null,offered=false;
 const coverRefs=new Map(),legacyRefs=new Map(),coverTasks=new Map();
 const editable=r=>['ready','error'].includes(r.status)&&!!r.file;
 const label=r=>({ready:'Lista para subir',pending:'En espera',decoding:'Decodificando',decoded:'Lista para comprimir',encoding:'Comprimiendo',cover:'Preparando portada',uploading:'Subiendo',completed:'Completado',duplicate:'Ya estaba en tu biblioteca',checking:'Buscando duplicados',invalid:'No compatible',error:'Error · reintentar'})[r.status]||'Preparando';
 const complete=()=>rows.filter(r=>r.status==='completed'||r.status==='duplicate').length;
 const activeUploads=()=>rows.filter(r=>r.status==='uploading').length;
 const activeStages=()=>rows.filter(r=>r.status==='decoding').length+' decodificando · '+rows.filter(r=>r.status==='encoding').length+' comprimiendo · '+activeUploads()+' de '+UPLOAD_CONCURRENCY+' subiendo';
 function refreshTop(){
  const active=running||reading,failed=rows.some(r=>r.status==='error'||r.status==='invalid');
  top.classList.toggle('import-busy',active);top.classList.toggle('import-attention',!active&&failed);
  const text=active?(reading?'Leyendo archivos':'Importando '+complete()+' de '+rows.length+' · '+activeUploads()+' subidas activas'):'Importar música';
  if(topActive!==active){top.innerHTML=active?'<span class="import-spinner" aria-hidden="true"></span>':icon('plus');topActive=active}
  top.setAttribute('aria-label',text);top.title=text;top.setAttribute('aria-busy',String(active));
 }
 function visible(){return modal.open}
 function close(){if(visible())modal.close()}
 function reset(){
  generation++;for(const r of rows)if(r.preview)URL.revokeObjectURL(r.preview);
  rows=[];offered=false;expanded.clear();coverRefs.clear();legacyRefs.clear();coverTasks.clear();message='';owner=null;groupDirty=false;selectedCount=0;readCount=0;refreshTop();
 }
 function open(){
  if(!running&&!reading&&!rows.length&&!canStart())return;
  if(!modal.open)modal.showModal();render();
 }
 function inputFields(r,disabled){
  return ['title','artist','album','albumArtist','trackNumber','discNumber'].map((k,i)=>'<label>'+['Título','Artista','Álbum','Artista del álbum','Número de pista','Disco'][i]+'<input class="field" data-import-field="'+k+'" data-row="'+esc(r.id)+'" '+(i>=4?'type="number" min="1" max="999" inputmode="numeric"':'maxlength="120"')+' value="'+esc(r[k]||'')+'"'+(disabled?' disabled':'')+(k==='title'?' required':'')+' placeholder="'+['Título','Desconocido','Sencillos','Artista principal','Sin número','1'][i]+'"></label>').join('');
 }
 function preview(r){return '<span class="import-cover">'+(r.preview?'<img src="'+esc(r.preview)+'" alt="">':icon('music'))+'</span>'}
 function rowMarkup(r,single){
  const status='<span class="import-row-status" role="status">'+esc(r.detail||label(r))+'</span>';
  const progress='<progress class="import-row-progress" max="100" value="'+(Number(r.progress)||0)+'"'+(['decoding','encoding','cover','uploading'].includes(r.status)?'':' hidden')+'></progress>';
  const summary='<span class="import-row-main">'+preview(r)+'<span class="import-row-copy"><strong>'+esc(r.title||r.fileName)+'</strong><small>'+esc((r.artist||'Desconocido')+' · '+(r.duration?fmt(r.duration):'—'))+'</small>'+status+'</span><span class="import-row-state">'+(['completed','duplicate'].includes(r.status)?icon('check'):running?'<span class="import-small-spinner'+(['decoding','encoding','cover','uploading'].includes(r.status)?' active':'')+'"></span>':icon('down'))+'</span></span>';
  const details=inputFields(r,!editable(r)||running||reading);
  if(single)return '<div class="import-row import-single '+r.status+'" data-import-row="'+esc(r.id)+'">'+summary+progress+'<p class="import-filename">'+esc(r.fileName)+'</p><p class="import-info">'+esc(r.duration?fmt(r.duration)+' · '+bytes(r.size)+' original → '+bytes(r.duration*16000)+' aprox. en R2'+(r.preview?' · Portada detectada':''):'No se pudo leer el audio')+'</p>'+details+'</div>';
  return '<details class="import-row '+r.status+'" data-import-row="'+esc(r.id)+'"'+(expanded.has(r.id)?' open':'')+'><summary>'+summary+'</summary>'+progress+'<div class="import-row-fields">'+details+'</div></details>';
 }
 function grouped(){
  const groups=new Map();for(const r of [...rows].sort(compare)){const key=JSON.stringify([normalize(r.album||'Sencillos'),normalize(albumArtist(r))]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
  return [...groups.values()];
 }
 function render(){
  refreshTop();if(!visible())return;
  const ready=rows.filter(editable).length,done=complete();
  modal.querySelector('h2').textContent=rows.length>1?'Importar canciones':'Importar canción';
  let html='<p class="import-description">Sonora decodifica por adelantado, comprime hasta dos canciones en paralelo y sube hasta tres a la vez (MP3 de 128 kbps).</p>';
  if(!running&&!reading&&(!rows.length||!rows.some(r=>['completed','duplicate'].includes(r.status))))html+='<label class="import-file-label">Archivos de audio<input class="field" type="file" id="import-files" accept="'+accept+'" multiple></label><small class="import-info">MP3, M4A o WAV · hasta 25 MiB y 20 minutos por canción</small>';
  if(reading)html+='<p role="status">Leyendo metadatos… '+readCount+' / '+selectedCount+'</p>';
  if(rows.length===1)html+=rowMarkup(rows[0],true);
  else if(rows.length>1)html+='<div class="import-list">'+grouped().map(group=>'<section class="import-album"><h3>'+esc(group[0].album||'Sencillos')+'</h3><p>'+esc(albumArtist(group[0]))+' · '+group.length+' canciones</p>'+group.map(r=>rowMarkup(r,false)).join('')+'</section>').join('')+'</div>';
  if(running)html+='<p id="import-active-count" class="import-info" role="status">'+esc(activeStages())+'</p>';
  if(running||done||rows.length>1)html+='<div class="import-total"><strong id="import-total-text">'+done+' de '+rows.length+' procesadas</strong><progress id="import-total-progress" max="'+Math.max(1,rows.length)+'" value="'+done+'"></progress></div>';
  html+='<p id="import-message" role="status" aria-live="polite">'+esc(message)+'</p>';
  html+='<div class="dialog-actions import-actions"><button type="button" class="secondary" data-import-command="close">'+(running||reading?'Minimizar':done?'Cerrar':'Cancelar')+'</button>';
  if(!running&&!reading&&ready)html+='<button type="button" class="primary" data-import-command="start">'+icon('cloud')+(rows.some(r=>r.status==='error')?'Reintentar / continuar':rows.length===1?'Subir canción':'Subir '+ready+' canciones')+'</button>';
  if(!running&&!reading&&rows.length)html+='<button type="button" class="secondary" data-import-command="new">Nueva selección</button>';
  html+='</div>';body.innerHTML=html;
 }
 function update(r){
  refreshTop();if(!visible())return;
  const el=body.querySelector('[data-import-row="'+r.id+'"]');
  if(el){el.className='import-row '+(rows.length===1?'import-single ':'')+r.status;const status=el.querySelector('.import-row-status');status.textContent=r.detail||label(r);const progress=el.querySelector('.import-row-progress');progress.hidden=!['decoding','encoding','cover','uploading'].includes(r.status);progress.value=Number(r.progress)||0;el.querySelector('.import-row-state').innerHTML=['completed','duplicate'].includes(r.status)?icon('check'):['decoding','encoding','cover','uploading'].includes(r.status)?'<span class="import-small-spinner active"></span>':icon('down')}
  const active=body.querySelector('#import-active-count');if(active)active.textContent=activeStages();
  const total=body.querySelector('#import-total-text');if(total)total.textContent=complete()+' de '+rows.length+' procesadas';const meter=body.querySelector('#import-total-progress');if(meter)meter.value=complete();
 }
 async function select(files){
  if(running||reading||reviewing||!files.length||!canStart())return;reset();owner=cloud.account()?.id;const gen=generation;reading=true;selectedCount=files.length;render();
  try{
   for(let i=0;i<files.length;i++){
    if(generation!==gen||cloud.account()?.id!==owner)break;
    const file=files[i],r={id:crypto.randomUUID(),order:i,file,fileName:file.name,size:file.size,title:file.name.replace(/\.[^.]+$/,''),artist:'',album:'',status:'ready',progress:0};
    try{Object.assign(r,await inspect(file));if(r.cover){r.hash=await hashBlob(r.cover);r.preview=URL.createObjectURL(r.cover)}}catch(e){r.status='invalid';r.detail=e.message||'Archivo no compatible';r.file=null}
    if(generation!==gen){if(r.preview)URL.revokeObjectURL(r.preview);break}
    rows.push(r);readCount=i+1;render();
   }
  }finally{if(gen===generation){reading=false;message=rows.some(r=>r.status==='invalid')?'Los archivos no compatibles no se subirán.':'';render()}}
 }
 async function resolveCover(r){
  if(r.cover){
   if(coverRefs.has(r.hash))return coverRefs.get(r.hash);
   if(!coverTasks.has(r.hash)){
    const task=cloud.ensureCover(r.cover).then(key=>{coverRefs.set(r.hash,key);return key}).finally(()=>coverTasks.delete(r.hash));coverTasks.set(r.hash,task);
   }
   return coverTasks.get(r.hash);
  }
  const key=albumKey(r);if(!key)return '';
  const siblings=rows.filter(x=>albumKey(x)===key&&x.cover&&x.hash);
  const hashes=new Set(siblings.map(x=>x.hash));
  // Never substitute another cover when the selected files contain different images.
  if(hashes.size===1){const other=siblings[0];return resolveCover(other)}
  if(hashes.size>1)return '';
  const candidates=[...new Set(getCatalog().filter(x=>albumKey(x)===key&&x.coverKey).map(x=>legacyRefs.get(x.coverKey)||x.coverKey))];
  return candidates.length===1?candidates[0]:'';
 }
 async function start(){
  if(running||reading||reviewing||!canStart())return;
  if(cloud.account()?.id!==owner){notify('La cuenta cambió. Selecciona los archivos otra vez.');return}
  const todo=rows.filter(editable).sort(compare);if(!todo.length)return;
  if(todo.some(r=>!r.title.trim())){notify('Todos los archivos necesitan un título.');return}
  reviewing=true;
  try{if(!await reviewArtists(todo,{uid:owner,catalog:getCatalog(),esc,batchChoice:true}))return}finally{reviewing=false}
  const all=[...rows.filter(r=>r.status==='completed'),...todo];
  for(const r of todo){const peers=[...all,...getCatalog()].filter(x=>x!==r&&normalize(x.album)===normalize(r.album)&&x.album);if(!r.albumArtist&&peers.length){const names=[...new Set(peers.map(x=>x.albumArtist).filter(Boolean))];if(names.length===1&&(r.artists.some(n=>nameKey(n)===nameKey(names[0]))||peers.some(x=>r.hash&&x.hash===r.hash&&x.albumArtist===names[0])))r.albumArtist=names[0]}r.single=!peers.length}
  fillAlbumArtists(todo);const labels=canonicalNames([...getCatalog(),...todo]);for(const r of todo)Object.assign(r,canonicalFields(r,labels));
  running=true;message='Comprobando canciones que ya existen…';for(const r of todo){r.status='checking';r.detail='Buscando duplicados…';r.progress=0}render();close();
  try{
   const fresh=await refreshCatalog();if(cloud.account()?.id!==owner||!navigator.onLine)throw Error('La sesión o conexión cambió');
   const plan=planImport(todo,fresh),resolved=new Map();
   for(const r of todo){r.status='pending';r.detail='';update(r)}
   if([...plan.values()].some(p=>p.upload))await cloud.checkImportWorker();
   const connected=()=>cloud.account()?.id===owner&&navigator.onLine;
   const check=()=>{if(!connected())throw Error('Se interrumpió la conexión o la sesión. Puedes continuar cuando vuelva.')};
   const fail=(r,e)=>{r.status='error';r.detail=e?.message||'No se pudo subir';update(r)};
   const markDuplicate=(r,id)=>{
    r.status='duplicate';r.detail='Omitida · ya en tu biblioteca';r.resultId=id;r.progress=100;r.file=null;resolved.set(r.id,id);update(r);
   };
   // Resolve known duplicates immediately; intra-batch duplicates wait for the upload result.
   const unique=[];
   for(const r of todo){
    const decision=plan.get(r.id);
    if(decision?.existing)markDuplicate(r,decision.existing);
    else if(decision?.upload)unique.push(r);
   }
   await runImportPipeline(unique,{
    canContinue:connected,
    failed:fail,
    decode:async r=>{
     check();r.status='decoding';r.detail='Decodificando audio…';r.progress=0;update(r);
     return decodeAudio(r.file);
    },
    decoded:r=>{r.status='decoded';r.detail='Decodificada · esperando compresión';r.progress=0;update(r)},
    encode:async(r,pcm,report)=>{
     check();r.status='encoding';r.detail='Comprimiendo a '+CLOUD_QUALITY+' kbps…';r.progress=0;update(r);
     return encodeAudio(pcm,CLOUD_QUALITY,report);
    },
    progress:(r,p,msg)=>{r.progress=p;r.detail=msg+' '+p+'%';update(r)},
    upload:async(r,compressed)=>{
     check();r.status='cover';r.detail='Comprobando portada compartida…';r.progress=0;update(r);
     const coverKey=await resolveCover(r);check();
     r.status='uploading';r.detail='Subiendo a R2…';r.progress=0;update(r);
     const track=await cloud.uploadAudio(compressed,{id:r.id,ext:'mp3',quality:CLOUD_QUALITY,duration:r.duration,title:r.title.trim(),artist:r.artist.trim(),album:r.album.trim(),artists:JSON.stringify(r.artists),albumArtist:r.albumArtist,trackNumber:r.trackNumber,discNumber:r.discNumber,...(coverKey?{coverKey}:{})},p=>{r.progress=p??0;r.detail=p===100?'Confirmando en R2…':p===null?'Subiendo…':'Subiendo '+p+'%';update(r)});
     if(cloud.account()?.id!==owner)throw Error('La cuenta cambió');
     if(coverKey&&track.coverKey&&coverKey!==track.coverKey)legacyRefs.set(coverKey,track.coverKey);
     if(r.hash&&track.coverKey)coverRefs.set(r.hash,track.coverKey);
     r.status='completed';r.pendingApproval=track.visible===false;r.resultId=track.id;resolved.set(r.id,track.id);r.detail=r.pendingApproval?'Enviada · pendiente de aprobación':'Completado';r.progress=100;r.file=null;
     update(r);try{onTrack(track,owner)}catch(e){console.warn('Catalog refresh',e)}
    },
    prepared:r=>{r.status='pending';r.detail='Audio preparado · esperando espacio de subida';r.progress=100;update(r)}
   });
   for(const r of todo){
    const decision=plan.get(r.id);if(!decision?.dependsOn)continue;
    const id=resolved.get(decision.dependsOn);if(id)markDuplicate(r,id);
    else fail(r,Error('La primera copia no se pudo subir. Reintenta.'));
   }
   const result=playlistImportResult(rows);message=result.uploaded+' subidas'+(rows.some(r=>r.pendingApproval)?' · '+rows.filter(r=>r.pendingApproval).length+' pendientes de aprobación':'')+' · '+result.duplicates+' duplicadas omitidas'+(result.invalid?' · '+result.invalid+' incompatibles':'')+(rows.some(r=>r.status==='error')?' · Hay errores pendientes de reintentar.':'');notify(message);
  }catch(e){message=e.message;notify(message)}
  finally{for(const r of todo)if(['checking','pending','decoding','decoded','encoding','cover','uploading'].includes(r.status)){r.status='error';r.detail='Pendiente · reintentar'}running=false;render();if(!offered&&rows.length>1&&!rows.some(r=>r.status==='error'||r.pendingApproval)&&cloud.account()?.id===owner){const result=playlistImportResult(rows);if(result.ids.length){offered=true;close();try{onBatch({...result,owner})}catch(e){console.warn('Playlist import',e)}}}}
 }
 modal.addEventListener('change',e=>{if(e.target.id==='import-files'){const files=Array.from(e.target.files||[]);void select(files)}});
 modal.addEventListener('input',e=>{const k=e.target.dataset.importField;if(!['title','artist','album','albumArtist','trackNumber','discNumber'].includes(k))return;const r=rows.find(x=>x.id===e.target.dataset.row);if(!r||!editable(r)||running||reading)return;r[k]=['trackNumber','discNumber'].includes(k)?numberTag(e.target.value):e.target.value;if(k==='artist'){delete r.artists}if(['album','artist','albumArtist'].includes(k))groupDirty=true;const el=e.target.closest('[data-import-row]');if(el){el.querySelector('.import-row-copy strong').textContent=r.title||r.fileName;el.querySelector('.import-row-copy small').textContent=(r.artist||'Desconocido')+' · '+(r.duration?fmt(r.duration):'—')}});
 modal.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS'&&e.target.dataset.importRow&&body.contains(e.target)){if(e.target.open)expanded.add(e.target.dataset.importRow);else{expanded.delete(e.target.dataset.importRow);if(groupDirty&&!running&&!reading){groupDirty=false;render()}}}},true);
 modal.addEventListener('click',e=>{const button=e.target.closest('[data-import-command]');if(!button)return;const cmd=button.dataset.importCommand;if(cmd==='close')close();if(cmd==='start')void start();if(cmd==='new'&&!running&&!reading&&!reviewing){reset();render()}});
 modal.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation()});
 refreshTop();
 return {open,busy:()=>running||reading||reviewing,reset:()=>{if(!running&&!reading&&!reviewing)reset()}};
}
