import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../cloud/worker.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('const dataKey='),source.indexOf('async function personalData('));
function bucket(){let seq=0;const store=new Map();return {store,async head(key){const o=store.get(key);return o?{etag:o.etag}:null},async get(key){const o=store.get(key);return o?{etag:o.etag,size:JSON.stringify(o.value).length,json:async()=>structuredClone(o.value)}:null},async put(key,payload,opts={}){const old=store.get(key),condition=opts.onlyIf||{};if(condition.etagDoesNotMatch==='*'&&old||condition.etagMatches&&old?.etag!==condition.etagMatches)return null;const etag='e'+(++seq);store.set(key,{value:JSON.parse(payload),etag});return {etag}},async list({prefix}){return {objects:[...store].filter(([k])=>k.startsWith(prefix)).map(([key,o])=>({key,etag:o.etag})),truncated:false}},async delete(key){store.delete(key)}}}
const context=()=>{const ctx=vm.createContext({Intl,Date,TextEncoder,enc:new TextEncoder(),console,adminKey:()=>'',JSON,Map,Set});vm.runInContext(block+';globalThis.api={statsSync,cleanupWrapped,statsCutoff}',ctx);return ctx.api};
const row=(id,day,seconds)=>({id,day,device:'device',seconds,local:0,plays:1,title:id,artist:'A'});
test('R2 v1 migrates idempotently into month objects; incremental snapshots remain month-scoped',async()=>{
 const b=bucket(),api=context(),uid='user',year=Number(api.statsCutoff().slice(0,4))+1,old=(year-1)+'-12-01',next=year+'-01-01';
 await b.put('stats/v1/user.json',JSON.stringify([row('a',old,60),row('b',next,90)]));
 const req={},env={PERSONAL:b},json=x=>x,reply=(message,status)=>({message,status});let version=null;let result=await api.statsSync(req,env,uid,{protocol:2,version,rows:[]},json,reply);
 assert.ok(result.month);assert.equal(result.snapshot.length,1);version=result.version;
 result=await api.statsSync(req,env,uid,{protocol:2,version,rows:[]},json,reply);assert.ok(result.month);assert.equal(result.snapshot.length,1);version=result.version;
 result=await api.statsSync(req,env,uid,{protocol:2,version,rows:[row('b',next,180)]},json,reply);assert.equal(result.snapshot,undefined);
 const stored=await b.get('stats/v2/user/'+next.slice(0,7)+'.json');assert.equal((await stored.json())[0].seconds,180);
 // Old device protocol remains compatible and returns complete retained data.
 const legacy=await api.statsSync(req,env,uid,{version:null,rows:[]},json,reply);assert.equal(legacy.snapshot.length,2);
 await api.cleanupWrapped(env,new Date(year+'-01-02T12:00:00Z'));assert.ok(await b.head('stats/v2/user/'+old.slice(0,7)+'.json'));
 await api.cleanupWrapped(env,new Date((year+1)+'-01-02T12:00:00Z'));assert.equal(await b.head('stats/v2/user/'+old.slice(0,7)+'.json'),null);
});
