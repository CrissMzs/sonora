const db = new Promise((resolve,reject)=>{const r=indexedDB.open('sonora-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('audio',{keyPath:'id'});r.result.createObjectStore('state')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function tx(store,mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction(store,mode);const r=fn(t.objectStore(store));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export const getAudio=id=>tx('audio','readonly',s=>s.get(id));
export const allAudio=()=>tx('audio','readonly',s=>s.getAll());
export const putAudio=v=>tx('audio','readwrite',s=>s.put(v));
export const removeAudio=id=>tx('audio','readwrite',s=>s.delete(id));
export const getState=()=>tx('state','readonly',s=>s.get('library'));
export const putState=v=>tx('state','readwrite',s=>s.put(v,'library'));
export const clearAudio=()=>tx('audio','readwrite',s=>s.clear());
