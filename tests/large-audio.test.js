import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {needsDiskAudio,mp3Header,inspectLargeMP3,prepareLargeMP3,storeDiskAudio,removeDiskAudio,MAX_SOURCE_BYTES,MiB} from '../js/large-audio.js';
import worker from '../cloud/worker.js';

test('large audio route includes duration, size and unknown duration',()=>{
 assert.equal(needsDiskAudio(2*MiB,180),false);
 assert.equal(needsDiskAudio(2*MiB,480),true);
 assert.equal(needsDiskAudio(56*MiB,58*60),true);
 assert.equal(needsDiskAudio(2*MiB,58*60),true);
 assert.equal(needsDiskAudio(2*MiB,0),true);
});
const header128=Uint8Array.of(255,251,144,0),header320=Uint8Array.of(255,251,224,0);
function virtualMP3(header,seconds){
 const h=mp3Header(header),frames=Math.ceil(seconds*h.rate/h.samples),size=frames*h.length;
 let maxSlice=0;const file={size,name:'audio.mp3',type:'audio/mpeg',slice(from=0,to=size){const n=to-from;maxSlice=Math.max(maxSlice,n);const bytes=new Uint8Array(n);for(let i=0;i<n;i++){const offset=(from+i)%h.length;if(offset<4)bytes[i]=header[offset]}return new Blob([bytes])}};
 return {file,getMaxSlice:()=>maxSlice};
}
test('58-minute 128 kbps MP3 is scanned in bounded slices and reused without decoding',async()=>{
 const {file,getMaxSlice}=virtualMP3(header128,58*60);
 assert.ok(file.size>25*MiB);
 const prepared=await prepareLargeMP3(file);
 assert.equal(prepared.blob,file);assert.ok(Math.abs(prepared.duration-58*60)<.03);assert.ok(getMaxSlice()<=512*1024);
});
test('a higher bitrate MP3 needs incremental transcoding; malformed input is rejected',async()=>{
 const {file}=virtualMP3(header320,4);assert.equal((await inspectLargeMP3(file)).requiresCompression,true);
 await assert.rejects(inspectLargeMP3(new Blob([new Uint8Array(64)])),/tramas/);
});
test('OPFS checkpoints, resumes with offset and reuses completed data',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator'),files=new Map();
 const dir={async getFileHandle(name){if(!files.has(name))files.set(name,new Uint8Array());return {async getFile(){return new File([files.get(name)],name)},async createWritable({keepExistingData}={}){let data=keepExistingData?files.get(name).slice():new Uint8Array(),pos=0;return {async truncate(n){data=data.slice(0,n)},async seek(n){pos=n},async write(bytes){const next=new Uint8Array(Math.max(data.length,pos+bytes.length));next.set(data);next.set(bytes,pos);data=next;pos+=bytes.length},async close(){files.set(name,data)},async abort(){}}}}},async removeEntry(name){files.delete(name)}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}}});
 try{
  const base={key:'test',name:'a.mp3',type:'audio/mpeg',size:10*MiB,resume:true};
  await assert.rejects(storeDiskAudio({...base,iterate:async function*(){for(let i=0;i<8;i++)yield new Uint8Array(MiB).fill(7);throw Error('offline')}}),/offline/);
  assert.equal(files.get('test').length,8*MiB);
  const completed=await storeDiskAudio({...base,iterate:async function*(offset){assert.equal(offset,8*MiB);yield new Uint8Array(2*MiB).fill(9)}});
  assert.equal(completed.size,10*MiB);assert.equal(new Uint8Array(await completed.slice(-1).arrayBuffer())[0],9);
  await storeDiskAudio({...base,iterate(){throw Error('must not redownload')}});
  await removeDiskAudio(completed);assert.equal(files.size,0);
  // No extra next() or EOF roundtrip after receiving the advertised bytes.
  let advanced=false,closed=false;
  const exact=await storeDiskAudio({key:'exact',name:'a.mp3',type:'audio/mpeg',size:4096,resume:true,iterate:async function*(){try{yield new Uint8Array(4096).fill(3);advanced=true;throw Error('unexpected extra read')}finally{closed=true}}});
  assert.equal(exact.size,4096);assert.equal(advanced,false);assert.equal(closed,true);
  await removeDiskAudio(exact);
  const partial={key:'partial',name:'a.mp3',type:'audio/mpeg',size:3*4096,resume:true};
  await assert.rejects(storeDiskAudio({...partial,iterate:async function*(){yield new Uint8Array(4096).fill(2);throw Error('offline')}}),/offline/);
  assert.equal(files.get('partial').length,4096);
  const resumed=await storeDiskAudio({...partial,iterate:async function*(offset){assert.equal(offset,4096);yield new Uint8Array(8192).fill(4)}});
  assert.equal(resumed.size,12288);assert.equal(new Uint8Array(await resumed.slice(0,1).arrayBuffer())[0],2);
  await removeDiskAudio(resumed);
  await assert.rejects(storeDiskAudio({...base,size:MAX_SOURCE_BYTES+1}),/256/);
 }finally{if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator}
});
test('OPFS sync-access fallback saves bounded blocks when createWritable is missing',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator'),originalWorker=globalThis.Worker;
 const files=new Map(),source=readFileSync(new URL('../js/disk-audio-worker.js',import.meta.url),'utf8');
 const dir={async getFileHandle(key){if(!files.has(key))files.set(key,new Uint8Array());return {
  async getFile(){return new File([files.get(key)],key)},
  async createSyncAccessHandle(){return {
   getSize:()=>files.get(key).length,truncate(n){const bytes=new Uint8Array(n);bytes.set(files.get(key).subarray(0,n));files.set(key,bytes)},
   write(bytes,{at}){const next=new Uint8Array(Math.max(files.get(key).length,at+bytes.length));next.set(files.get(key));next.set(bytes,at);files.set(key,next);return bytes.length},
   flush(){},close(){}
  }}
 }},async removeEntry(key){files.delete(key)}};
 const navigator={storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:navigator});
 let workers=0,terminated=0;
 globalThis.Worker=class{
  constructor(){workers++;const self={postMessage:data=>queueMicrotask(()=>this.onmessage?.({data}))};runInNewContext(source,{self,navigator});this.self=self}
  postMessage(data){queueMicrotask(()=>this.self.onmessage({data}))}
  terminate(){terminated++}
 };
 try{
  const base={key:'sync',name:'a.mp3',type:'audio/mpeg',size:8192,resume:true};
  await assert.rejects(storeDiskAudio({...base,iterate:async function*(){yield new Uint8Array(4096).fill(5);throw Error('offline')}}),/offline/);
  const file=await storeDiskAudio({...base,iterate:async function*(offset){assert.equal(offset,4096);yield new Uint8Array(4096).fill(6)}});
  assert.equal(file.size,8192);assert.deepEqual([...new Uint8Array(await file.slice(4095,4097).arrayBuffer())],[5,6]);
  assert.equal(workers,2);assert.equal(terminated,2);
  await removeDiskAudio(file);assert.equal(files.size,0);
 }finally{globalThis.Worker=originalWorker;if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator}
});
test('Worker streams a 56 MiB MP3 and rejects malformed large audio without buffering',async()=>{
 const originalFetch=globalThis.fetch,originalFixed=globalThis.FixedLengthStream;
 globalThis.FixedLengthStream=class{constructor(){return new TransformStream()}};
 const uid='00000000-0000-0000-0000-000000000001',id='00000000-0000-0000-0000-000000000002',size=56*MiB;
 let written=0,peak=0;
 globalThis.fetch=async()=>Response.json({id:uid});
 const bucket={async head(){return null},async put(key,value,options){assert.ok(value instanceof ReadableStream);const reader=value.getReader();for(;;){const {done,value:chunk}=await reader.read();if(done)break;written+=chunk.byteLength;peak=Math.max(peak,chunk.byteLength)}return {key,size:written,customMetadata:options.customMetadata}}};
 const env={APP_ORIGIN:'https://noise.test',SUPABASE_URL:'https://sb.test',SUPABASE_KEY:'test',OWNER_USER_ID:uid,SIGNING_SECRET:'test',MUSIC:bucket};
 const make=(valid)=>{let pos=0;const body=new ReadableStream({pull(controller){if(pos===size)return controller.close();const data=new Uint8Array(Math.min(MiB,size-pos));if(!pos&&valid)data.set(header128);pos+=data.byteLength;controller.enqueue(data)}});return new Request('https://worker.test/upload?stream=1&ext=mp3&quality=128&id='+id+'&duration=3670&title=Test&artist=Test',{method:'PUT',headers:{Authorization:'Bearer test','Content-Type':'audio/mpeg','Content-Length':String(size)},body,duplex:'half'})};
 try{
 const response=await worker.fetch(make(true),env);assert.equal(response.status,201,await response.clone().text());assert.equal(written,size);assert.ok(peak<=MiB);assert.equal((await response.json()).size,size);
 written=0;const invalid=await worker.fetch(make(false),env);assert.equal(invalid.status,415);assert.equal(written,0);
 }finally{globalThis.fetch=originalFetch;globalThis.FixedLengthStream=originalFixed}
});
test('conditional streaming write that loses a race does not hang or overwrite',async()=>{
 const originalFetch=globalThis.fetch,originalFixed=globalThis.FixedLengthStream;
 globalThis.FixedLengthStream=class{constructor(){return new TransformStream()}};
 const uid='00000000-0000-0000-0000-000000000001',id='00000000-0000-0000-0000-000000000002';
 globalThis.fetch=async()=>Response.json({id:uid});let exists=false;
 const key='music/uploads/'+id+'.mp3';
 const bucket={async head(){return exists?{key,customMetadata:{sonora:JSON.stringify({id,title:'Already saved',artist:'Artist',visible:true,quality:'128'})}}:null},async put(){exists=true;return null}};
 const env={APP_ORIGIN:'https://noise.test',SUPABASE_URL:'https://sb.test',SUPABASE_KEY:'test',OWNER_USER_ID:uid,SIGNING_SECRET:'test',MUSIC:bucket};
 const body=new Uint8Array(MiB);body.set(header128);
 try{const r=await worker.fetch(new Request('https://worker.test/upload?stream=1&ext=mp3&quality=128&id='+id+'&duration=66&title=Test&artist=Test',{method:'PUT',headers:{Authorization:'Bearer test','Content-Type':'audio/mpeg','Content-Length':String(body.length)},body}),env);assert.equal(r.status,200);assert.equal((await r.json()).title,'Already saved')}
 finally{globalThis.fetch=originalFetch;globalThis.FixedLengthStream=originalFixed}
});
