import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloud/worker.js';
import {readFile} from 'node:fs/promises';

test('Dos cuentas comparten la foto de Deezer y respetan el reemplazo manual',async t=>{
 const owner='11111111-1111-1111-1111-111111111111',viewer='22222222-2222-2222-2222-222222222222';
 const jpeg=new Uint8Array(32);jpeg.set([255,216,255]);
 let images=0,stored,lease,searches=0,writes=0,now=Date.now();
 t.mock.method(Date,'now',()=>now);
 const MUSIC={
  head:async()=>lease,
  get:async key=>stored?.key===key?{...stored,body:new Blob([stored.body]).stream()}:null,
  list:async()=>({objects:[stored]}),
  put:async(key,body,options)=>{
   if(key.startsWith('music/artist-checks/')){
    if(lease&&options.onlyIf.etagMatches!==lease.etag)return null;
    return lease={etag:body,uploaded:new Date(now),customMetadata:options.customMetadata};
   }
   if(stored&&options.onlyIf?.etagDoesNotMatch==='*')return null;
   if(options.onlyIf?.etagMatches&&options.onlyIf.etagMatches!==stored.etag)return null;
   writes++;
   return stored={key,body,uploaded:new Date(now),customMetadata:options.customMetadata,etag:String(writes),httpEtag:'"'+writes+'"'};
  }
 };
 const env={APP_ORIGIN:'https://example.org',SUPABASE_URL:'https://auth.example.org',SUPABASE_KEY:'test',OWNER_USER_ID:owner,SIGNING_SECRET:'test',MUSIC};
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:init.headers.Authorization.split(' ')[1],app_metadata:{sonora_access:'active'}});
  if(url.includes('/artist/12?')||url.endsWith('/artist/12')){searches++;return Response.json({id:12,name:'José',picture_big:'https://cdn.dzcdn.net/images/artist/'+(jpeg[4]?'b':'a').repeat(32)+'/photo.jpg'})}
  if(url.includes('search/artist')){searches++;return Response.json({data:[{id:12,name:'José',picture_big:'https://cdn.dzcdn.net/images/artist/'+(jpeg[4]?'b':'a').repeat(32)+'/photo.jpg'}]})}
  if(url.includes('cdn.dzcdn.net')){images++;return new Response(jpeg,{headers:{'Content-Type':'image/jpeg'}})}
  throw Error('Unexpected request');
 });
 const call=(method,query,id=viewer)=>worker.fetch(new Request('https://music.example.org/artist-photo?'+query,{method,headers:{Authorization:'Bearer '+id},body:method==='PUT'?jpeg:undefined}),env);
 assert.equal((await call('POST','name=José&replace=1')).status,400);
 assert.equal((await call('PUT','name=José&source=user-upload')).status,403);
 const responses=await Promise.all([call('POST','name=José'),call('POST','name=JOSE',owner)]);
 for(const r of responses){assert.equal(r.status,200);assert.equal(r.headers.get('ETag'),'"1"')}
 assert.equal(writes,1);
 assert.equal(searches,1);
 now+=86400000-1;
 await call('POST','name=José');
 assert.equal(searches,1);
 now++;
 assert.equal((await call('POST','name=José&version=1')).status,204);
 assert.equal(searches,2);
 assert.equal(images,1);
 assert.equal(writes,1);
 await call('POST','name=José',owner);
 assert.equal(searches,2);
 now+=86400000;
 jpeg[4]=9;
 await call('POST','name=José');
 assert.equal(searches,3);
 assert.equal(images,2);
 assert.equal(writes,2);
 const count=searches;
 assert.equal((await (await call('GET','index=1')).json()).photos[0].version,'2');
 assert.equal((await call('GET','name=jose&cachedOnly=1')).status,200);
 assert.equal((await call('PUT','name=José&source=user-upload&replace=1',owner)).status,200);
 now+=86400000;
 assert.equal((await call('POST','name=jose')).headers.get('X-Sonora-Photo-Source'),'user-upload');
 assert.equal(searches,count);
 assert.equal(writes,3);
});

test('El escaneo recorre todas las fotos y tolera una vista vacía',async()=>{
 const app=await readFile(new URL('../js/app.js',import.meta.url),'utf8');
 const scan=app.slice(app.indexOf('function scanSharedArtistPhotos'),app.indexOf('const artistPhotoObserver'));
 const seen=[];
 const run=new Function('$$','artistPhotos','document','setTimeout','innerHeight','innerWidth',`let artistPhotoScan=0,route='home';const photoIdle=()=>true;${scan};scanSharedArtistPhotos()`);
 for(const keys of [[],['uno','dos']]){
  run(()=>keys.map(artistPhoto=>({dataset:{artistPhoto},getBoundingClientRect:()=>({width:10,height:10,top:0,bottom:10,left:0,right:10})})),{observeShared:k=>seen.push([...k]),refreshShared(){}},{},fn=>fn(),500,300);
 }
 assert.deepEqual(seen,[[],['uno','dos']]);
});

test('Solo entrar a la ficha dispara la revisión, incluso tras reconectar o vencer las 24 horas',async t=>{
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 const src=await readFile(new URL('../js/artist-photos.js',import.meta.url),'utf8');
 const create=new Function('cloud','getEnrichment','putEnrichment','nameKey','artistNames','preferredName',
  src.slice(src.indexOf('export function createArtistPhotos')).replace('export function','function')+';return createArtistPhotos');
 let online=false,calls=0;
 const cloud={account:()=>({id:'user'}),sharedArtistPhotoIndex:async()=>{throw Error('offline')},
  artistPhoto:async(name,signal,cachedOnly,automatic)=>{
   if(automatic&&!cachedOnly)calls++;
   return {cached:true,version:'2',blob:new Blob(['new'])}
  }};
 const photos=create(cloud,async()=>({blob:new Blob(['local'])}),async()=>{},s=>s.toLowerCase(),t=>[t.artist],(_,n)=>n)({canRun:()=>online});
 photos.discover([{artist:'A'}],'user');
 photos.observeShared(['a']);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(await photos.info('A').blob.text(),'local');
 assert.equal(calls,0);
 online=true;
 photos.observeShared(['a']);
 await photos.refreshShared();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,0);
 photos.enterProfile('A');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);
 assert.equal(await photos.info('A').blob.text(),'new');
 photos.enterProfile('');
 photos.enterProfile('A');
 photos.observeShared(['a']);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);
 now+=86400001;
 photos.observeShared(['a']);
 await photos.refreshShared(true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);
 photos.enterProfile('');
 photos.enterProfile('A');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,2);
 photos.dispose();
});

test('Reintenta una descarga fallida y recupera un bloqueo antiguo; la foto publicada queda compartida',async t=>{
 let now=Date.now(),lease={etag:'legacy',uploaded:new Date(now-120000)},stored,searches=0,fail=true;
 t.mock.method(Date,'now',()=>now);
 const user='22222222-2222-2222-2222-222222222222',jpeg=new Uint8Array(32);jpeg.set([255,216,255]);
 const MUSIC={
  head:async()=>lease,
  get:async key=>stored?.key===key?{...stored,body:new Blob([stored.body]).stream()}:null,
  list:async()=>({objects:stored?[stored]:[]}),
  put:async(key,body,options)=>{
   if(key.startsWith('music/artist-checks/')){
    if(lease&&options.onlyIf?.etagMatches!==lease.etag)return null;
    return lease={etag:body,uploaded:new Date(now),customMetadata:options.customMetadata};
   }
   if(stored&&options.onlyIf?.etagDoesNotMatch==='*')return null;
   return stored={key,body,etag:'photo',httpEtag:'"photo"',uploaded:new Date(now),customMetadata:options.customMetadata};
  }
 };
 const env={APP_ORIGIN:'https://example.org',SUPABASE_URL:'https://auth.example.org',SUPABASE_KEY:'test',OWNER_USER_ID:'11111111-1111-1111-1111-111111111111',SIGNING_SECRET:'test',MUSIC};
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:init.headers.Authorization.split(' ')[1],app_metadata:{sonora_access:'active'}});
  if(url.includes('search/artist')){searches++;if(fail)return new Response('',{status:503});return Response.json({data:[
   {id:22,name:'Fuerza Regida',nb_fan:3,picture_big:'https://cdn.dzcdn.net/images/artist/'+('b'.repeat(32))+'/photo.jpg'},
   {id:12,name:'Fuerza Regida',nb_fan:100000,picture_medium:'https://cdn.dzcdn.net/images/artist/'+('a'.repeat(32))+'/photo.jpg'}
  ]})}
  if(url.includes('api.deezer.com/search'))return Response.json({data:[]});
  if(url.includes('cdn.dzcdn.net'))return new Response(jpeg,{headers:{'Content-Type':'image/jpeg'}});
  throw Error('Unexpected request '+url);
 });
 const call=(method,query,id=user)=>worker.fetch(new Request('https://music.example.org/artist-photo?'+query,{method,headers:{Authorization:'Bearer '+id}}),env);
 assert.equal((await call('POST','name=Fuerza Regida')).status,502);
 assert.equal(lease.customMetadata.state,'pending');
 assert.equal(stored,undefined);
 assert.equal((await call('POST','name=Fuerza Regida')).status,503);
 assert.equal(searches,1);
 now+=90001;fail=false;
 const result=await call('POST','name=Fuerza Regida');
 assert.equal(result.status,200);
 assert.equal(result.headers.get('X-Sonora-Photo-Cached'),'1');
 assert.equal(decodeURIComponent(result.headers.get('X-Sonora-Photo-Source')),'https://www.deezer.com/artist/12');
 assert.equal(lease.customMetadata.state,'complete');
 assert.equal((await(await call('GET','index=1')).json()).photos[0].name,'Fuerza Regida');
 assert.equal((await call('GET','name=fuerza regida&cachedOnly=1','33333333-3333-3333-3333-333333333333')).headers.get('ETag'),'"photo"');
 await call('POST','name=Fuerza Regida');
 assert.equal(searches,2);
});

test('Al entrar sin red conserva la solicitud y repara un resultado negativo de una versión anterior',async()=>{
 const src=await readFile(new URL('../js/artist-photos.js',import.meta.url),'utf8');
 const create=new Function('cloud','getEnrichment','putEnrichment','nameKey','artistNames','preferredName',
  src.slice(src.indexOf('export function createArtistPhotos')).replace('export function','function')+';return createArtistPhotos');
 let online=false,calls=0;
 const cloud={account:()=>({id:'user'}),artistPhoto:async(name,signal,cachedOnly,automatic)=>{
  assert.equal(name,'Artista');assert.equal(cachedOnly,false);assert.equal(automatic,true);calls++;
  return {cached:true,version:'r2',blob:new Blob(['shared'])};
 }};
 const photos=create(cloud,async()=>({checkedAt:Date.now()}),async()=>{},s=>s.toLowerCase(),t=>[t.artist],(_,n)=>n)({canRun:()=>online});
 photos.discover([{artist:'Artista'}],'user');
 photos.enterProfile('Artista');photos.observeShared(['artista']);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,0);
 online=true;photos.observeShared(['artista']);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
 assert.equal(photos.info('Artista').cloudVersion,'r2');
 assert.equal(await photos.info('Artista').blob.text(),'shared');
 photos.enterProfile('');photos.enterProfile('Artista');
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
 photos.dispose();
});
