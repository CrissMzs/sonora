import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloud/worker.js';

const owner='11111111-1111-1111-1111-111111111111',mod='22222222-2222-2222-2222-222222222222',member='33333333-3333-3333-3333-333333333333';
const id=n=>'aaaaaaaa-aaaa-aaaa-aaaa-'+String(n).padStart(12,'0');
const publicKey=n=>'music/uploads/'+id(n)+'.mp3';
const pendingKey=(who,n)=>'music/pending/'+who+'/'+id(n)+'.mp3';
const genreKey='music/metadata/genres-v1.json';
const genre={genres:['Rap'],source:'deezer-album',deezerAlbumId:'11',deezerTrackId:'12'};
const audio=new Uint8Array([73,68,51,0,0,0,0,0,0,0,0,0,1,2,3,4]);

async function fixture(fn){
 const original=globalThis.fetch,objects=new Map(),waits=[],signals=[],writes=[];
 let moderatorRole='moderator',moderatorPermissions=[];
 const users=()=>({
  owner:{id:owner},
  mod:{id:mod,app_metadata:{sonora_access:'active',sonora_role:moderatorRole,sonora_permissions:moderatorPermissions}},
  member:{id:member,user_metadata:{sonora_role:'moderator'},app_metadata:{sonora_access:'active'}},
  suspended:{id:mod,app_metadata:{sonora_access:'suspended',sonora_role:'moderator'}},
  outsider:{id:mod,app_metadata:{sonora_role:'moderator'}}
 });
 globalThis.fetch=async(url,opts)=>{
  if(url.endsWith('/auth/v1/user')){const u=users()[opts.headers.Authorization?.slice(7)];return u?Response.json(u):new Response('',{status:401})}
  if(url.includes('/auth/v1/admin/users?'))return Response.json({users:Object.values(users()).slice(0,3)});
  if(url.endsWith('/realtime/v1/api/broadcast')){signals.push(...JSON.parse(opts.body).messages);return Response.json({})}
  throw Error('Unexpected upstream '+url);
 };
 const env={APP_ORIGIN:'https://sonora.example',SUPABASE_URL:'https://auth.example',SUPABASE_KEY:'test',SUPABASE_SECRET_KEY:'test-secret',OWNER_USER_ID:owner,SIGNING_SECRET:'test-signing',MUSIC:{
  async head(key){return objects.get(key)||null},
  async get(key){return objects.get(key)||null},
  async put(key,data,opts){
   const prev=objects.get(key);
   if(opts.onlyIf?.etagDoesNotMatch==='*'&&prev||opts.onlyIf?.etagMatches&&opts.onlyIf.etagMatches!==prev?.etag)return null;
   const text=typeof data==='string'?data:'';
   const o={key,etag:'etag-'+writes.length,size:typeof data==='string'?Buffer.byteLength(data):data.byteLength,customMetadata:opts.customMetadata,httpMetadata:opts.httpMetadata,text:async()=>text,json:async()=>JSON.parse(text)};
   objects.set(key,o);writes.push(key);return o;
  },
  async list({prefix}){return {objects:[...objects.values()].filter(o=>o.key.startsWith(prefix)),truncated:false}},
  async delete(key){for(const k of Array.isArray(key)?key:[key])objects.delete(k)}
 }};
 const request=(method,path,user,init={})=>worker.fetch(new Request('https://worker.example'+path,{method,headers:{...(user?{Authorization:'Bearer '+user}:{}),...init.headers},...(init.body?{body:init.body}:{})}),env,{waitUntil:p=>waits.push(p)});
 const upload=(user,n,params={})=>request('PUT','/upload?'+new URLSearchParams({id:id(n),ext:'mp3',quality:'128',duration:'60',title:'Test '+n,artist:'Artist',album:'Album',genreData:JSON.stringify(genre),...params}),user,{body:audio,headers:{'Content-Type':'audio/mpeg','Content-Length':String(audio.length)}});
 try{await fn({objects,signals,writes,upload,request,drain:()=>Promise.all(waits),demote:()=>{moderatorRole='collaborator'},promote:()=>{moderatorRole='moderator'},setPermissions:x=>{moderatorPermissions=x}});await Promise.all(waits)}finally{globalThis.fetch=original}
}
test('active moderators publish directly in R2 without the approval permission; contributors remain pending',()=>fixture(async f=>{
 const res=await f.upload('mod',1);assert.equal(res.status,201,await res.clone().text());const track=await res.json();
 assert.equal(track.visible,true);assert.equal(track.uploadedBy,mod);assert.equal(track.sources['128'],'r2:'+publicKey(1));
 assert.equal(JSON.parse(f.objects.get(publicKey(1)).customMetadata.sonora).visible,true);
 assert.equal(f.objects.has(pendingKey(mod,1)),false);
 const collaborator=await f.upload('member',2,{visible:'true',role:'moderator'});assert.equal(collaborator.status,201);assert.equal((await collaborator.json()).visible,false);assert.equal(f.objects.has(publicKey(2)),false);
 assert.equal(JSON.parse(f.objects.get(pendingKey(member,2)).customMetadata.sonora).visible,false);
 const genres=await f.objects.get(genreKey).json();assert.equal(genres.tracks[id(1)].pending,undefined);assert.equal(genres.tracks[id(2)].pending,true);
 const catalog=await f.request('GET','/catalog','member');assert.equal(catalog.status,200);const c=await catalog.json();assert(c.tracks.some(t=>t.id===id(1)));assert(!c.tracks.some(t=>t.id===id(2)));
 const approvals=await f.request('GET','/approvals','owner');assert.equal(approvals.status,200);assert.deepEqual((await approvals.json()).tracks.map(t=>t.id),[id(2)]);
 await f.drain();assert(f.signals.some(s=>s.event==='catalog-approved'&&s.payload.ids[0]===id(1)));
}));
test('direct publish does not grant admin privileges or permit collisions; same-user retry is idempotent',()=>fixture(async f=>{
 assert.equal((await f.upload('owner',3)).status,201);
 assert.equal((await f.upload('mod',3)).status,409);
 assert.equal((await f.upload('mod',4,{quality:'original'})).status,403);
 assert.equal((await f.upload('mod',4,{replace:publicKey(3)})).status,403);
 assert.equal((await f.upload('mod',4)).status,201);
 assert.equal((await f.upload('mod',4)).status,200);
 assert.equal(f.writes.filter(k=>k===publicKey(4)).length,1);
 assert.equal((await f.request('PUT','/approvals?uid='+member+'&id='+id(3)+'&decision=approve','mod')).status,403);
 assert.equal((await f.request('DELETE','/delete?id='+id(3),'mod')).status,403);
 assert.equal((await f.request('GET','/submission?id='+id(4),'mod')).status,200);
 assert.equal((await f.request('GET','/submission?id='+id(4),'member')).status,404);
}));
test('role changes are checked on each write, old pending submissions stay pending and suspended accounts cannot upload',()=>fixture(async f=>{
 f.demote();assert.equal((await (await f.upload('mod',5)).json()).visible,false);
 f.promote();assert.equal((await f.upload('mod',5)).status,409);assert.equal(f.objects.has(pendingKey(mod,5)),true);
 f.setPermissions(['approve']);assert.equal((await (await f.upload('mod',6)).json()).visible,true);
 f.demote();assert.equal((await (await f.upload('mod',7)).json()).visible,false);
 const recovered=await f.request('GET','/submission?id='+id(6),'mod');assert.equal(recovered.status,200);assert.equal((await recovered.json()).visible,true);
 assert.equal((await f.upload('suspended',8)).status,403);assert.equal((await f.upload('outsider',9)).status,403);assert.equal((await f.upload('',10)).status,401);
}));
