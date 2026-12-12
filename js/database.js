const db = new Promise((resolve,reject)=>{const r=indexedDB.open('sonora-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('audio',{keyPath:'id'});r.result.createObjectStore('state')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function tx(store,mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction(store,mode);const r=fn(t.objectStore(store));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export const getAudio=id=>tx('audio','readonly',s=>s.get(id));
export const allAudio=()=>tx('audio','readonly',s=>s.getAll());
// Small metadata records live alongside the existing library state, without
// changing the database version or copying the downloaded audio files.
const metaPrefix='audio-meta:',metaMarker='audio-meta-ready-v1',metaRange=()=>IDBKeyRange.bound(metaPrefix,metaPrefix+'\uffff');
const audioMeta=v=>({id:v.id,size:v.size,quality:v.quality,track:v.track});
async function audioWrite(fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction(['audio','state'],'readwrite');fn(t.objectStore('audio'),t.objectStore('state'));t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export const putAudio=v=>audioWrite((audio,state)=>{audio.put(v);state.put(audioMeta(v),metaPrefix+v.id)});
export const removeAudio=id=>audioWrite((audio,state)=>{audio.delete(id);state.delete(metaPrefix+id)});
export async function allAudioMetadata(){
 try{
 const ready=await tx('state','readonly',s=>s.get(metaMarker));
 if(ready)return await tx('state','readonly',s=>s.getAll(metaRange()));
 // One-time migration of legacy downloads. It runs after the initial UI
 // renders; only metadata is returned to the caller.
 const d=await db;return await new Promise((resolve,reject)=>{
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


const retryIndexKey='store-retry:index:v1',retryPrefix='store-retry:artifact:v1:',retryLimit=256*1024*1024,retryCountLimit=40,retryTtl=7*24*60*60*1000;
const retryKey=(scope,id)=>retryPrefix+JSON.stringify([scope,String(id)]);
export async function getStoreRetry(scope,id){const v=await tx('state','readonly',s=>s.get(retryKey(scope,id)));return v&&Date.now()-Number(v.savedAt||0)<=retryTtl?v:null}
async function mutateStoreRetry(scope,id,artifact=null){
 const d=await db,key=retryKey(scope,id),size=artifact?(artifact.blob?.size||artifact.file?.size||0)+(artifact.r?.cover?.size||0):0;
 if(artifact&&(!size||size>retryLimit))return false;
 return new Promise((resolve,reject)=>{
  const t=d.transaction('state','readwrite'),s=t.objectStore('state'),r=s.get(retryIndexKey);
  r.onsuccess=()=>{
   const now=Date.now(),list=Array.isArray(r.result)?r.result:[];
   const keep=[];let used=0;
   for(const e of list){if(e.key===key||now-e.time>retryTtl){s.delete(e.key);continue}keep.push(e);used+=e.size}
   if(artifact){while(keep.length&&(keep.length>=retryCountLimit||used+size>retryLimit)){const old=keep.shift();used-=old.size;s.delete(old.key)}s.put({...artifact,savedAt:now},key);keep.push({key,size,time:now})}
   else s.delete(key);
   s.put(keep,retryIndexKey);
  };
  t.oncomplete=()=>resolve(true);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);
 });
}
export const putStoreRetry=(scope,id,artifact)=>mutateStoreRetry(scope,id,artifact);
export const removeStoreRetry=(scope,id)=>mutateStoreRetry(scope,id);


// Neural stems are independent of ordinary downloads. Metadata can be listed
// without loading audio blobs; deletion and writes commit atomically.
const neuralPrefix='noise-k:stem:v1:',neuralMetaPrefix='noise-k:meta:v1:';
const neuralKey=(prefix,scope,id,mode)=>prefix+JSON.stringify([scope,String(id),mode]);
const neuralRange=scope=>{const p=neuralMetaPrefix+JSON.stringify([scope]).slice(0,-1)+',';return IDBKeyRange.bound(p,p+'\uffff')};
export const getNeuralStem=(scope,id,mode)=>tx('state','readonly',s=>s.get(neuralKey(neuralPrefix,scope,id,mode)));
export const hasNeuralStem=(scope,id,mode)=>tx('state','readonly',s=>s.getKey(neuralKey(neuralPrefix,scope,id,mode))).then(k=>k!==undefined);
export const listNeuralStems=scope=>tx('state','readonly',s=>s.getAll(neuralRange(scope)));
export async function putNeuralStems(scope,rows){
 const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');
 for(const row of rows){const {blob,...meta}=row;s.put(blob,neuralKey(neuralPrefix,scope,row.id,row.mode));s.put({...meta,size:blob.size},neuralKey(neuralMetaPrefix,scope,row.id,row.mode))}
 t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})
}
export async function removeNeuralStem(scope,id,mode){
 const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');s.delete(neuralKey(neuralPrefix,scope,id,mode));s.delete(neuralKey(neuralMetaPrefix,scope,id,mode));t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})
}

// Generated descriptions are private to this browser/account, not synced.
const noiseDataKey=(scope,kind,id)=>'noise-data:v1:'+JSON.stringify([scope,kind,String(id)]);
export const getNoiseData=(scope,kind,id)=>tx('state','readonly',s=>s.get(noiseDataKey(scope,kind,id)));
export const putNoiseData=(scope,kind,id,value)=>tx('state','readwrite',s=>s.put({text:String(value.text).slice(0,12000),provider:value.provider,at:Date.now()},noiseDataKey(scope,kind,id)));

const genreJobKey=scope=>'noise.genre-sync.v1.'+scope;
export const getGenreJob=scope=>tx('state','readonly',s=>s.get(genreJobKey(scope)));
export const putGenreJob=(scope,value)=>tx('state','readwrite',s=>s.put(value,genreJobKey(scope)));

const uploadGenrePrefix=scope=>'genre-upload:'+scope+':';
export const putUploadGenre=(scope,id,row)=>tx('state','readwrite',s=>s.put({id,row},uploadGenrePrefix(scope)+id));
export const listUploadGenres=scope=>{const p=uploadGenrePrefix(scope);return tx('state','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')))};
export async function removeUploadGenres(scope,ids){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('state','readwrite'),s=t.objectStore('state');for(const id of ids)s.delete(uploadGenrePrefix(scope)+id);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}

// Small recovery records in the existing state store, independent of localStorage.
// A logout tombstone is retained rather than deleting the record.
export const getRecovery=key=>tx('state','readonly',s=>s.get('recovery:'+key));
export const putRecovery=(key,value)=>tx('state','readwrite',s=>s.put(value,'recovery:'+key));

// Startup reads are bounded; slow or locked IndexedDB cannot leave the UI waiting forever.
export function readStartupLocal(task,ms=650){let timer;return Promise.race([Promise.resolve(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Almacenamiento local ocupado')),ms)})]).finally(()=>clearTimeout(timer))}

 // Manual originals and small checkpoints are committed per track, never as one giant blob.
const manualPrefix=scope=>'manual-import:v1:'+JSON.stringify(scope)+':';
export const putManualImport=(scope,row)=>tx('state','readwrite',s=>s.put(row,manualPrefix(scope)+row.id));
export const listManualImports=scope=>{const p=manualPrefix(scope);return tx('state','readonly',s=>s.getAll(IDBKeyRange.bound(p,p+'\uffff')))};
export const clearManualImports=scope=>{const p=manualPrefix(scope);return tx('state','readwrite',s=>s.delete(IDBKeyRange.bound(p,p+'\uffff')))};
