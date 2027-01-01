import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext,runInNewContext} from 'node:vm';
import {needsDiskAudio,mp3Header,mp3Frames,mp3DecodeWindows,inspectLargeMP3,prepareLargeMP3,storeDiskAudio,removeDiskAudio,MAX_SOURCE_BYTES,MiB} from '../js/large-audio.js';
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
const ascii=value=>new TextEncoder().encode(value);
function id3Tag(length=23,footer=false){
 const body=new Uint8Array(length).fill(65),header=Uint8Array.of(73,68,51,4,0,footer?16:0,(length>>21)&127,(length>>14)&127,(length>>7)&127,length&127);
 const end=header.slice();end.set(ascii('3DI'));
 return new Blob([header,body,...(footer?[end]:[])]);
}
function apeTag({header=true}={}){
 const key=ascii('Comment\0'),value=ascii('fixture'),item=new Uint8Array(8+key.length+value.length);
 new DataView(item.buffer).setUint32(0,value.length,true);item.set(key,8);item.set(value,8+key.length);
 const footer=new Uint8Array(32);footer.set(ascii('APETAGEX'));
 const view=new DataView(footer.buffer);view.setUint32(8,2000,true);view.setUint32(12,item.length+32,true);view.setUint32(16,1,true);view.setUint32(20,header?0x80000000:0,true);
 const start=footer.slice();new DataView(start.buffer).setUint32(20,0xa0000000,true);
 return new Blob([...(header?[start]:[]),item,footer]);
}
const tagV1=()=>{const tag=new Uint8Array(128);tag.set(ascii('TAG'));return tag};
const lyricsV2=()=>{const body=ascii('LYRICSBEGIN');return new Blob([body,ascii(String(body.length).padStart(6,'0')+'LYRICS200')])};
const lyricsV1=()=>ascii('LYRICSBEGINTestLYRICSEND');
const fixtureFrames=(header,count)=>{
 const h=mp3Header(header),bytes=new Uint8Array(count*h.length);for(let i=0;i<count;i++)bytes.set(header,i*h.length);
 return bytes;
};
test('large MP3 accepts repeated ID3v2, optional footer, APEv2, Lyrics3 and ID3v1 trailers without losing a frame',async()=>{
 const audio=fixtureFrames(header320,19000),length=mp3Header(header320).length;
 const enhanced=new Uint8Array(227);enhanced.set(ascii('TAG+'));
 for(const trailer of [[apeTag(),tagV1()],[tagV1(),apeTag({header:false})],[lyricsV2(),apeTag(),enhanced,tagV1()],[lyricsV1(),tagV1()],[id3Tag(23,true),tagV1()]]){
  const prefix=new Blob([id3Tag(),id3Tag(74,true),new Uint8Array(5)]);
  const file=new Blob([prefix,audio,new Uint8Array(9),...trailer]);
  const info=await inspectLargeMP3(file);assert.equal(info.bytes,audio.length);assert.equal(info.requiresCompression,true);
  assert.ok(Math.abs(info.duration-19000*1152/44100)<.001);assert.equal(info.rate,44100);
  let last=prefix.size,frames=0;for await(const frame of mp3Frames(file)){assert.equal(frame.offset,last);last+=length;frames++}
  assert.equal(last,prefix.size+audio.length);assert.equal(frames,19000);
 }
});
test('zero padding and embedded ID3 are excluded from bounded Safari decoding windows',async()=>{
 const before=fixtureFrames(header128,12),after=fixtureFrames(header128,24);
 const tag=id3Tag(600000,true),leading=new Uint8Array(17),gap=new Uint8Array(33);
 const source=new Blob([leading,before,tag,gap,after,new Uint8Array(3)]),info=await inspectLargeMP3(source);
 assert.equal(info.bytes,before.length+after.length);assert.equal(info.requiresCompression,true);
 const ranges=[];for await(const range of mp3DecodeWindows(source,{rate:info.rate,channels:info.channels,windowFrames:16,overlapFrames:4}))ranges.push(range);
 assert.ok(ranges.some(r=>r.parts.length>1));assert.equal(ranges.reduce((n,r)=>n+r.core,0),36*1152);
 const first=ranges[0],joined=new Uint8Array(await new Blob(first.parts.map(p=>source.slice(p.start,p.end))).arrayBuffer());
 assert.deepEqual(joined,fixtureFrames(header128,20));
});
test('invalid or truncated frames, malformed tags and mislabeled formats still fail at the exact offset',async()=>{
 const audio=fixtureFrames(header128,12),length=mp3Header(header128).length,broken=audio.slice();
 broken[length*4]=0x42;
 await assert.rejects(inspectLargeMP3(new Blob([broken])),e=>e.code==='MP3_INVALID_FRAME'&&e.offset===length*4);
 await assert.rejects(inspectLargeMP3(new Blob([audio.slice(0,-9)])),e=>e.offset===length*11&&/incompleta/.test(e.message));
 await assert.rejects(inspectLargeMP3(new Blob([audio,id3Tag(23,true).slice(0,-1)])),e=>e.offset===audio.length);
 await assert.rejects(inspectLargeMP3(new Blob([audio,'bad suffix'])),e=>e.offset===audio.length);
 await assert.rejects(inspectLargeMP3(new Blob([ascii('fLaC'),new Uint8Array(100)])),/FLAC, no MP3/);
 const malformed=new Uint8Array(await apeTag().arrayBuffer());malformed[malformed.length-20]=255;
 await assert.rejects(inspectLargeMP3(new Blob([audio,malformed])),e=>e.offset===audio.length);
});
test('OPFS checkpoints, resumes with offset and reuses completed data',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator'),files=new Map();
 const dir={async getFileHandle(name){if(!files.has(name))files.set(name,new Uint8Array());return {async getFile(){return new File([files.get(name)],name)},async createWritable({keepExistingData}={}){let data=keepExistingData?files.get(name).slice():new Uint8Array(),pos=0;return {async truncate(n){data=data.slice(0,n)},async seek(n){pos=n},async write(bytes){const next=new Uint8Array(Math.max(data.length,pos+bytes.length));next.set(data);next.set(bytes,pos);data=next;pos+=bytes.length},async close(){files.set(name,data)},async abort(){}}}}},async removeEntry(name){files.delete(name)}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}}});
 try{
  const base={key:'test',name:'a.bin',type:'application/octet-stream',size:10*MiB,resume:true};
  await assert.rejects(storeDiskAudio({...base,iterate:async function*(){for(let i=0;i<8;i++)yield new Uint8Array(MiB).fill(7);throw Error('offline')}}),/offline/);
  assert.equal(files.get('test').length,8*MiB);
  const completed=await storeDiskAudio({...base,iterate:async function*(offset){assert.equal(offset,8*MiB);yield new Uint8Array(2*MiB).fill(9)}});
  assert.equal(completed.size,10*MiB);assert.equal(new Uint8Array(await completed.slice(-1).arrayBuffer())[0],9);
  await storeDiskAudio({...base,iterate(){throw Error('must not redownload')}});
  await removeDiskAudio(completed);assert.equal(files.size,0);
  // No extra next() or EOF roundtrip after receiving the advertised bytes.
  let advanced=false,closed=false;
  const exact=await storeDiskAudio({key:'exact',name:'a.bin',type:'application/octet-stream',size:4096,resume:true,iterate:async function*(){try{yield new Uint8Array(4096).fill(3);advanced=true;throw Error('unexpected extra read')}finally{closed=true}}});
  assert.equal(exact.size,4096);assert.equal(advanced,false);assert.equal(closed,true);
  await removeDiskAudio(exact);
  const partial={key:'partial',name:'a.bin',type:'application/octet-stream',size:3*4096,resume:true};
  await assert.rejects(storeDiskAudio({...partial,iterate:async function*(){yield new Uint8Array(4096).fill(2);throw Error('offline')}}),/offline/);
  assert.equal(files.get('partial').length,4096);
  const resumed=await storeDiskAudio({...partial,iterate:async function*(offset){assert.equal(offset,4096);yield new Uint8Array(8192).fill(4)}});
  assert.equal(resumed.size,12288);assert.equal(new Uint8Array(await resumed.slice(0,1).arrayBuffer())[0],2);
  await removeDiskAudio(resumed);
  await assert.rejects(storeDiskAudio({...base,size:MAX_SOURCE_BYTES+1}),/256/);
 }finally{if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator}
});
test('disk source verifies actual bytes, resets invalid same-size cache and rejects an invalid received header without repeating',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator'),files=new Map();
 let corruptWrite=false,reads=0;
 const dir={async getFileHandle(key){if(!files.has(key))files.set(key,new Uint8Array());return {
  async getFile(){return new File([files.get(key)],key)},
  async createWritable({keepExistingData}={}){let data=keepExistingData?files.get(key).slice():new Uint8Array(),position=0;return {
   async truncate(n){data=data.slice(0,n)},async seek(n){position=n},
   async write(bytes){const next=new Uint8Array(Math.max(data.length,position+bytes.length));next.set(data);next.set(bytes,position);if(corruptWrite&&position===0)next[0]^=1;data=next;position+=bytes.length},
   async close(){files.set(key,data)},async abort(){}
  }}
 }},async removeEntry(key){files.delete(key)}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}}});
 const expected=fixtureFrames(header128,32),base={key:'valid',name:'fixture.mp3',type:'audio/mpeg',size:expected.length,resume:true};
 const fromSource=async function*(offset){assert.equal(offset,0);reads++;const buffer=new Uint8Array(expected.length+128).fill(77);buffer.set(expected,64);yield buffer.subarray(64,64+expected.length)};
 try{
  files.set('valid',new Uint8Array(expected.length).fill(55)); // exact length, wrong data
  let stored=await storeDiskAudio({...base,iterate:fromSource});assert.deepEqual(new Uint8Array(await stored.arrayBuffer()),expected);assert.equal(reads,1);
  await storeDiskAudio({...base,iterate(){throw Error('valid cache must be reused')}});assert.equal(reads,1);
  // Also reject a cache whose first frame is intact but a later header is damaged.
  files.get('valid')[mp3Header(header128).length*16]=1;
  stored=await storeDiskAudio({...base,iterate:fromSource});assert.deepEqual(new Uint8Array(await stored.arrayBuffer()),expected);assert.equal(reads,2);
  // Corruption with exactly the advertised size must fail at the disk integrity check.
  corruptWrite=true;
  await assert.rejects(storeDiskAudio({...base,key:'corrupt',iterate:fromSource}),e=>e.code==='AUDIO_STORAGE_UNAVAILABLE'&&/posición 0/.test(e.message));
  assert.equal(files.has('corrupt'),false);corruptWrite=false;
  let calls=0,cleanup=0;
  const invalid=storeDiskAudio({...base,key:'invalid',iterate:()=>({[Symbol.asyncIterator](){return this},async next(){calls++;return {value:new Uint8Array(4096).fill(65),done:false}},return(){cleanup++;return new Promise(()=>{})}})});
  await assert.rejects(Promise.race([invalid,new Promise((_,reject)=>setTimeout(()=>reject(Error('invalid source blocked by iterator cleanup')),200))]),e=>e.code==='AUDIO_INVALID_SOURCE'&&/firma 41 41 41 41/.test(e.message));
  assert.equal(calls,1);assert.equal(cleanup,1);assert.equal(files.get('invalid').length,0);
 }finally{if(previous)Object.defineProperty(globalThis,'navigator',previous);else delete globalThis.navigator}
});
test('MP3 can start with a complete APEv2 tag, without accepting arbitrary leading data',async()=>{
 const frames=fixtureFrames(header128,30),original=new Blob([apeTag(),frames]),info=await inspectLargeMP3(original);
 assert.equal(info.bytes,frames.length);assert.equal(info.requiresCompression,true);
 await assert.rejects(inspectLargeMP3(new Blob(['invalid prefix',frames])),e=>e.offset===0&&/firma 69 6e 76 61/.test(e.message));
});
test('a complete download does not wait for a transport stuck in iterator.return()',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');let data=new Uint8Array(),calls=0,cleanup=0,phase=false,progress=0;
 const dir={async getFileHandle(){return {async getFile(){return new File([data],'a.mp3')},async createWritable(){return {async truncate(){},async seek(){},async write(bytes){data=bytes.slice()},async close(){assert.equal(phase,true)},async abort(){}}}}}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}}});
 const base={key:'exact',name:'a.bin',type:'application/octet-stream',size:4096,resume:true,iterate:()=>({[Symbol.asyncIterator](){return this},async next(){calls++;assert.equal(calls,1);return {value:new Uint8Array(4096),done:false}},return(){cleanup++;return new Promise(()=>{})}}),onSourceComplete(){phase=true},onProgress(n){progress=n}};
 try{
  const file=await Promise.race([storeDiskAudio(base),new Promise((_,reject)=>setTimeout(()=>reject(Error('transport cleanup blocked the disk handoff')),200))]);
  assert.equal(file.size,4096);assert.equal(progress,4096);assert.equal(cleanup,1);
  await storeDiskAudio({...base,iterate(){throw Error('must reuse complete source')}});
  assert.equal(calls,1);
 }finally{if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator}
});
test('MP3 decoder fallback windows span an eight-minute input without full-file buffering',async()=>{
 const {file}=virtualMP3(header320,480),info=await inspectLargeMP3(file);
 let samples=0,count=0,lastEnd=0;
 for await(const range of mp3DecodeWindows(file,{rate:info.rate,channels:info.channels})){
  assert.ok(range.end-range.start<512*1024);assert.ok(range.before<=16*1152);
  assert.ok(range.total>=range.before+range.core);assert.ok(range.start<=lastEnd||count===0);
  samples+=range.core;count++;lastEnd=range.end;
 }
 assert.ok(count>50);assert.equal(lastEnd,file.size);assert.ok(Math.abs(samples/info.rate-info.duration)<.00001);
});
test('unsupported WebCodecs falls back to bounded Web Audio windows and the real continuous LAME encoder',async()=>{
 const oldNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator'),oldWorker=globalThis.Worker,oldOffline=globalThis.OfflineAudioContext;
 const files=new Map(),script=readFileSync(new URL('../js/large-mp3-worker.js',import.meta.url),'utf8'),lame=readFileSync(new URL('../vendor/lame.min.js',import.meta.url),'utf8');
 const dir={async getFileHandle(key){if(!files.has(key))files.set(key,new Uint8Array());return{
  async getFile(){return new File([files.get(key)],key)},async createSyncAccessHandle(){return {
   truncate(n){files.set(key,files.get(key).slice(0,n))},
   write(bytes,{at}){const next=new Uint8Array(Math.max(at+bytes.length,files.get(key).length));next.set(files.get(key));next.set(bytes,at);files.set(key,next);return bytes.length},
   flush(){},close(){}
  }}
 }},async removeEntry(key){files.delete(key)}};
 const navigator={storage:{async getDirectory(){return {async getDirectoryHandle(){return dir}}}}};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:navigator});
 let windows=0,encoders=0;
 globalThis.Worker=class{
  constructor(){encoders++;const self={postMessage:data=>queueMicrotask(()=>this.onmessage?.({data}))};
   const context=createContext({self,navigator,console,importScripts(){runInContext(lame,context)}});
   runInContext(script,context);this.self=self;
  }
  postMessage(data){queueMicrotask(()=>this.self.onmessage({data}))}
  terminate(){}
 };
 // Mock only the platform decoding step. The encoded silence goes through
 // the real worker and LAME; verify its MP3 frame duration and quality.
 globalThis.OfflineAudioContext=class{
  constructor(channels,_,rate){this.channels=channels;this.rate=rate;}
  async decodeAudioData(buffer){windows++;assert.ok(buffer.byteLength<512*1024);
   const h=mp3Header(header320),frames=buffer.byteLength/h.length;assert.equal(frames,Math.floor(frames));
   const length=frames*h.samples;return {sampleRate:this.rate,numberOfChannels:this.channels,length,getChannelData:()=>new Float32Array(length)};
  }
 };
 try{
  const {file:clean}=virtualMP3(header320,15),split=mp3Header(header320).length*300;
  const file=new Blob([clean.slice(0,split),id3Tag(53,true),clean.slice(split),apeTag(),tagV1()]),input=await inspectLargeMP3(file),result=await prepareLargeMP3(file);
  assert.equal(encoders,2);assert.ok(windows>=3);assert.ok(result.temporary);
  const encoded=await inspectLargeMP3(result.blob);
  assert.ok(Math.abs(encoded.duration-input.duration)<.1);assert.equal(encoded.requiresCompression,false);
  await removeDiskAudio(result.blob);assert.equal(files.size,0);
 }finally{
  globalThis.Worker=oldWorker;globalThis.OfflineAudioContext=oldOffline;
  if(oldNavigator)Object.defineProperty(globalThis,'navigator',oldNavigator);else delete globalThis.navigator;
 }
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
  const base={key:'sync',name:'a.bin',type:'application/octet-stream',size:8192,resume:true};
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
