import test from 'node:test';
import assert from 'node:assert/strict';
import {runImportPipeline,UPLOAD_CONCURRENCY,ENCODE_CONCURRENCY,PIPELINE_CAPACITY} from '../js/import-pipeline.js';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
const spin=async predicate=>{for(let i=0;i<200&&!predicate();i++)await Promise.resolve();assert.ok(predicate(),'expected progress')};
test('decode ahead and start next encoder exactly at 50%, before first upload',async()=>{
 const gates=[deferred(),deferred(),deferred()],report=[],decodes=[],encodes=[],uploads=[],errors=[];
 const task=runImportPipeline([0,1,2],{
  decode:async i=>{decodes.push(i);return i},
  encode:async(i,pcm,p)=>{encodes.push(i);report[i]=p;await gates[i].promise;return pcm},
  upload:async i=>uploads.push(i),failed:(i,e)=>errors.push(e)
 });
 await spin(()=>decodes.length===2);assert.deepEqual(encodes,[0]);report[0](49);await Promise.resolve();assert.deepEqual(encodes,[0]);
 report[0](50);await spin(()=>encodes.length===2&&decodes.length===3);
 assert.deepEqual(uploads,[]);report[1](50);await Promise.resolve();assert.equal(encodes.length,ENCODE_CONCURRENCY);
 gates[0].resolve();await spin(()=>encodes.length===3);gates[1].resolve();gates[2].resolve();await task;
 assert.equal(uploads.length,3);assert.deepEqual(errors,[]);
});
test('bounded uploads, bounded backlog, no upload waits before reaching capacity',async()=>{
 const gate=deferred(),done=[],errors=[];let uploading=0,peak=0,decoding=0,peakDecode=0,encoded=0;
 const task=runImportPipeline(Array.from({length:10},(_,i)=>i),{
  decode:async i=>{decoding++;peakDecode=Math.max(peakDecode,decoding);await Promise.resolve();decoding--;return i},
  encode:async(i,p,report)=>{report(50);encoded++;return p},
  upload:async i=>{uploading++;peak=Math.max(peak,uploading);await gate.promise;uploading--;done.push(i)},
  failed:(i,e)=>errors.push(e)
 });
 await spin(()=>encoded===PIPELINE_CAPACITY&&uploading===UPLOAD_CONCURRENCY);assert.equal(done.length,0);assert.equal(peakDecode,1);
 gate.resolve();await task;assert.equal(done.length,10);assert.equal(peak,3);assert.deepEqual(errors,[]);
});
test('decode, encode and upload failures release slots and allow later songs',async()=>{
 const done=[],errors=[];
 await runImportPipeline([1,2,3,4,5],{
  decode:async i=>{if(i===1)throw Error('decode');return i},
  encode:async(i,p)=>{if(i===2)throw Error('encode');return p},
  upload:async i=>{if(i===3)throw Error('network');done.push(i)},failed:i=>errors.push(i)
 });
 assert.deepEqual(done.sort(),[4,5]);assert.deepEqual(errors.sort(),[1,2,3]);
});
test('disconnect does not launch new encoder or abandon active uploads',async()=>{
 let online=true;const gate=deferred(),started=[],errors=[],done=[];
 const task=runImportPipeline([1,2,3],{
  canContinue:()=>online,decode:async i=>{if(i===2){await spin(()=>started.length===1);online=false}return i},
  encode:async(i,p)=>p,upload:async i=>{started.push(i);await gate.promise;done.push(i)},failed:i=>errors.push(i)
 });
 await spin(()=>errors.length===1);assert.deepEqual(started,[1]);gate.resolve();await task;assert.deepEqual(done,[1]);assert.deepEqual(errors,[2]);
});

test('managed mobile pipeline can compress three tracks concurrently',async()=>{const gate=deferred();let active=0,peak=0;const task=runImportPipeline([1,2,3,4],{lowMemory:true,encodeConcurrency:3,decode:async i=>i,encode:async(i,p)=>{active++;peak=Math.max(peak,active);await gate.promise;active--;return p},upload:async()=>{},failed:(i,e)=>{throw e}});await spin(()=>peak===3);gate.resolve();await task;assert.equal(peak,3)});

test('store can compress and upload five tracks concurrently, including on mobile',async()=>{
 const encodeGate=deferred(),uploadGate=deferred();let enc=0,up=0,peakEnc=0,peakUp=0;const done=[],errors=[];
 const task=runImportPipeline(Array.from({length:12},(_,i)=>i),{lowMemory:true,encodeConcurrency:5,decode:async i=>i,encode:async(i,p)=>{enc++;peakEnc=Math.max(peakEnc,enc);await encodeGate.promise;enc--;return p},upload:async i=>{up++;peakUp=Math.max(peakUp,up);await uploadGate.promise;up--;done.push(i)},failed:(i,e)=>errors.push(e)});
 await spin(()=>enc===5);encodeGate.resolve();await spin(()=>up===5);uploadGate.resolve();await task;assert.equal(peakEnc,5);assert.equal(peakUp,5);assert.equal(done.length,12);assert.deepEqual(errors,[]);
});

import {runStoreStreamingPipeline,STORE_READY_CAPACITY} from '../js/import-pipeline.js';
test('Tienda continues encoding while all three normal-mode uploads are blocked',async()=>{
 const gate=deferred(),encoded=[],uploaded=[];let active=0,peak=0;
 const task=runStoreStreamingPipeline(Array.from({length:30},(_,i)=>i),{
  profile:storeDeviceProfile({},false),download:async i=>i+1,prepare:async i=>{encoded.push(i);return {blob:{size:1}}},upload:async i=>{active++;peak=Math.max(peak,active);await gate.promise;active--;uploaded.push(i)},
  sizeOf:()=>1,estimateOutput:()=>1,failed:(_,e)=>{throw e}
 });
 await spin(()=>encoded.length===STORE_READY_CAPACITY&&active===3);
 assert.equal(uploaded.length,0);gate.resolve();await task;assert.equal(uploaded.length,30);assert.equal(peak,3);
});
test('Tienda begins preparing an audio before slower downloads finish',async()=>{
 const gate=deferred(),prepared=[];
 const task=runStoreStreamingPipeline([0,1,2,3,4],{download:async i=>{if(i)await gate.promise;return i+1},prepare:async i=>{prepared.push(i);return {blob:{size:1}}},upload:async()=>{},sizeOf:()=>1,estimateOutput:()=>1});
 await spin(()=>prepared.length===1);assert.deepEqual(prepared,[0]);gate.resolve();await task;assert.equal(prepared.length,5);
});

test('compressed retries are dispatched before fresh downloads',async()=>{const events=[];await runStoreStreamingPipeline([1,2,3],{preparedFor:i=>i===2?{blob:{size:1}}:null,download:async i=>{events.push('download '+i);return i},prepare:async i=>({blob:{size:1}}),upload:async i=>{events.push('upload '+i)},sizeOf:()=>1,estimateOutput:()=>1});assert.equal(events[0],'upload 2');assert.ok(!events.includes('download 2'))});

test('cached backlog is assigned upload slots before any fresh download',async()=>{const events=[];await runStoreStreamingPipeline(Array.from({length:8},(_,i)=>i),{preparedFor:i=>i<7?{blob:{size:1}}:null,download:async i=>{events.push('download '+i);return i+1},prepare:async()=>({blob:{size:1}}),upload:async i=>{events.push('upload '+i)},sizeOf:()=>1,estimateOutput:()=>1});assert.ok(events.indexOf('download 7')>events.indexOf('upload 6'))});

test('store pulls late bot replies without waiting for Finished and isolates a failed file',async()=>{let open=true;const incoming=[],done=[],errors=[];const task=runStoreStreamingPipeline([1,2],{pull:()=>incoming.splice(0),keepOpen:()=>open,download:async i=>{if(i===1)throw Error('conflict');return i},prepare:async()=>({blob:{size:1}}),upload:async i=>{done.push(i)},failed:i=>errors.push(i),sizeOf:()=>1,estimateOutput:()=>1});await spin(()=>done.includes(2));incoming.push(3,4);await new Promise(r=>setTimeout(r,400));open=false;await task;assert.deepEqual(errors,[1]);assert.deepEqual(done.sort(),[2,3,4])});

import {storeDeviceProfile,estimateStorePcm} from '../js/import-pipeline.js';
test('mobile store retains the PCM memory cap and defaults to two upload slots',async()=>{
 const profile=storeDeviceProfile({userAgent:'iPhone'}),gate=deferred();let active=0,peak=0,uploads=0;
 const task=runStoreStreamingPipeline([1,2,3],{profile,download:async i=>i,prepare:async i=>{active++;peak=Math.max(peak,active);await gate.promise;active--;return {blob:{size:1}}},upload:async()=>{uploads++},sizeOf:()=>1,estimateOutput:()=>1,estimatePcm:()=>estimateStorePcm(240)});
 await spin(()=>active===1);for(let i=0;i<50;i++)await Promise.resolve();assert.equal(active,1);gate.resolve();await task;assert.equal(peak,1);assert.equal(uploads,3);assert.equal(profile.uploadLimit,2);
});
test('store scheduler keeps processing after errors and honors low memory limits',async()=>{const profile=storeDeviceProfile({userAgent:'iPhone'}),done=[],errors=[];await runStoreStreamingPipeline(Array.from({length:100},(_,i)=>i),{profile,download:async i=>{if(i%10===0)throw Error('bad');return i},prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i),failed:i=>errors.push(i),sizeOf:()=>1,estimateOutput:()=>1,estimatePcm:()=>estimateStorePcm(180)});assert.equal(done.length,90);assert.equal(errors.length,10)});

test('store queue reports pending work and memory backpressure without blocking uploads',async()=>{const profile=storeDeviceProfile({userAgent:'iPhone'}),states=[],done=[];await runStoreStreamingPipeline([1,2,3],{profile,sizeOf:()=>24*1024*1024,estimateOutput:()=>1,estimatePcm:()=>estimateStorePcm(240),download:async i=>({size:24*1024*1024}),prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i),onQueue:s=>states.push(s)});assert.equal(done.length,3);assert.ok(states.some(s=>s.queued>0));assert.equal(states.at(-1).queued,0)});
test('empty live queue can accept later bot responses',async()=>{let open=true;const incoming=[],done=[];const task=runStoreStreamingPipeline([],{pull:()=>incoming.splice(0),keepOpen:()=>open,download:async i=>i,prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i),sizeOf:()=>1,estimateOutput:()=>1});incoming.push(1,2);await new Promise(r=>setTimeout(r,600));open=false;await task;assert.deepEqual(done,[1,2])});

test('an eight-minute audio progresses through all stages while a live collection is still open',async()=>{
 const events=[],incoming=[],profile=storeDeviceProfile({userAgent:'iPhone'}),normal=deferred(),large=deferred();let open=true;
 const task=runStoreStreamingPipeline([{id:'large',durationHint:480},{id:'normal',durationHint:120}],{
  profile,download:async i=>{events.push('d'+i.id);return {size:1}},
  prepare:async i=>{events.push('p'+i.id);if(i.id==='normal')await normal.promise;if(i.id==='large')await large.promise;return {blob:{size:1}}},
  upload:async i=>events.push('u'+i.id),sizeOf:()=>1,estimateOutput:()=>1,pull:()=>incoming.splice(0),keepOpen:()=>open
 });
 try{
  await spin(()=>events.includes('pnormal'));assert.ok(!events.includes('dlarge'));
  normal.resolve();await spin(()=>events.includes('plarge'));
  // Even with a live collection, the large file operates alone; ordinary
  // replies coming in during it are processed once it confirms its upload.
  incoming.push({id:'late',durationHint:100},{id:'large2',durationHint:2000});
  large.resolve();await spin(()=>events.includes('ularge'));
  assert.ok(open);assert.ok(events.indexOf('unormal')<events.indexOf('dlarge'));
 }finally{normal.resolve();large.resolve();open=false;await task}
 assert.deepEqual(events,['dnormal','pnormal','unormal','dlarge','plarge','ularge','dlate','plate','ulate','dlarge2','plarge2','ularge2']);
});

test('Tienda low consumption defaults to two per stage, normal mode allows three',async()=>{
 for(const nav of [{},{userAgent:'iPhone'},{userAgent:'Android'}]){
  for(const [mode,limit] of [[undefined,2],[true,2],[false,3]]){
   const profile=storeDeviceProfile(nav,mode);
   assert.deepEqual([profile.downloadLimit,profile.encodeLimit,profile.uploadLimit],[limit,limit,limit]);
   const active=[0,0,0],peak=[0,0,0],done=[],errors=[];
   const stage=async(n,value)=>{active[n]++;peak[n]=Math.max(peak[n],active[n]);await Promise.resolve();await Promise.resolve();active[n]--;return value};
   await runStoreStreamingPipeline(Array.from({length:18},(_,i)=>i),{profile,sizeOf:()=>1,estimateOutput:()=>1,download:i=>stage(0,i+1),prepare:()=>stage(1,{blob:{size:1}}),upload:async i=>{await stage(2);done.push(i)},failed:(i,e)=>errors.push(e)});
   assert.equal(done.length,18);assert.deepEqual(errors,[]);assert.deepEqual(peak,[limit,limit,limit]);
  }
 }
});
test('changing Tienda power mode during a batch drains existing slots without cancelling',async()=>{
 let low=false;const profile=storeDeviceProfile({},()=>low),first=deferred(),second=deferred(),started=[],done=[];
 const task=runStoreStreamingPipeline([0,1,2,3,4,5],{profile,sizeOf:()=>1,estimateOutput:()=>1,download:async i=>{started.push(i);if(i===0)await first.promise;else if(i<3)await second.promise;return i+1},prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i)});
 await spin(()=>started.length===3);low=true;first.resolve();await spin(()=>done.includes(0));assert.deepEqual(started,[0,1,2]);second.resolve();await task;assert.equal(done.length,6);
});

import {storePressureLevel,createStoreAdaptiveLimiter} from '../js/import-pipeline.js';
test('adaptive store pressure distinguishes memory and event loop saturation from ordinary activity',()=>{
 assert.equal(storePressureLevel({lag:40,rawRatio:.5,pcmRatio:.3}).level,0);
 assert.equal(storePressureLevel({lag:220}).level,1);
 assert.equal(storePressureLevel({lag:600}).level,2);
 assert.equal(storePressureLevel({pcmRatio:.8}).level,1);
 assert.equal(storePressureLevel({pcmRatio:.97}).level,2);
 assert.equal(storePressureLevel({heapRatio:.92}).level,2);
 assert.equal(storePressureLevel({rawRatio:.9,outputRatio:.8}).level,1);
 assert.equal(storePressureLevel({memoryError:true}).level,2);
});
test('adaptive store limiter reduces to one and recovers one slot per stable period',()=>{
 const limiter=createStoreAdaptiveLimiter(),at=(now,level=0,base=3,enabled=true)=>limiter.update({now,base,enabled,pressure:{level,reason:'test'}});
 assert.equal(at(0).limit,3);
 assert.equal(at(100,1).limit,2);
 assert.equal(at(200,2).limit,1);
 assert.equal(at(300).limit,1);
 assert.equal(at(15299).limit,1);
 assert.equal(at(15300).limit,2);
 assert.equal(at(30300).limit,3);
 assert.equal(at(30400,1,2).limit,1);
 assert.equal(at(30500,2,2,false).limit,2);
 assert.equal(at(30600,0,2).limit,2);
});
test('adaptive store drains active slots after a memory error and continues the queue',async()=>{
 const gate=deferred(),seen=[],done=[],states=[],errors=[];
 const task=runStoreStreamingPipeline([0,1,2,3,4,5],{
  profile:storeDeviceProfile({},false),adaptiveMode:true,sizeOf:()=>1,estimateOutput:()=>1,
  download:async i=>{seen.push(i);if(i===0)throw Error('out of memory');if(i<3)await gate.promise;return i+1},
  prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i),failed:i=>errors.push(i),onQueue:s=>states.push(s)
 });
 await spin(()=>states.some(s=>s.adaptiveLimit===1));assert.deepEqual(seen,[0,1,2]);gate.resolve();await task;
 assert.deepEqual(errors,[0]);assert.equal(done.length,5);assert.ok(states.some(s=>s.adaptiveLimited&&s.adaptiveReason==='Error de memoria'));
});
test('adaptive low consumption never exceeds two even on a stable device',async()=>{
 const states=[];await runStoreStreamingPipeline([0,1,2,3,4,5],{adaptiveMode:true,profile:storeDeviceProfile(),sizeOf:()=>1,estimateOutput:()=>1,download:async i=>i+1,prepare:async()=>({blob:{size:1}}),upload:async()=>{},onQueue:s=>states.push(s)});
 assert.ok(states.every(s=>s.down<=2&&s.encoding<=2&&s.up<=2&&s.adaptiveLimit<=2));
});
test('critical mode drains into a single operation across all stages',async()=>{
 const states=[],done=[];
 await runStoreStreamingPipeline([1,2,3,4,5,6],{profile:storeDeviceProfile({},false),adaptiveMode:true,recoveryMode:true,sizeOf:()=>1,estimateOutput:()=>1,download:async i=>i,prepare:async()=>({blob:{size:1}}),upload:async i=>done.push(i),onQueue:s=>states.push(s)});
 assert.equal(done.length,6);assert.ok(states.some(s=>s.adaptiveCritical));assert.ok(states.every(s=>s.down+s.encoding+s.up<=1));
});
test('store reserves original and temporary Telegram bytes before launching download',async()=>{
 const gate=deferred(),started=[],states=[],done=[];
 const task=runStoreStreamingPipeline([1,2,3],{profile:storeDeviceProfile({userAgent:'iPhone'},false),sizeOf:()=>8*1024*1024,estimateOutput:()=>1,download:async i=>{started.push(i);await gate.promise;return {size:8*1024*1024}},prepare:async(i,file,releaseSource)=>{releaseSource();return {blob:{size:1}}},upload:async i=>done.push(i),onQueue:s=>states.push(s)});
 await spin(()=>started.length===1);assert.equal(states[0].rawBytes,16*1024*1024);gate.resolve();await task;assert.equal(done.length,3);assert.ok(states.every(s=>s.rawBytes>=0));
});

import {storeDiskRoute} from '../js/import-pipeline.js';
test('a 7:59 MP3 under the byte cutoff still takes the disk path on a memory-limited device',()=>{
 const profile=storeDeviceProfile({userAgent:'iPhone'});
 assert.equal(storeDiskRoute(11*1024*1024,479,'mp3',profile),true);
 assert.equal(storeDiskRoute(11*1024*1024,479,'mp3',storeDeviceProfile({})),false);
 assert.equal(storeDiskRoute(4*1024*1024,120,'mp3',profile),false);
});
