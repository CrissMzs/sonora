import {separatePCM,wav,RATE} from './noise-k-dsp.js';
const CDN='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
self.onmessage=async({data})=>{
 let sessions=[];
 try{
  const {kind,models,channels}=data,start=performance.now();
  self.postMessage({status:'Cargando motor ONNX…'});
  const ort=await import(CDN+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=CDN;
  for(const bytes of models){sessions.push(await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'}))}
  const loaded=performance.now();
  const result=await separatePCM(channels,kind,async(input,shape)=>{
   const t=new ort.Tensor('float32',input,shape),values=[];
   try{for(const session of sessions){const outputs=await session.run({[session.inputNames[0]]:t});const output=outputs[session.outputNames[0]];values.push(Float32Array.from(output.data));for(const o of Object.values(outputs))o.dispose?.()}return {v:values[0],a:values[1]}}finally{t.dispose?.()}
  },p=>self.postMessage({status:'Separando audio…',progress:p}));
  const elapsed=(performance.now()-loaded)/1000,duration=channels[0].length/RATE,voice=wav(result.vocals),music=wav(result.music);
  self.postMessage({done:true,voice,music,elapsed,loadSeconds:(loaded-start)/1000,duration},[voice,music]);
 }catch(e){self.postMessage({error:e.message||String(e)})}finally{for(const s of sessions)try{await s.release()}catch{}}
};
