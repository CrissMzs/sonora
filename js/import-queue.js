import {createImportGenreResolver} from './genre-sync.js';
import {shouldRingUpload} from './completion-chime.js';
import {getStoreRetry,putStoreRetry,removeStoreRetry,putManualImport,listManualImports,clearManualImports} from './database.js';
import {importTransferSummary,transferDashboard,patchTransferDashboard} from './transfer-progress.js';
import * as cloud from './cloud.js';import {runImportPipeline,runStoreStreamingPipeline,storeDeviceProfile,estimateStorePcm,UPLOAD_CONCURRENCY,STORE_IMPORT_CONCURRENCY,readMetadataPool,runImportBlocks,IMPORT_BLOCK_SIZE,importPage} from './import-pipeline.js';import {planImport,playlistImportResult,createImportMatchIndex} from './import-dedup.js';
import {decodeAudio,encodeAudio,CLOUD_QUALITY} from './audio-processing.js';import {reviewArtists,fillAlbumArtists,albumSort,albumArtist,numberTag,nameKey,canonicalNames,canonicalFields} from './music-metadata.js';

const accept='.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav';
const normalize=nameKey;
const albumKey=r=>normalize(r.album)&&normalize(r.album)!=='sencillos'?JSON.stringify([normalize(albumArtist(r)),normalize(r.album)]):'';
const hashBlob=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
const compare=(a,b)=>String(a.album||'Sencillos').localeCompare(String(b.album||'Sencillos'),'es',{sensitivity:'base'})||String(albumArtist(a)).localeCompare(String(albumArtist(b)),'es',{sensitivity:'base'})||albumSort(a,b)||a.order-b.order;
export function createImporter({inspect,getCover,getCatalog,getStoreCatalog=()=>null,refreshCatalog,onTrack,onBlock=()=>{},onBatch,onUploadStart=()=>{},onUploadComplete=()=>{},onProgress=()=>{},notify,icon,esc,fmt,bytes,canStart}){
 let paused=false,restoring=null,manualWrites=Promise.resolve();const scopeKey=()=>cloud.account()?.id||'';const modal=document.getElementById('import-dialog'),body=modal.querySelector('.import-content');
 const genreForUpload=createImportGenreResolver({lookup:(group,rows)=>cloud.deezerGenreAlbum(group,rows,AbortSignal.timeout(18000)),scope:()=>cloud.account()?.id||''});
 const genreFields=r=>genreForUpload(r);
 const indexGenre=async(track,row)=>{if(!row)return;try{await cloud.queueUploadGenre(track.id,row);if(track.visible!==false){if(row.genres.length){track.genre=row.genres[0];track.genres=row.genres}if(row.read===1){track.read=1;track.musicMetadata=row.metadata||{};for(const k of ['year','bpm','energy','intensity','gain','release_date'])if(row.metadata?.[k]!=null)track[k]=row.metadata[k]}}}catch(e){console.warn('Genre queue',e)}};
 const storeReady=new Map(),knownStoreFailures=new Set();let storeReadyScope='',storeReadyBytes=0;
 function storeReadySize(payload){return payload.blob.size+(payload.r.cover?.size||0)}
 function dropStoreReady(key){const old=storeReady.get(key);if(old){storeReadyBytes-=storeReadySize(old);storeReady.delete(key)}}
 function rememberStoreReady(key,payload){dropStoreReady(key);const {retryBudget,retryCapacity}=storeDeviceProfile(navigator),size=storeReadySize(payload);if(size>retryBudget)return;while(storeReady.size>=retryCapacity||storeReadyBytes+size>retryBudget)dropStoreReady(storeReady.keys().next().value);storeReady.set(key,payload);storeReadyBytes+=size}
 let externalDone=null,externalDiscard=false,externalManaged=false,externalArtistPolicy=null,externalStage=null;
 let rows=[],reading=false,running=false,reviewing=false,owner=null,message='',expanded=new Set(),generation=0,selectedCount=0,readCount=0,groupDirty=false,topActive=null,offered=false,page=0,large=false,lowMemory=false,blockNumber=0,blockTotal=0,paintTimer=0,readPaintTimer=0;
 const dirtyRows=new Map(),externalReports=new Map();
 const mobileMemory=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 const coverRefs=new Map(),legacyRefs=new Map(),coverTasks=new Map();
 const editable=r=>['ready','error'].includes(r.status)&&!!r.file;
 const label=r=>({ready:'Lista para subir',pending:'En espera',decoding:'Decodificando',decoded:'Lista para comprimir',encoding:'Comprimiendo',cover:'Preparando portada',uploading:'Subiendo',completed:'Completado',duplicate:'Ya estaba en tu biblioteca',checking:'Buscando duplicados',invalid:'No compatible',error:'Error · reintentar'})[r.status]||'Preparando';
 const complete=()=>rows.filter(r=>r.status==='completed'||r.status==='duplicate').length;
 const activeUploads=()=>rows.filter(r=>r.status==='uploading').length;
 const activeStages=()=>rows.filter(r=>r.status==='decoding').length+' decodificando · '+rows.filter(r=>r.status==='encoding').length+' comprimiendo · '+activeUploads()+' de '+(externalManaged?STORE_IMPORT_CONCURRENCY:lowMemory?2:UPLOAD_CONCURRENCY)+' subiendo';
 function progressSummary(){return importTransferSummary(rows,{reading,running,reviewing,selectedCount,readCount})}
 function refreshTop(){if(!externalManaged)onProgress(progressSummary());}
 function paintManualDashboard(){const s=progressSummary();if(!externalManaged)patchTransferDashboard(body.querySelector('[data-manual-transfer]'),transferDashboard(s,{icon}));}
 function visible(){return modal.open}
 function close(){if(visible())modal.close();if(!reading&&!running)dirtyRows.clear()}
 function reset(){
  externalDone=null;externalDiscard=false;externalManaged=false;externalArtistPolicy=null;externalStage=null;generation++;clearTimeout(paintTimer);clearTimeout(readPaintTimer);paintTimer=readPaintTimer=0;dirtyRows.clear();externalReports.clear();for(const r of rows)if(r.preview)URL.revokeObjectURL(r.preview);
  rows=[];offered=false;page=0;large=false;lowMemory=false;blockNumber=blockTotal=0;expanded.clear();coverRefs.clear();legacyRefs.clear();coverTasks.clear();coverCatalog=null;coverIndex.clear();message='';owner=null;groupDirty=false;selectedCount=0;readCount=0;refreshTop();
 }
 function persistRow(r){if(externalManaged||externalDone||!owner||!r.id)return Promise.resolve();const scope=owner,{preview,coverSource,...data}=r;return manualWrites=manualWrites.catch(()=>{}).then(()=>putManualImport(scope,data)).catch(e=>{message='No se pudo guardar la recuperación local: '+e.message;notify(message);throw e})}
 async function recover(){if(restoring)return restoring;if(rows.length||running||reading||reviewing||!scopeKey())return;const scope=scopeKey();restoring=(async()=>{const saved=await listManualImports(scope);if(scope!==scopeKey()||rows.length||running||reading||!saved.length)return;owner=scope;rows=saved.sort((a,b)=>a.order-b.order);reading=true;selectedCount=rows.length;large=rows.length>IMPORT_BLOCK_SIZE;render();try{await readMetadataPool(rows,async r=>{if(!r.file||['completed','duplicate','invalid'].includes(r.status)||r.metadataReady||Number(r.duration)>0)return;try{Object.assign(r,await inspect(r.file));if(r.cover)r.hash=await hashBlob(r.cover);r.metadataReady=true;await persistRow(r).catch(()=>{})}catch(e){r.status='invalid';r.detail=e.message||'Archivo no compatible';r.metadataReady=true;release(r);await persistRow(r).catch(()=>{})}},{canContinue:()=>scope===scopeKey()})}finally{reading=false}if(scope!==scopeKey())return;for(const r of rows){if(!['completed','duplicate','invalid'].includes(r.status)){r.status=r.file?'ready':'invalid';r.detail=r.file?'Pendiente · reanudar':'Archivo local no disponible'}if(r.cover)r.preview=URL.createObjectURL(r.cover)}selectedCount=readCount=rows.length;large=rows.length>IMPORT_BLOCK_SIZE;paused=rows.some(editable);message=paused?'Importación recuperada. Pulsa Reanudar.':'';render()})().catch(e=>notify('No se pudo recuperar la importación: '+e.message)).finally(()=>restoring=null);return restoring}
 function open(){
  if(!running&&!reading&&!rows.length&&!canStart())return;
  if(externalManaged&&(running||reading||reviewing))return;if(!modal.open)modal.showModal();render();void recover();
 }
 function inputFields(r,disabled){
  return ['title','artist','album','albumArtist','trackNumber','discNumber'].map((k,i)=>'<label>'+['Título','Artista','Álbum','Artista del álbum','Número de pista','Disco'][i]+'<input class="field" data-import-field="'+k+'" data-row="'+esc(r.id)+'" '+(i>=4?'type="number" min="1" max="999" inputmode="numeric"':'maxlength="120"')+' value="'+esc(r[k]||'')+'"'+(disabled?' disabled':'')+(k==='title'?' required':'')+' placeholder="'+['Título','Desconocido','Sencillos','Artista principal','Sin número','1'][i]+'"></label>').join('');
 }
 function preview(r){return '<span class="import-cover">'+(r.preview?'<img src="'+esc(r.preview)+'" alt="">':icon('music'))+'</span>'}
 function rowMarkup(r,single){
  const status='<span class="import-row-status" role="status">'+esc(r.detail||label(r))+'</span>';
  const progress='<progress class="import-row-progress" max="100" value="'+(Number(r.progress)||0)+'"'+(['decoding','encoding','cover','uploading'].includes(r.status)?'':' hidden')+'></progress>';
  const summary='<span class="import-row-main">'+preview(r)+'<span class="import-row-copy"><strong>'+esc(r.title||r.fileName)+'</strong><small>'+esc((r.artist||'Desconocido')+' · '+(r.duration?fmt(r.duration):'—'))+'</small>'+status+'</span><span class="import-row-state">'+(['completed','duplicate'].includes(r.status)?icon('check'):running?'<span class="import-small-spinner'+(['decoding','encoding','cover','uploading'].includes(r.status)?' active':'')+'"></span>':icon('down'))+'</span></span>';
  const details=!running&&!reading&&(single||expanded.has(r.id))?inputFields(r,!editable(r)):'';
  if(single)return '<div class="import-row import-single '+r.status+'" data-import-row="'+esc(r.id)+'">'+summary+progress+'<p class="import-filename">'+esc(r.fileName)+'</p><p class="import-info">'+esc(r.duration?fmt(r.duration)+' · '+bytes(r.size)+' original → '+bytes(r.duration*16000)+' aprox. en R2'+(r.preview?' · Portada detectada':''):'No se pudo leer el audio')+'</p>'+details+'</div>';
  return '<details class="import-row '+r.status+'" data-import-row="'+esc(r.id)+'"'+(expanded.has(r.id)?' open':'')+'><summary>'+summary+'</summary>'+progress+'<div class="import-row-fields">'+details+'</div></details>';
 }
 function grouped(pageRows){
  const groups=new Map();for(const r of pageRows){const key=JSON.stringify([normalize(r.album||'Sencillos'),normalize(albumArtist(r))]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
  return [...groups.values()];
 }
 function render(){
  refreshTop();if(!visible())return;
  const ready=rows.filter(editable).length,done=complete();
  modal.querySelector('h2').textContent=rows.length>1?'Importar canciones':'Importar canción';
  let html='<p class="import-description">3 lecturas simultáneas de metadatos · bloques de '+IMPORT_BLOCK_SIZE+' canciones · MP3 de 128 kbps.</p>';
  if(!running&&!reading&&!reviewing&&!rows.length)html+='<label class="import-file-label">Archivos de audio<input class="field" type="file" id="import-files" accept="'+accept+'" multiple></label><small class="import-info">MP3, M4A o WAV · hasta 25 MiB y 20 minutos por canción</small>';
  if(!externalManaged)html+='<div data-manual-transfer>'+transferDashboard(progressSummary(),{icon})+'</div>';
  if(running&&blockTotal)html+='<p class="import-block-status" role="status">Bloque '+blockNumber+' de '+blockTotal+' · '+(externalManaged?STORE_IMPORT_CONCURRENCY+' compresiones / '+STORE_IMPORT_CONCURRENCY+' subidas':lowMemory?'1 compresión / 2 subidas':'2 compresiones / 3 subidas')+'</p>';
  if(rows.length===1)html+=rowMarkup(rows[0],true);
  else if(rows.length>1){const view=importPage([...rows].sort(reading?(a,b)=>a.order-b.order:compare),page);page=view.index;const pager='<div class="import-pagination"><button type="button" class="secondary" data-import-command="prev-page"'+(!page?' disabled':'')+'>'+icon('arrow')+' Anterior</button><label><span class="sub">Página</span><select class="field" data-import-page aria-label="Página de importación">'+Array.from({length:view.total},(_,i)=>'<option value="'+i+'"'+(i===page?' selected':'')+'>'+(i+1)+' / '+view.total+'</option>').join('')+'</select></label><button type="button" class="secondary" data-import-command="next-page"'+(page+1>=view.total?' disabled':'')+'>Siguiente '+icon('chevron')+'</button></div>';html+=(view.total>1?pager:'')+'<div class="import-list">'+grouped(view.items).map(group=>'<section class="import-album"><h3>'+esc(group[0].album||'Sencillos')+'</h3><p>'+esc(albumArtist(group[0]))+' · '+group.length+' canciones</p>'+group.map(r=>rowMarkup(r,false)).join('')+'</section>').join('')+'</div>'+(view.total>1?'<p class="sub import-page-range">'+(page*25+1)+'–'+Math.min(rows.length,(page+1)*25)+' de '+rows.length+' archivos</p>':'');}
  if(running)html+='<p id="import-active-count" class="import-info" role="status">'+esc(activeStages())+'</p>';
  html+='<p id="import-message" role="status" aria-live="polite">'+esc(message)+'</p>';
  html+='<div class="dialog-actions import-actions"><button type="button" class="secondary" data-import-command="close">'+(running||reading?'Minimizar':done?'Cerrar':'Cancelar')+'</button>';
  if(running&&!externalManaged)html+='<button type="button" class="primary" data-import-command="pause" '+(paused?'disabled':'')+'>'+(paused?'Pausando…':'Pausar')+'</button>';if(!running&&!reading&&!reviewing&&ready)html+='<button type="button" class="primary" data-import-command="start">'+icon('cloud')+(paused||rows.some(r=>r.status==='error')?'Reanudar':rows.length===1?'Subir canción':'Subir '+ready+' canciones')+'</button>';
  if(!running&&!reading&&!reviewing&&rows.length)html+='<button type="button" class="secondary" data-import-command="new">Nueva selección</button>';
  html+='</div>';body.innerHTML=html;
 }
 function paintRow(r){
  if(!visible())return;
  const el=body.querySelector('[data-import-row="'+r.id+'"]');
  if(el){el.className='import-row '+(rows.length===1?'import-single ':'')+r.status;const status=el.querySelector('.import-row-status');status.textContent=r.detail||label(r);const progress=el.querySelector('.import-row-progress');progress.hidden=!['decoding','encoding','cover','uploading'].includes(r.status);progress.value=Number(r.progress)||0;el.querySelector('.import-row-state').innerHTML=['completed','duplicate'].includes(r.status)?icon('check'):['decoding','encoding','cover','uploading'].includes(r.status)?'<span class="import-small-spinner active"></span>':icon('down')}
 }
 function flushUpdates(){clearTimeout(paintTimer);paintTimer=0;refreshTop();if(!visible()){dirtyRows.clear();return}for(const r of dirtyRows.values())paintRow(r);dirtyRows.clear();paintManualDashboard();
  const active=body.querySelector('#import-active-count');if(active)active.textContent=activeStages();
  const total=body.querySelector('#import-total-text');if(total)total.textContent=complete()+' de '+rows.length+' procesadas';const meter=body.querySelector('#import-total-progress');if(meter)meter.value=complete();
 }
 function reportExternal(r){if(!externalManaged||!externalStage)return;const signature=JSON.stringify([r.status,['pending','encoding','uploading'].includes(r.status)?r.progress:0,r.transferBytes,r.transferTotal,r.outputBytes,r.resultId,r.title,r.artist,r.album,r.failedStage,r.retryStorageId,r.detail]);if(externalReports.get(r.order)===signature)return;externalReports.set(r.order,signature);try{externalStage(r.order,{status:r.status,progress:r.progress,id:r.resultId||null,title:r.title,artist:r.artist,album:r.album,duration:r.duration,quality:CLOUD_QUALITY,inputBytes:r.size,outputBytes:r.outputBytes,transferBytes:r.transferBytes,transferTotal:r.transferTotal,error:r.status==='error'||r.status==='invalid'?r.detail:'',failedStage:r.failedStage,storageId:r.id})}catch(e){console.warn('External import feedback',e)}}
 function update(r){reportExternal(r);dirtyRows.set(r.id,r);if(!paintTimer)paintTimer=setTimeout(flushUpdates,120)}
 function scheduleReadPaint(){if(!readPaintTimer)readPaintTimer=setTimeout(()=>{readPaintTimer=0;render()},180)}
 function release(r){if(r.preview)URL.revokeObjectURL(r.preview);r.preview=null;r.cover=null;r.file=null}
 async function select(files,done=null,managed=false,batchPolicy=null,onStage=null){
  if(restoring)await restoring;if(running||reading||reviewing||rows.some(editable)||!files.length||!canStart())return false;reset();externalDone=done;externalManaged=managed;externalArtistPolicy=batchPolicy;externalStage=onStage;owner=cloud.account()?.id;const gen=generation;reading=true;selectedCount=files.length;render();
  paused=false;large=files.length>IMPORT_BLOCK_SIZE;lowMemory=large||mobileMemory();
  const initial=files.map((file,i)=>({id:crypto.randomUUID(),order:i,file,fileName:file.name,size:file.size,title:file.name.replace(/\.[^.]+$/,''),artist:'',album:'',status:'ready',progress:0}));
  if(!managed&&!done){try{await manualWrites.catch(()=>{});await clearManualImports(owner);for(const r of initial)await persistRow(r)}catch{reading=false;render();return false}}
  const connected=()=>generation===gen&&cloud.account()?.id===owner;
  try{
   await readMetadataPool(files,async(file,i)=>{
    const r=initial[i];
    try{Object.assign(r,await inspect(file));if(r.cover){r.hash=await hashBlob(r.cover);if(!large&&!managed)r.preview=URL.createObjectURL(r.cover);else if(large)r.cover=null}}catch(e){r.status='invalid';r.detail=e.message||'Archivo no compatible';release(r)}
    if(!connected()){release(r);return}
    r.metadataReady=true;rows.push(r);await persistRow(r).catch(()=>{});reportExternal(r);readCount++;scheduleReadPaint();
   },{canContinue:connected});
  }finally{if(gen===generation){clearTimeout(readPaintTimer);readPaintTimer=0;reading=false;rows.sort((a,b)=>a.order-b.order);message=rows.some(r=>r.status==='invalid')?'Los archivos no compatibles no se subirán.':'';if(!connected())message='La cuenta cambió. Selecciona los archivos nuevamente.';render()}}
  return connected();
 }
 let coverCatalog=null,coverIndex=new Map();
 function catalogCoverIndex(){const catalog=getCatalog();if(catalog!==coverCatalog){coverCatalog=catalog;coverIndex=new Map();for(const x of catalog){if(!x.coverKey)continue;const k=albumKey(x);if(!k)continue;if(!coverIndex.has(k))coverIndex.set(k,[]);coverIndex.get(k).push(x.coverKey)}}return coverIndex}
 async function resolveCover(r){
  if(r.hash){
   if(coverRefs.has(r.hash))return coverRefs.get(r.hash);
   if(!coverTasks.has(r.hash)){
    const task=(async()=>{const cover=r.cover||await getCover(r.file||r.coverSource);if(!cover)throw Error('No se pudo recuperar la portada original');const key=await cloud.ensureCover(cover);coverRefs.set(r.hash,key);return key})().finally(()=>coverTasks.delete(r.hash));coverTasks.set(r.hash,task);
   }
   return coverTasks.get(r.hash);
  }
  const key=albumKey(r);if(!key)return '';
  const siblings=rows.filter(x=>albumKey(x)===key&&x.hash);
  const hashes=new Set(siblings.map(x=>x.hash));
  // Never substitute another cover when the selected files contain different images.
  if(hashes.size===1){const other=siblings.find(x=>x.cover||x.file||x.coverSource||coverRefs.has(x.hash));if(other)return resolveCover(other)}
  if(hashes.size>1)return '';
  const candidates=[...new Set((catalogCoverIndex().get(key)||[]).map(k=>legacyRefs.get(k)||k))];
  return candidates.length===1?candidates[0]:'';
 }
 async function start(){
  if(running||reading||reviewing||!canStart())return;
  if(cloud.account()?.id!==owner){notify('La cuenta cambió. Selecciona los archivos otra vez.');return}
  const todo=rows.filter(editable).sort(compare);if(!todo.length)return;
  if(todo.some(r=>!r.title.trim())){notify('Todos los archivos necesitan un título.');return}
  reviewing=true;refreshTop();
  try{if(!await reviewArtists(todo,{uid:owner,catalog:getCatalog(),esc,batchChoice:true,batchPolicy:externalArtistPolicy}))return}finally{reviewing=false;refreshTop()}
  if(externalDiscard||cloud.account()?.id!==owner||!canStart())return;
  const all=[...rows.filter(r=>r.status==='completed'),...todo],albumIndex=new Map();
  for(const x of [...all,...getCatalog()])if(x.album){const key=normalize(x.album);if(!albumIndex.has(key))albumIndex.set(key,[]);albumIndex.get(key).push(x)}
  for(const r of todo){const peers=(albumIndex.get(normalize(r.album))||[]).filter(x=>x!==r);if(!r.albumArtist&&peers.length){const names=[...new Set(peers.map(x=>x.albumArtist).filter(Boolean))];if(names.length===1&&(r.artists.some(n=>nameKey(n)===nameKey(names[0]))||peers.some(x=>r.hash&&x.hash===r.hash&&x.albumArtist===names[0])))r.albumArtist=names[0]}r.single=!peers.length}
  fillAlbumArtists(todo);const labels=canonicalNames([...getCatalog(),...todo]);for(const r of todo)Object.assign(r,canonicalFields(r,labels));
  paused=false;running=true;for(const r of todo)await persistRow(r).catch(()=>{});blockNumber=blockTotal=0;lowMemory=large||mobileMemory();message='Comprobando canciones que ya existen…';for(const r of todo){r.status='checking';r.detail='Buscando duplicados…';r.progress=0}render();
  try{
   let fresh;try{fresh=await refreshCatalog({managed:externalManaged})}catch(e){if(externalManaged)throw Object.assign(Error(e.message||'Catálogo no disponible'),{code:'STORE_CATALOG_RETRY'});throw e}if(cloud.account()?.id!==owner||!navigator.onLine)throw Error('La sesión o conexión cambió');
   const plan=planImport(todo,fresh),resolved=new Map();
   for(const r of todo){r.status='pending';r.detail='';update(r)}
   if([...plan.values()].some(p=>p.upload))await cloud.checkImportWorker();
   const connected=()=>cloud.account()?.id===owner&&navigator.onLine&&!paused;
   const check=()=>{if(!connected())throw Error('Se interrumpió la conexión o la sesión. Puedes continuar cuando vuelva.')};
   const fail=(r,e)=>{r.status='error';r.detail=e?.message||'No se pudo subir';update(r)};
   const neededCoverAlbums=new Set(todo.filter(r=>!r.hash).map(albumKey).filter(Boolean));
   const markDuplicate=(r,id)=>{
    r.status='duplicate';r.detail='Omitida · ya en tu biblioteca';r.resultId=id;r.progress=100;if(r.hash&&!coverRefs.has(r.hash)&&r.file&&neededCoverAlbums.has(albumKey(r)))r.coverSource=r.file;release(r);resolved.set(r.id,id);void persistRow(r).catch(()=>{});update(r);if(externalManaged&&externalDone){try{externalDone([r.order])}catch(e){console.warn('External import status',e)}}
   };
   // Resolve known duplicates immediately; intra-batch duplicates wait for the upload result.
   const unique=[];
   for(const r of todo){
    const decision=plan.get(r.id);
    if(decision?.existing)markDuplicate(r,decision.existing);
    else if(decision?.upload)unique.push(r);
   }
   await runImportBlocks(unique,async(block,info)=>{
    blockNumber=info.number;blockTotal=info.total;render();
    await runImportPipeline(block,{
    canContinue:connected,lowMemory,encodeConcurrency:externalManaged?STORE_IMPORT_CONCURRENCY:undefined,
    failed:fail,
    decode:async r=>{
     check();r.status='decoding';r.detail='Decodificando audio…';r.progress=0;update(r);
     return decodeAudio(r.file);
    },
    decoded:r=>{r.status='decoded';r.detail='Decodificada · esperando compresión';r.progress=0;update(r)},
    encode:async(r,pcm,report)=>{
     check();r.status='encoding';r.detail='Comprimiendo a '+CLOUD_QUALITY+' kbps…';r.progress=0;update(r);
     const blob=await encodeAudio(pcm,CLOUD_QUALITY,report);r.outputBytes=blob.size;return blob;
    },
    progress:(r,p,msg)=>{r.progress=p;r.detail=msg+' '+p+'%';update(r)},
    upload:async(r,compressed)=>{
     check();r.status='cover';r.detail='Comprobando portada compartida…';r.progress=0;update(r);
     const [coverKey,genreData]=await Promise.all([resolveCover(r),genreFields(r)]);check();
     r.status='uploading';r.detail='Subiendo a R2…';r.progress=0;update(r);
     const track=await cloud.uploadAudio(compressed,{id:r.id,ext:'mp3',quality:CLOUD_QUALITY,duration:r.duration,title:r.title.trim(),artist:r.artist.trim(),album:r.album.trim(),artists:JSON.stringify(r.artists),albumArtist:r.albumArtist,trackNumber:r.trackNumber,discNumber:r.discNumber,...(coverKey?{coverKey}:{})},(p,transfer)=>{r.transferBytes=transfer?.loaded;r.transferTotal=transfer?.total;r.progress=p??0;r.detail=p===100?'Confirmando en R2…':p===null?'Subiendo…':'Subiendo '+p+'%';update(r)});
     if(cloud.account()?.id!==owner)throw Error('La cuenta cambió');await indexGenre(track,genreData);
     if(coverKey&&track.coverKey&&coverKey!==track.coverKey)legacyRefs.set(coverKey,track.coverKey);
     if(r.hash&&track.coverKey)coverRefs.set(r.hash,track.coverKey);
     r.status='completed';r.pendingApproval=track.visible===false;r.resultId=track.id;resolved.set(r.id,track.id);r.detail=r.pendingApproval?'Enviada · pendiente de aprobación':'Completado';r.progress=100;release(r);await persistRow(r).catch(()=>{});
     update(r);try{onTrack(track,owner)}catch(e){console.warn('Catalog refresh',e)}if(externalManaged&&externalDone){try{externalDone([r.order])}catch(e){console.warn('External import status',e)}}
    },
    prepared:r=>{r.status='pending';r.detail='Audio preparado · esperando espacio de subida';r.progress=100;update(r)}
   });
   },{canContinue:connected,onBlock:async()=>{await onBlock(owner);flushUpdates()}});
   for(const r of todo){
    const decision=plan.get(r.id);if(!decision?.dependsOn)continue;
    const id=resolved.get(decision.dependsOn);if(id)markDuplicate(r,id);
    else fail(r,Error('La primera copia no se pudo subir. Reintenta.'));
   }
   const result=playlistImportResult(rows);message=result.uploaded+' subidas'+(rows.some(r=>r.pendingApproval)?' · '+rows.filter(r=>r.pendingApproval).length+' pendientes de aprobación':'')+' · '+result.duplicates+' duplicadas omitidas'+(result.invalid?' · '+result.invalid+' incompatibles':'')+(rows.some(r=>r.status==='error')?' · Hay errores pendientes de reintentar.':'');if(rows.some(r=>r.status==='error'))notify(message);
  }catch(e){message=e.message;if(externalManaged&&e.code==='STORE_CATALOG_RETRY')throw e;notify(message)}
  finally{try{await onBlock(owner)}catch(e){console.warn('Catalog refresh',e)}for(const r of todo)if(['checking','pending','decoding','decoded','encoding','cover','uploading'].includes(r.status)){r.status='error';r.detail='Pendiente · reintentar'}if(paused)message='En pausa · puedes reanudar';for(const r of todo)await persistRow(r).catch(()=>{});running=false;if(cloud.account()?.id===owner&&externalDone){try{externalDone(rows.filter(r=>r.status==='completed'||r.status==='duplicate').map(r=>r.order))}catch(e){console.warn('External import status',e)}}if(!externalManaged&&cloud.account()?.id===owner&&shouldRingUpload(todo)){try{onUploadComplete(todo.filter(r=>r.status==='completed').length)}catch(e){console.warn('Completion sound',e)}}if(!rows.some(r=>r.status==='error'))for(const r of rows)r.coverSource=null;clearTimeout(paintTimer);paintTimer=0;dirtyRows.clear();render();if(!externalManaged&&!offered&&rows.length>1&&!rows.some(r=>r.status==='error'||r.pendingApproval)&&cloud.account()?.id===owner){const result=playlistImportResult(rows);if(result.ids.length){offered=true;close();try{onBatch({...result,owner})}catch(e){console.warn('Playlist import',e)}}}if(externalDiscard||(externalDone&&!visible()&&!externalManaged)){reset();render()}}
  return true;
 }
 modal.addEventListener('close',()=>{if(externalDone&&!externalManaged&&!visible()&&!reading&&!running&&!reviewing)reset()});
 modal.addEventListener('change',e=>{if(e.target.id==='import-files'){const files=Array.from(e.target.files||[]);void select(files)}else if(e.target.matches('[data-import-page]')){page=Number(e.target.value);render()}});
 modal.addEventListener('input',e=>{const k=e.target.dataset.importField;if(!['title','artist','album','albumArtist','trackNumber','discNumber'].includes(k))return;const r=rows.find(x=>x.id===e.target.dataset.row);if(!r||!editable(r)||running||reading||reviewing)return;r[k]=['trackNumber','discNumber'].includes(k)?numberTag(e.target.value):e.target.value;if(k==='artist'){delete r.artists}void persistRow(r).catch(()=>{});if(['album','artist','albumArtist'].includes(k))groupDirty=true;const el=e.target.closest('[data-import-row]');if(el){el.querySelector('.import-row-copy strong').textContent=r.title||r.fileName;el.querySelector('.import-row-copy small').textContent=(r.artist||'Desconocido')+' · '+(r.duration?fmt(r.duration):'—')}});
 modal.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS'&&e.target.dataset.importRow&&body.contains(e.target)){if(e.target.open){expanded.add(e.target.dataset.importRow);const r=rows.find(x=>x.id===e.target.dataset.importRow),fields=e.target.querySelector('.import-row-fields');if(r&&fields&&!running&&!reading&&!fields.firstChild)fields.innerHTML=inputFields(r,!editable(r))}else{expanded.delete(e.target.dataset.importRow);if(groupDirty&&!running&&!reading){groupDirty=false;render()}}}},true);
 modal.addEventListener('click',e=>{const button=e.target.closest('[data-import-command]');if(!button)return;const cmd=button.dataset.importCommand;if(cmd==='prev-page'||cmd==='next-page'){page+=cmd==='prev-page'?-1:1;render();return}if(cmd==='close')close();if(cmd==='pause'&&running){paused=true;render();return}if(cmd==='start'&&!running&&!reading&&!reviewing){onUploadStart();void start()}if(cmd==='new'&&!running&&!reading&&!reviewing){const scope=owner;void manualWrites.catch(()=>{}).then(()=>scope&&clearManualImports(scope)).catch(()=>{});paused=false;reset();render()}});
 modal.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation()});
 refreshTop();
 const hasPending=()=>rows.some(r=>editable(r));
 function discardExternal(){if(!externalDone&&!externalManaged)return;storeReady.clear();storeReadyBytes=0;storeReadyScope='';if(running||reading||reviewing){externalDiscard=true;return}reset();render()}
 // Tienda only: downloaded originals immediately enter the encoder pool,
 // and encoded blobs enter an independent, bounded upload queue.
 async function importStoreStream(items,{download,onStage,onConfirmed,preflight=items=>items,localFirst=false,sourceScope='',retryMode='',shouldStop=()=>false,sizeOf,estimateOutput,pull=()=>[],keepOpen=()=>false,onQueue=()=>{}}){
  if(running||reading||reviewing||hasPending()||(!items.length&&!keepOpen())||!canStart())return false;
  reset();externalManaged=true;externalStage=onStage;externalArtistPolicy={mode:'store-auto'};owner=cloud.account()?.id;const uid=owner,gen=generation;
  running=true;selectedCount=items.length;refreshTop();
  const scope=JSON.stringify([uid,sourceScope]);if(storeReadyScope!==scope){storeReady.clear();knownStoreFailures.clear();storeReadyBytes=0;storeReadyScope=scope}
  const sourceKey=item=>String(item.sourceId??item.order);
  const retryArtifacts=new Map();
  const saveFailure=async(item,artifact)=>{try{const key=sourceKey(item),saved=await putStoreRetry(scope,key,artifact);if(saved)knownStoreFailures.add(key);return saved}catch(e){console.warn('Store retry cache',e);return false}};
  const clearFailure=itemKey=>{if(!knownStoreFailures.delete(itemKey)&&retryMode!=='stage')return;void removeStoreRetry(scope,itemKey).catch(()=>{})};
  const sameScope=()=>generation===gen&&cloud.account()?.id===uid&&!externalDiscard&&!shouldStop();
  const connected=()=>sameScope()&&navigator.onLine;
  const check=()=>{if(!connected())throw Error('Importación interrumpida · reintentar')};
  const byItem=new WeakMap(),claims=new Map(),deferredDuplicates=new Map();
  let fresh=[],labels,matchIndex,newUploads,completedSinceFlush=0,flushFlight=Promise.resolve(),decodeTail=Promise.resolve();
  function decodeStore(file,r){const task=decodeTail.then(()=>{check();report(r,'decoding');return decodeAudio(file,undefined,undefined,{extended:true})});decodeTail=task.then(()=>{},()=>{});return task}
  const report=(r,status,progress=0)=>{r.status=status;r.progress=progress;update(r)};
  const done=(r,id,duplicate=false)=>{r.resultId=id;dropStoreReady(r.sourceKey);clearFailure(r.sourceKey);report(r,duplicate?'duplicate':'completed',100);release(r);onConfirmed(r.order,{duplicate,id});for(const follower of deferredDuplicates.get(r.id)||[]){follower.resultId=id;dropStoreReady(follower.sourceKey);clearFailure(follower.sourceKey);report(follower,'duplicate',100);release(follower);onConfirmed(follower.order,{duplicate:true,id})}deferredDuplicates.delete(r.id)};
  const flush=()=>{flushFlight=flushFlight.then(()=>onBlock(uid)).catch(e=>console.warn('Catalog refresh',e));return flushFlight};
  const find=(r,list)=>{const d=planImport([r],list).get(r.id);return d?.existing||null};
  try{
   try{const local=localFirst?getStoreCatalog():null;fresh=Array.isArray(local)?local:await refreshCatalog({managed:true})}catch(e){throw Object.assign(Error(e.message||'Catálogo no disponible'),{code:'STORE_CATALOG_RETRY'})}
   check();const pending=preflight(items,fresh),pendingKeys=new Set(pending.map(sourceKey));for(const item of items)if(!pendingKeys.has(sourceKey(item))){dropStoreReady(sourceKey(item));clearFailure(sourceKey(item))}if(!pending.length&&!keepOpen())return true;
   if(retryMode!=='full')for(const item of pending){if(retryMode==='stage'&&item.retryStage==='download')continue;try{const a=await getStoreRetry(scope,sourceKey(item));if(a){retryArtifacts.set(sourceKey(item),a);knownStoreFailures.add(sourceKey(item))}}catch{}}
   if(retryMode==='full')for(const item of pending){dropStoreReady(sourceKey(item));knownStoreFailures.delete(sourceKey(item));await removeStoreRetry(scope,sourceKey(item)).catch(()=>{})}
   const health=cloud.checkImportWorker().then(()=>({ok:true}),error=>({ok:false,error}));labels=canonicalNames(fresh);matchIndex=createImportMatchIndex(fresh);newUploads=createImportMatchIndex();check();
   const albumPeers=new Map(),artistKnowledge=new Map();
   function addPeer(row){if(row.album){const k=normalize(row.album);if(!albumPeers.has(k))albumPeers.set(k,[]);albumPeers.get(k).push({albumArtist:row.albumArtist,hash:row.hash})}}
   for(const row of fresh){addPeer(row);if(Array.isArray(row.artists)&&row.artists.length){const k=String(row.artist||'').trim();if(!artistKnowledge.has(k))artistKnowledge.set(k,row.artists);else if(JSON.stringify(artistKnowledge.get(k))!==JSON.stringify(row.artists))artistKnowledge.set(k,null)}}
   const result=await runStoreStreamingPipeline(pending,{
    canContinue:connected,sizeOf,estimateOutput,pull,keepOpen,onQueue,profile:storeDeviceProfile(navigator),estimatePcm:item=>estimateStorePcm(item.durationHint),
    preparedFor:item=>{if(retryMode==='full'||retryMode==='stage'&&item.retryStage!=='upload')return null;const key=sourceKey(item),disk=retryArtifacts.get(key),cached=disk?.kind==='compressed'?disk:storeReady.get(key);if(!cached)return null;retryArtifacts.delete(key);const r={...cached.r,order:item.order,transferBytes:0,transferTotal:0,failedStage:null,fromPreparedCache:true};rows.push(r);byItem.set(item,r);report(r,'pending',100);return {r,blob:cached.blob}},
    download:async item=>{if(retryMode==='stage'&&item.retryStage!=='download'){const key=sourceKey(item),cached=retryArtifacts.get(key);retryArtifacts.delete(key);if(item.retryStage==='compress'&&cached?.kind==='original'&&cached.file)return cached.file;throw Error('El archivo de la etapa anterior ya no está disponible.')}const saved=retryArtifacts.get(sourceKey(item));if(saved?.kind==='original'&&saved.file)return saved.file;const file=await download(item);if(file)await saveFailure(item,{kind:'original',file});return file},
    prepare:async(item,file)=>{
     check();const original=file,order=item.order,r={id:item.retryStorageId||crypto.randomUUID(),sourceKey:sourceKey(item),order,file,fileName:file.name,size:file.size,title:file.name.replace(/\.[^.]+$/,''),artist:'',album:'',status:'ready',progress:0};
     rows.push(r);byItem.set(item,r);
     try{
     report(r,'metadata');Object.assign(r,await inspect(file,{store:true,durationHint:item.durationHint}));if(r.cover)r.hash=await hashBlob(r.cover);
     await reviewArtists([r],{uid,catalog:fresh,knownArtists:artistKnowledge,esc,batchPolicy:externalArtistPolicy});
     if(!r.albumArtist&&r.album){
      const peers=albumPeers.get(normalize(r.album))||[];
      const names=[...new Set(peers.map(x=>x.albumArtist).filter(Boolean))];
      if(names.length===1&&(r.artists.some(n=>nameKey(n)===nameKey(names[0]))||peers.some(x=>r.hash&&x.hash===r.hash&&x.albumArtist===names[0])))r.albumArtist=names[0];
     }
     fillAlbumArtists([r]);Object.assign(r,canonicalFields(r,labels));addPeer(r);check();
     const known=matchIndex.find(r)||newUploads.find(r);if(known){done(r,known,true);return null}
     report(r,'decode-wait');const pcm=await decodeStore(file,r);r.file=null;file=null;check();r.duration=pcm.pcm[0].length/pcm.rate;
     const existing=matchIndex.find(r)||newUploads.find(r);if(existing){done(r,existing,true);return null}
     report(r,'encoding');
     const blob=await encodeAudio(pcm,CLOUD_QUALITY,(percent,message)=>{r.detail=message;r.progress=percent;update(r)},undefined,{extended:true});pcm.pcm.length=0;
     r.outputBytes=blob.size;r.file=null;const artifact={r:{...r,file:null,preview:null},blob};rememberStoreReady(r.sourceKey,artifact);await saveFailure(item,{kind:'compressed',...artifact});report(r,'pending',100);return {r,blob};
     }catch(e){r.failedStage='compress';if(sameScope())await saveFailure(item,{kind:'original',file:original});throw e}
    },
    upload:async(item,{r,blob})=>{
     check();
     let existing=(r.fromPreparedCache?matchIndex.find(r):null)||newUploads.find(r);
     if(existing){done(r,existing,true);return}
     // Reserve a matching recording synchronously before any await. A duplicate
     // depends on the actual result of the first active upload.
     const match=find(r,[...claims.values()].map(x=>x.row));if(match){if(!deferredDuplicates.has(match))deferredDuplicates.set(match,[]);deferredDuplicates.get(match).push(r);return}
     claims.set(r.id,{row:r});
     let uploaded=null;
     try{
      // R2 already supports a JPEG in the same multipart upload, and stores
      // shared covers by hash. Avoid separate cover GET/PUT before audio.
      const cachedKey=r.hash?coverRefs.get(r.hash):'';
      const inlineCover=!cachedKey&&r.cover?r.cover:null;
      let coverKey=cachedKey||'';
      if(!inlineCover&&!coverKey&&!r.hash){
       const candidates=[...new Set((catalogCoverIndex().get(albumKey(r))||[]).map(k=>legacyRefs.get(k)||k))];
       if(candidates.length===1)coverKey=candidates[0];
      }
      const [healthResult,genreData]=await Promise.all([health,genreFields(r)]);if(!healthResult.ok)throw healthResult.error;check();report(r,'uploading');
      const track=await cloud.uploadAudio(blob,{id:r.id,ext:'mp3',quality:CLOUD_QUALITY,duration:r.duration,title:r.title.trim(),artist:r.artist.trim(),album:r.album.trim(),artists:JSON.stringify(r.artists),albumArtist:r.albumArtist,trackNumber:r.trackNumber,discNumber:r.discNumber,...(coverKey?{coverKey}:{})},(percent,transfer)=>{r.transferBytes=transfer?.loaded;r.transferTotal=transfer?.total;r.progress=percent??0;update(r)},inlineCover,{store:true});
      if(cloud.account()?.id!==uid)throw Error('La cuenta cambió');await indexGenre(track,genreData);
      if(coverKey&&track.coverKey&&coverKey!==track.coverKey)legacyRefs.set(coverKey,track.coverKey);
      if(r.hash&&track.coverKey)coverRefs.set(r.hash,track.coverKey);
      uploaded=track.id;newUploads.add({...r,id:track.id,file:null,cover:null});r.pendingApproval=track.visible===false;
      try{onTrack(track,uid)}catch(e){console.warn('Catalog refresh',e)}
      done(r,track.id);if(++completedSinceFlush>=10){completedSinceFlush=0;void flush()}
     }catch(e){r.failedStage='upload';if(sameScope())await saveFailure(item,{kind:'compressed',blob,r:{...r,file:null,preview:null,coverSource:null}});throw e}
     finally{claims.delete(r.id);if(!uploaded){for(const follower of deferredDuplicates.get(r.id)||[]){follower.detail='Falló la subida del archivo equivalente. Reintentar.';follower.failedStage='upload';const saved=storeReady.get(follower.sourceKey);if(saved&&sameScope())await saveFailure({sourceId:follower.sourceKey},{kind:'compressed',...saved});report(follower,'error');release(follower)}deferredDuplicates.delete(r.id)}}
    },
    failed:(item,e)=>{const r=byItem.get(item);if(r){r.failedStage||=r.outputBytes?'upload':'compress';r.detail=e?.message||'No se pudo importar';report(r,'error');release(r)}else onStage?.(item.order,{status:'error',progress:0,failedStage:item.retryStage&&retryMode==='stage'?item.retryStage:'download',storageId:item.retryStorageId,error:e?.message||'No se pudo descargar'});}
   });
   return !result.stopped;
  }finally{
   await flush();for(const r of rows)release(r);if(cloud.account()?.id!==uid||externalDiscard){storeReady.clear();storeReadyBytes=0;storeReadyScope=''}running=false;reset();render();
  }
 }
 async function importFiles(files,done,{managed=false,show=true,batchPolicy=null,onStage=null}={}){
  if(running||reading||reviewing||hasPending()||!files.length||!canStart())return false;
  if(show&&!modal.open)modal.showModal();
  try{
   if(!await select(files,done,managed,batchPolicy,onStage)||externalDiscard)return false;
   // An all-invalid batch is accounted for without blocking later batches.
   if(managed&&!rows.some(editable)){done?.([]);return true}
   onUploadStart();const started=await start();return managed?started===true:true;
  }finally{
   if((managed||externalDiscard)&&!running&&!reading&&!reviewing){reset();if(managed&&modal.open)modal.close();render()}
  }
 }
 return {open,recover,progressSummary,importFiles,importStoreStream,hasPending,discardExternal,busy:()=>running||reading||reviewing,reset:()=>{if(!running&&!reading&&!reviewing)reset()}};
}
