// Separate IndexedDB database: an enrichment migration never blocks audio storage.
let opening;
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const r=indexedDB.open('sonora-enrichment-v1',1);
  r.onupgradeneeded=()=>{for(const name of ['lyrics','artists'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name,{keyPath:'id'})};
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};
  r.onerror=()=>{opening=null;reject(r.error)};
  r.onblocked=()=>{opening=null;reject(Error('Caché de metadatos bloqueada'))};
 });
 return opening;
}
async function access(store,mode,fn){
 const db=await database();return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,mode),req=fn(tx.objectStore(store));
  tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
export const getEnrichment=(store,id)=>access(store,'readonly',s=>s.get(id));
export const putEnrichment=(store,row)=>access(store,'readwrite',s=>s.put(row));
export const allEnrichment=store=>access(store,'readonly',s=>s.getAll());
export const clearEnrichment=store=>access(store,'readwrite',s=>s.clear());

export const removeEnrichment=(store,id)=>access(store,'readwrite',s=>s.delete(id));
