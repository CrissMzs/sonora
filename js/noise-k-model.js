// Optional MDX-Net model: installed explicitly, shared with the former laboratory.
export const MODEL_BYTES=29700000;
const CACHE='noise-k-neural-models-v1',RUNTIME='noise-k-runtime-v1',URL='https://huggingface.co/Politrees/UVR_resources/resolve/main/models/MDXNet/UVR_MDXNET_9482.onnx',SHA='f4f365207c56deb115bceedff3ad8fe98a751c745f9e370cecec6226b8b47184';
const key=()=>new globalThis.URL('./noise-k-model-mdx',location.href).href;
export function normalizeNeuralSettings(v){return {engine:'mdx',enabled:v?.enabled===true,realtime:v?.realtime===true,mode:v?.engine==='mdx'&&['vocals-off','music-off'].includes(v.mode)?v.mode:'off'}}
export async function modelInstalled(){try{return !!(await (await caches.open(CACHE)).match(key()))}catch{return false}}
export async function readModel(){const r=await (await caches.open(CACHE)).match(key());if(!r)throw Error('Instala MDX-Net en Ajustes > Ecualizador > Beta.');return r.arrayBuffer()}
export async function installModel(signal,progress=()=>{}){
 const c=await caches.open(CACHE);if(await c.match(key()))return readModel();
 const r=await fetch(URL,{signal,credentials:'omit'});if(!r.ok)throw Error('No se pudo descargar MDX-Net.');
 const chunks=[];let n=0;const reader=r.body?.getReader();if(reader){try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>32e6)throw Error('Modelo demasiado grande');chunks.push(value);progress(Math.min(.95,n/MODEL_BYTES))}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}}
 const b=reader?await new Blob(chunks).arrayBuffer():await r.arrayBuffer();
 if(signal?.aborted)throw Error('Cancelado');if(b.byteLength>32e6)throw Error('Modelo demasiado grande');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==SHA)throw Error('El modelo no coincide con su checksum.');
 if(signal?.aborted)throw Error('Cancelado');await c.put(key(),new Response(b,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(b.byteLength)}}));progress(1);return b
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
export function createStemEncoder(){const {ask,close}=requestWorker('./noise-k-encoder-worker.js');return {init:()=>ask({type:'init'}),push:(music,vocals)=>ask({type:'chunk',music,vocals},[...music,...vocals].map(x=>x.buffer)),finish:()=>ask({type:'finish'}),close}}
