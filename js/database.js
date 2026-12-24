let connection;
// WebKit can abort an IndexedDB open after the app wakes. Do not cache a
// rejected promise or a closed connection for the lifetime of the PWA.
function openDatabase(){
 if(connection)return connection;
 const opening=new Promise((resolve,reject)=>{
  const r=indexedDB.open('sonora-v1',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('audio',{keyPath:'id'});r.result.createObjectStore('state')};
  r.onsuccess=()=>{const db=r.result;const invalidate=()=>{if(connection===opening)connection=null};db.onclose=invalidate;db.onversionchange=()=>{invalidate();db.close()};resolve(db)};
  r.onerror=()=>reject(r.error||new DOMException('No se pudo abrir el almacenamiento','AbortError'));
 });
 connection=opening;opening.catch(()=>{if(connection===opening)connection=null});return opening;
}
async function tx(store,mode,fn){const d=await openDatabase();return new Promise((resolve,reject)=>{const t=d.transaction(store,mode);const r=fn(t.objectStore(store));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export const getAudio=id=>tx('audio','readonly',s=>s.get(id));
export const allAudio=()=>tx('audio','readonly',s=>s.getAll());
// Small metadata records live alongside the existing library state, without
// changing the database version or copying the downloaded audio files.
const metaPrefix='audio-meta:',metaMarker='audio-meta-ready-v1',metaRange=()=>IDBKeyRange.bound(metaPrefix,metaPrefix+'\uffff');
const audioMeta=v=>({id:v.id,size:v.size,quality:v.quality,track:v.track});
async function audioWrite(fn){const d=await openDatabase();return new Promise((resolve,reject)=>{const t=d.transaction(['audio','state'],'readwrite');fn(t.objectStore('audio'),t.objectStore('state'));t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export const putAudio=v=>audioWrite((audio,state)=>{audio.put(v);state.put(audioMeta(v),metaPrefix+v.id)});
export const removeAudio=id=>audioWrite((audio,state)=>{audio.delete(id);state.delete(metaPrefix+id)});
export async function allAudioMetadata(){
 try{
 const ready=await tx('state','readonly',s=>s.get(metaMarker));
 if(ready)return await tx('state','readonly',s=>s.getAll(metaRange()));
 // One-time migration of legacy downloads. It runs after the initial UI
 // renders; only metadata is returned to the caller.
 const d=await openDatabase();return await new Promise((resolve,reject)=>{
  const t=d.transaction(['audio','state'],'readwrite'),audio=t.objectStore('audio'),state=t.objectStore('state'),rows=[];
  state.delete(metaRange());const cursor=audio.openCursor();
  cursor.onsuccess=()=>{const c=cursor.result;if(c){const row=audioMeta(c.value);rows.push(row);state.put(row,metaPrefix+row.id);c.continue()}else state.put(true,metaMarker)};
  t.oncomplete=()=>resolve(rows);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)
 });
 }catch{return (await allAudio()).map(audioMeta)}
}
export const getState=()=>tx('state','readonly',s=>s.get('library'));
export const putState=v=>tx('state','readwrite',s=>s.put(v,'library'));
export const clearAudio=()=>audioWrite((audio,state)=>{audio.clear();state.delete(metaRange());state.put(true,metaMarker)});
export const getCatalogCache=key=>tx('state','readonly',s=>s.get('catalog-cache:'+key));
export const putCatalogCache=(key,rows)=>tx('state','readwrite',s=>s.put(rows,'catalog-cache:'+key));


// Retire the old import audio cache. Range deletion does not read any blobs.
const retiredStorePrefix='store-retry:artifact:v1:',retiredStoreIndex='store-retry:index:v1';
export function clearStoreRetryArtifacts(){return tx('state','readwrite',s=>{s.delete(IDBKeyRange.bound(retiredStorePrefix,retiredStorePrefix+'\uffff'));return s.delete(retiredStoreIndex)})}

// Neural stems are independent of ordinary downloads. Metadata can be listed
// without loading audio blobs; deletion and writes commit atomically.
const neuralPrefix='noise-k:stem:v1:',neuralMetaPrefix='noise-k:meta:v1:';
const neuralKey=(prefix,scope,id,mode)=>prefix+JSON.stringify([scope,String(id),mode]);
const neuralRange=scope=>{const p=neuralMetaPrefix+JSON.stringify([scope]).slice(0,-1)+',';return IDBKeyRange.bound(p,p+'\uffff')};
export const getNeuralStem=(scope,id,mode)=>tx('state','readonly',s=>s.get(neuralKey(neuralPrefix,scope,id,mode)));
export const hasNeuralStem=(scope,id,mode)=>tx('state','readonly',s=>s.getKey(neuralKey(neuralPrefix,scope,id,mode))).then(k=>k!==undefined);
export const listNeuralStems=scope=>tx('state','readonly',s=>s.getAll(neuralRange(scope)));
export async function putNeuralStems(scope,rows){
 const d=await openDatabase();return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');
 for(const row of rows){const {blob,...meta}=row;s.put(blob,neuralKey(neuralPrefix,scope,row.id,row.mode));s.put({...meta,size:blob.size},neuralKey(neuralMetaPrefix,scope,row.id,row.mode))}
 t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})
}
export async function removeNeuralStem(scope,id,mode){
 const d=await openDatabase();return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');s.delete(neuralKey(neuralPrefix,scope,id,mode));s.delete(neuralKey(neuralMetaPrefix,scope,id,mode));t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})
}

// Generated descriptions are private to this browser/account, not synced.
const noiseDataKey=(scope,kind,id)=>'noise-data:v1:'+JSON.stringify([scope,kind,String(id)]);
export const getNoiseData=(scope,kind,id)=>tx('state','readonly',s=>s.get(noiseDataKey(scope,kind,id)));
export const putNoiseData=(scope,kind,id,value)=>tx('state','readwrite',s=>s.put({text:String(value.text).slice(0,12000),provider:value.provider,...(kind==='song'&&Array.isArray(value.questions)?{questions:value.questions.filter(q=>typeof q==='string').slice(0,3).map(q=>q.slice(0,85))}:{}),at:Date.now()},noiseDataKey(scope,kind,id)));

const genreJobKey=scope=>'noise.genre-sync.v1.'+scope;
export const getGenreJob=scope=>tx('state','readonly',s=>s.get(genreJobKey(scope)));
export const putGenreJob=(scope,value)=>tx('state','readwrite',s=>s.put(value,genreJobKey(scope)));

const uploadGenrePrefix=scope=>'genre-upload:'+scope+':';
export const putUploadGenre=(scope,id,row)=>tx('state','readwrite',s=>s.put({id,row},uploadGenrePrefix(scope)+id));
export const listUploadGenres=scope=>{const p=uploadGenrePrefix(scope);return tx('state','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')))};
export async function removeUploadGenres(scope,ids){const d=await openDatabase();return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');for(const id of ids)s.delete(uploadGenrePrefix(scope)+id);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}

// Small recovery records in the existing state store, independent of localStorage.
// A logout tombstone is retained rather than deleting the record.
export const getRecovery=key=>tx('state','readonly',s=>s.get('recovery:'+key));
export const putRecovery=(key,value)=>tx('state','readwrite',s=>s.put(value,'recovery:'+key));

// Startup reads are bounded; slow or locked IndexedDB cannot leave the UI waiting forever.
export function readStartupLocal(task,ms=650){let timer;return Promise.race([Promise.resolve(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Almacenamiento local ocupado')),ms)})]).finally(()=>clearTimeout(timer))}

 // Manual originals and small checkpoints are committed per track, never as one giant blob.
const manualPrefix=scope=>'manual-import:v1:'+JSON.stringify(scope)+':';
// Strict allowlist: no File, Blob, PCM, preview URLs, or cover copies.
export function manualImportReference(row){
 const out={};for(const k of ['id','order','fileName','size','lastModified','title','artist','album','albumArtist','trackNumber','discNumber','duration','hash','status','progress','detail','resultId','metadataReady','single','pendingApproval']){const x=row[k];if(typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))out[k]=x}
 if(!out.lastModified&&Number.isFinite(row.file?.lastModified))out.lastModified=row.file.lastModified;
 if(Array.isArray(row.artists))out.artists=row.artists.filter(x=>typeof x==='string');
 return out
}
export const putManualImport=(scope,row)=>{const ref=manualImportReference(row);return tx('state','readwrite',s=>s.put(ref,manualPrefix(scope)+ref.id))};
let importCleanup;
export function cleanLegacyImportStorage(){
 if(importCleanup)return importCleanup;
 importCleanup=(async()=>{await clearStoreRetryArtifacts();const d=await openDatabase();await new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state'),prefix='manual-import:v1:',r=s.openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'));r.onsuccess=()=>{const c=r.result;if(!c)return;const v=c.value;if(v&&('file'in v||'cover'in v||'preview'in v||'coverSource'in v))c.update(manualImportReference(v));c.continue()};t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})})().catch(e=>{importCleanup=null;throw e});return importCleanup
}
export const listManualImports=scope=>{const p=manualPrefix(scope);return tx('state','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')))};
export const clearManualImports=scope=>{const p=manualPrefix(scope);return tx('state','readwrite',s=>s.delete(IDBKeyRange.bound(p,p+'\uffff')))};

// One content-addressed JPEG per account and reference, shared by all profile views.
const avatarPrefix=scope=>'profile-photo:v1:'+JSON.stringify(scope)+':';
const avatarKey=(scope,ref)=>avatarPrefix(scope)+ref;
export const getProfilePhoto=(scope,ref)=>tx('state','readonly',s=>s.get(avatarKey(scope,ref)));
export function putProfilePhoto(scope,ref,blob){if(!/^r2j:[a-f0-9]{64}$/.test(ref)||blob?.type!=='image/jpeg'||!blob.size||blob.size>24*1024)return Promise.resolve();return tx('state','readwrite',s=>s.put(blob,avatarKey(scope,ref)))}
export async function pruneProfilePhotos(scope,refs){
 const d=await openDatabase(),prefix=avatarPrefix(scope),keep=new Set(refs);
 return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state'),r=s.openKeyCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'));r.onsuccess=()=>{const c=r.result;if(!c)return;if(!keep.has(String(c.key).slice(prefix.length)))s.delete(c.key);c.continue()};t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})
}

// Listening journal: monthly shards, written atomically with their sync version.
// This avoids the localStorage quota and rewriting an entire listening year.
const wrappedPrefix=uid=>'wrapped-journal-v1:'+uid+':';
export async function getWrappedJournal(uid){
 const p=wrappedPrefix(uid),values=await tx('state','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')));
 const meta=values.find(v=>v?.kind==='meta');if(!meta)return null;
 return {...meta.journal,stats:values.filter(v=>v?.kind==='month').flatMap(v=>v.rows)}
}
export async function putWrappedJournal(uid,journal,months,cutoff){
 const d=await openDatabase(),p=wrappedPrefix(uid);
 return new Promise((resolve,reject)=>{
  const t=d.transaction('state','readwrite'),s=t.objectStore('state');
  s.put({kind:'meta',journal},p+'meta');
  for(const [month,rows] of months)s.put({kind:'month',rows},p+'month:'+month);
  s.delete(IDBKeyRange.bound(p+'month:',p+'month:'+cutoff.slice(0,7),false,true));
  t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)
 })
}
