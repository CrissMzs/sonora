// Only used by the bundled iOS frontend. Store actual image bytes, never expiring URLs.
export function createNativeCoverCache({scope, canFetch, current, resolve, changed}) {
  const urls=new Map(), queued=new Map(), retry=new Map(), absent=new Set();
  let dbPromise, running=false, activeKey=null, timer=0;
  const db=()=>dbPromise??=new Promise((ok,no)=>{
    const r=indexedDB.open('noise-tauri-artwork',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('covers');
    r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
  }).catch(e=>{dbPromise=null;throw e});
  async function storage(key,blob){
    const d=await db(),tx=d.transaction('covers',blob?'readwrite':'readonly'),s=tx.objectStore('covers');
    return new Promise((ok,no)=>{const r=blob?s.put(blob,key):s.get(key);tx.oncomplete=()=>ok(r.result);tx.onerror=tx.onabort=()=>no(tx.error)});
  }
  const keyFor=(t,s)=>JSON.stringify([s,t.coverKey||t.id||t.cover]);
  function schedule(delay=0){if(!timer)timer=setTimeout(()=>{timer=0;void pump()},delay)}
  async function pump(){
    if(running||!queued.size)return;
    const now=Date.now(),active=scope();
    for(const [k,j] of queued)if(j.scope!==active)queued.delete(k);
    const entries=[...queued].filter(([k,j])=>(retry.get(k)||0)<=now&&(!absent.has(k)||canFetch()));
    const selected=entries.find(([,j])=>current()===j.track.id)||entries[0];
    if(!selected){if(queued.size)schedule(1500);return}
    const [key,j]=selected;running=true;activeKey=key;queued.delete(key);
    try{
      let blob=absent.has(key)?null:await storage(key).catch(()=>null);
      if(!blob){absent.add(key);if(!canFetch()){queued.set(key,j);return}
        const src=await resolve(j.track);
        if(!/^https:\/\//i.test(src||''))throw Error('No cover URL');
        let response=await fetch(src,{signal:AbortSignal.timeout(12000)});
        if(!response.ok&&j.track.coverKey){const fresh=await resolve(j.track,true);if(fresh&&fresh!==src)response=await fetch(fresh,{signal:AbortSignal.timeout(12000)})}
        if(!response.ok)throw Error('Cover unavailable');
        blob=await response.blob();
        if(!blob.size||blob.size>8*1024*1024)throw Error('Cover size');
        if(!blob.type.startsWith('image/'))blob=blob.slice(0,blob.size,'image/jpeg');
        const test=URL.createObjectURL(blob);
        try{const image=new Image();image.src=test;await image.decode()}finally{URL.revokeObjectURL(test)}
        await storage(key,blob).catch(()=>{});
      }
      if(j.scope!==scope())return;
      const url=URL.createObjectURL(blob);urls.set(key,url);retry.delete(key);absent.delete(key);changed();
    }catch{retry.set(key,Date.now()+60000);queued.set(key,j)}
    finally{running=false;activeKey=null;if(queued.size)schedule(100)}
  }
  return {get(t,fallback=''){
    if(!t)return fallback;
    const s=scope(),key=keyFor(t,s);
    if(urls.has(key))return urls.get(key);
    if(fallback)return fallback;
    if(!(t.coverKey||/^https:\/\//i.test(t.cover||'')))return '';
    if(key!==activeKey&&!queued.has(key)){if(queued.size>=300)queued.delete(queued.keys().next().value);queued.set(key,{track:t,scope:s})}
    schedule(25);return '';
  },wake(){retry.clear();schedule(0)}};
}
