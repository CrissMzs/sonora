import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import worker from '../cloud/worker.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const owner='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222';
const cover='data:image/jpeg;base64,/9j/AA==',source={name:'Mi lista',description:'',tracks:['a','missing','a'],cover,spotifyCover:{id:'1234567890123456789012',url:'not-stored'},owner:'private'};
test('authenticated private R2 sharing, immutable and deduplicated',async()=>{
 const original=globalThis.fetch,objects=new Map();
 globalThis.fetch=async(url,opts)=>{const bearer=opts.headers.Authorization;return bearer==='Bearer owner'?Response.json({id:owner}):bearer==='Bearer contributor'?Response.json({id:other,app_metadata:{sonora_access:'active'}}):bearer==='Bearer suspended'?Response.json({id:other,app_metadata:{sonora_access:'suspended'}}):new Response('',{status:401})};
 const env={APP_ORIGIN:'https://sonora.example',SUPABASE_URL:'https://auth.example',SUPABASE_KEY:'test',OWNER_USER_ID:owner,SIGNING_SECRET:'test-secret',MUSIC:{
  async put(key,value,opts){assert.equal(opts.onlyIf.etagDoesNotMatch,'*');if(objects.has(key))return null;objects.set(key,value);return {}},
  async get(key){if(!objects.has(key))return null;const value=objects.get(key);return {size:Buffer.byteLength(value),text:async()=>value}}
 }};
 const request=(method,user,code='',body)=>worker.fetch(new Request('https://worker.example/playlist-share'+(code?'?code='+encodeURIComponent(code):''),{method,headers:{...(user?{Authorization:'Bearer '+user}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 try{
  assert.equal((await request('POST','',null,source)).status,401);
  assert.equal((await request('POST','suspended',null,source)).status,403);
  const published=await request('POST','owner',null,source);assert.equal(published.status,201);const {code}=await published.json();assert.match(code,/^SNR-(?:[0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/);
  const repeat=await request('POST','owner',null,source);assert.equal(repeat.status,200);assert.equal((await repeat.json()).code,code);assert.equal(objects.size,1);
  const found=await request('GET','contributor',code.toLowerCase());assert.equal(found.status,200);assert.deepEqual(await found.json(),{name:source.name,description:'',tracks:source.tracks,cover,spotifyCover:{id:source.spotifyCover.id}});
  assert.equal((await request('GET','suspended',code)).status,403);
  assert.equal((await request('GET','owner','SNR-0000-0000-0000-0000')).status,404);
  assert.equal((await request('GET','owner','../secret')).status,400);
  const changed=await request('POST','owner',null,{...source,name:'Otra lista'});assert.equal(changed.status,201);assert.notEqual((await changed.json()).code,code);assert.equal(objects.size,2);
  const large=await request('POST','contributor',null,{...source,tracks:Array.from({length:4000},(_,i)=>'song-'+i)});assert.equal(large.status,201);
  const oversized=await request('POST','owner',null,{...source,ignored:'x'.repeat(2*1024*1024)});assert.equal(oversized.status,413);
  assert.equal((await request('POST','owner',null,{...source,spotifyCover:{id:'bad'}})).status,400);
 }finally{globalThis.fetch=original}
});
