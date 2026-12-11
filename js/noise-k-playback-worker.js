import {separatePCM} from './noise-k-dsp.js';
const CDN='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';let ort,session,busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;
 try{
  if(data.type==='init'){ort=await import(CDN+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=CDN;session=await ort.InferenceSession.create(data.bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});self.postMessage({ready:true});return}
  if(!session||data.type!=='chunk')throw Error('MDX-Net no está inicializado');
  const result=await separatePCM(data.channels,'mdx',async(input,shape)=>{
   const t=new ort.Tensor('float32',input,shape);let outputs;
   try{outputs=await session.run({[session.inputNames[0]]:t});return {v:Float32Array.from(outputs[session.outputNames[0]].data)}}finally{t.dispose?.();if(outputs)for(const o of Object.values(outputs))o.dispose?.()}
  });
  if(data.mode==='both'){const music=result.music.map(x=>x.slice(data.offset,data.offset+data.length)),vocals=result.vocals.map(x=>x.slice(data.offset,data.offset+data.length));self.postMessage({music,vocals},[...music,...vocals].map(x=>x.buffer));return}
  const stem=data.mode==='vocals-off'?result.music:result.vocals;
  const channels=stem.map(x=>x.slice(data.offset,data.offset+data.length));
  self.postMessage({channels},channels.map(x=>x.buffer))
 }catch(e){self.postMessage({error:e.message||String(e)})}finally{busy=false}
};
