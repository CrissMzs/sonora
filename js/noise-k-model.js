// Optional MDX-Net model: installed explicitly, shared with the former laboratory.
export const MODEL_BYTES=29700000;
const CACHE='noise-k-neural-models-v1',RUNTIME='noise-k-runtime-v1',URL='https://huggingface.co/Politrees/UVR_resources/resolve/main/models/MDXNet/UVR_MDXNET_9482.onnx',SHA='f4f365207c56deb115bceedff3ad8fe98a751c745f9e370cecec6226b8b47184';
const key=()=>new globalThis.URL('./noise-k-model-mdx',location.href).href;
export function normalizeNeuralSettings(v){return {engine:'mdx',enabled:v?.enabled===true,realtime:false,mode:v?.engine==='mdx'&&v?.enabled===true&&v.mode==='vocals-off'?'vocals-off':'off'}}
export const RUNTIME_FILES=Object.freeze(['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']);
const RUNTIME_URL='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const MAX_MODEL_BYTES=32000000;
const checkAbort=signal=>{if(signal?.aborted)throw new DOMException('Cancelado','AbortError')};
export async function modelInstalled(){try{const cache=await caches.open(CACHE);if(!await cache.match(key()))return false;const runtime=await caches.open(RUNTIME);for(const name of RUNTIME_FILES)if(!await runtime.match(RUNTIME_URL+name))return false;return true}catch{return false}}
export async function readModel(){const r=await (await caches.open(CACHE)).match(key());if(!r)throw Error('Instala MDX-Net en Ajustes > Nøise Artifacts.');return r.arrayBuffer()}
// Keep only one bounded buffer during verification, not a list of chunks plus a
// Blob plus a second ArrayBuffer. Release it before downloading the ONNX assets.
export async function downloadVerifiedModel(cache,url,cacheKey,signal,progress,expectedHash=SHA){
 const r=await fetch(url,{signal,credentials:'omit'});if(!r.ok)throw Error('No se pudo descargar MDX-Net.');
 const declared=Number(r.headers.get('content-length'));if(declared>MAX_MODEL_BYTES)throw Error('Modelo demasiado grande');
 const reader=r.body?.getReader();let bytes;
 if(reader){const buffer=new Uint8Array(declared>0?declared:MAX_MODEL_BYTES);let n=0;
  try{for(;;){checkAbort(signal);const {done,value}=await reader.read();if(done)break;if(n+value.byteLength>buffer.byteLength)throw Error('Modelo demasiado grande');buffer.set(value,n);n+=value.byteLength;progress(Math.min(1,n/(declared||MODEL_BYTES)))}bytes=buffer.subarray(0,n)}
  catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 }else{bytes=new Uint8Array(await r.arrayBuffer());if(bytes.byteLength>MAX_MODEL_BYTES)throw Error('Modelo demasiado grande')}
 checkAbort(signal);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==expectedHash)throw Error('El modelo no coincide con su checksum.');
 checkAbort(signal);await cache.put(cacheKey,new Response(bytes,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(bytes.byteLength)}}));checkAbort(signal);progress(1)
}
// Installing means the validated model and all runtime files are on disk. Do
// not instantiate a full WASM inference session just to test installation: on
// phones that creates the peak memory usage before any conversion is requested.
export async function installModel(signal,progress=()=>{}){
 checkAbort(signal);const c=await caches.open(CACHE);
 if(!await c.match(key()))await downloadVerifiedModel(c,URL,key(),signal,p=>progress(p*.65));
 progress(.65);const runtime=await caches.open(RUNTIME);
 for(let i=0;i<RUNTIME_FILES.length;i++){
  checkAbort(signal);const url=RUNTIME_URL+RUNTIME_FILES[i];
  if(!await runtime.match(url)){
   const response=await fetch(url+'?noise-runtime-install=1',{signal,credentials:'omit'});
   if(!response.ok||response.type==='opaque')throw Error('No se pudo descargar el motor ONNX.');
   await runtime.put(url,response);checkAbort(signal)
  }
  progress(.65+.35*(i+1)/RUNTIME_FILES.length)
 }
 return true
}
export async function removeModel(){await caches.delete(CACHE);await caches.delete(RUNTIME)}
function requestWorker(path,options){
 const w=new Worker(new globalThis.URL(path,import.meta.url),options);let pending=null,closed=false;
 function fail(e){if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(e)}}
 w.onmessage=({data})=>{if(!pending)return;const p=pending;pending=null;clearTimeout(p.timer);if(data.error)p.reject(Error(data.error));else p.resolve(data)};
 w.onerror=e=>{fail(Error(e.message||'El motor Neural se interrumpió'));close()};
 function ask(data,transfer=[],timeout=120000){if(closed||pending)return Promise.reject(Error('Motor ocupado o cerrado'));return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{fail(Error('El motor Neural tardó demasiado'));close()},timeout);pending={resolve,reject,timer};try{w.postMessage(data,transfer)}catch(e){fail(e)}})}
 function close(){if(closed)return;closed=true;w.terminate();fail(Error('Procesamiento cancelado'))}
 return {ask,close}
}
export function createModelWorker(){const {ask,close}=requestWorker('./noise-k-playback-worker.js',{type:'module'});return {init:bytes=>ask({type:'init',bytes},[bytes]),process:(channels,mode,offset,length)=>ask({type:'chunk',channels,mode,offset,length},channels.map(x=>x.buffer)),close}}
export function createStemEncoder(){const {ask,close}=requestWorker('./noise-k-encoder-worker.js');return {init:()=>ask({type:'init'}),push:channels=>ask({type:'chunk',channels},channels.map(x=>x.buffer)),finish:()=>ask({type:'finish'}),close}}
