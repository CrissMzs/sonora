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

