import test from 'node:test';
import assert from 'node:assert/strict';
import {needsDiskAudio,mp3Header,inspectLargeMP3,prepareLargeMP3,storeDiskAudio,removeDiskAudio,MAX_SOURCE_BYTES,MiB} from '../js/large-audio.js';
import worker from '../cloud/worker.js';

test('large audio route includes duration, size and unknown duration',()=>{
 assert.equal(needsDiskAudio(2*MiB,180),false);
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
  await assert.rejects(storeDiskAudio({...base,size:MAX_SOURCE_BYTES+1}),/256/);
 }finally{if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator}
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
