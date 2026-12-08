import test from 'node:test';
import assert from 'node:assert/strict';
import {runImportPipeline,UPLOAD_CONCURRENCY} from '../js/import-pipeline.js';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
const spin=async predicate=>{for(let i=0;i<100&&!predicate();i++)await Promise.resolve();assert.ok(predicate(),'expected progress')};
test('serial preparation overlaps bounded uploads; finalization waits for every transfer',async()=>{
 const gate=deferred(),done=[],errors=[];let preparing=0,maxPreparing=0,uploads=0,maxUploads=0,prepared=0,finished=false;
 const task=runImportPipeline([1,2,3,4,5,6],{
  prepare:async i=>{preparing++;maxPreparing=Math.max(maxPreparing,preparing);await Promise.resolve();preparing--;prepared++;return i},
  upload:async i=>{uploads++;maxUploads=Math.max(maxUploads,uploads);await gate.promise;uploads--;done.push(i)},
  failed:(i,e)=>errors.push([i,e])
 }).then(()=>{finished=true});
 await spin(()=>uploads===UPLOAD_CONCURRENCY&&prepared===UPLOAD_CONCURRENCY+1);
 assert.equal(finished,false);assert.equal(maxPreparing,1);assert.equal(maxUploads,3);
 gate.resolve();await task;assert.equal(done.length,6);assert.equal(maxUploads,3);assert.deepEqual(errors,[]);
});
test('individual failures do not interrupt remaining songs',async()=>{
 const done=[],errors=[];
 await runImportPipeline([1,2,3,4],{prepare:async i=>{if(i===1)throw Error('encode');return i},upload:async i=>{if(i===3)throw Error('network');done.push(i)},failed:i=>errors.push(i)});
 assert.deepEqual(done,[2,4]);assert.deepEqual(errors,[1,3]);
});
test('loss of connection stops new preparation and waits for active transfers',async()=>{
 const gate=deferred();let connected=true;const started=[],done=[],errors=[];
 const task=runImportPipeline([1,2,3],{canContinue:()=>connected,prepare:async i=>{if(i===2)connected=false;return i},upload:async i=>{started.push(i);await gate.promise;done.push(i)},failed:i=>errors.push(i)});
 await spin(()=>errors.length===1);assert.deepEqual(started,[1]);gate.resolve();await task;
 assert.deepEqual(done,[1]);assert.deepEqual(errors,[2]);
});
