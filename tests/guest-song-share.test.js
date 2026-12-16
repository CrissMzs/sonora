import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../cloud/worker.js';
import {interfaceText} from '../js/interface-language.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const owner='11111111-1111-1111-1111-111111111111',song='22222222-2222-2222-2222-222222222222',other='33333333-3333-3333-3333-333333333333',key=id=>'music/uploads/'+id+'.mp3',cover='music/covers/shared/'+'a'.repeat(64)+'.jpg',base='https://worker.example',track={id:song,title:'My song <script>alert(1)</script>',artist:'Artist',album:'Album',duration:120,visible:true,coverKey:cover};
test('guest capability expires after 24h and is bound to one approved song and its own media',async()=>{
 const original=globalThis.fetch,now=Date.now,initial=now(),objects=new Map(),reads=[],remote=[];
 Date.now=()=>initial;
 const put=(id,t)=>{objects.set(key(id),{bytes:new Uint8Array([1,2,3,4,5]),customMetadata:{sonora:JSON.stringify(t)},type:'audio/mpeg'})};
 put(song,track);put(other,{...track,id:other,title:'Secret other track'});objects.set(cover,{bytes:new Uint8Array([7,8,9]),type:'image/jpeg'});
 function info(k){const row=objects.get(k);if(!row)return null;return {key:k,size:row.bytes.length,etag:'abc',httpEtag:'"abc"',customMetadata:row.customMetadata,httpMetadata:{contentType:row.type},writeHttpMetadata(h){h.set('Content-Type',row.type)}}}
 const env={APP_ORIGIN:'https://noise.example',SUPABASE_URL:'https://auth.example',SUPABASE_KEY:'public',OWNER_USER_ID:owner,SIGNING_SECRET:'test-signing',MUSIC:{async head(k){reads.push(k);return info(k)},async get(k,o={}){reads.push(k);const obj=info(k);if(!obj)return null;const data=objects.get(k).bytes;return {...obj,body:new Response(o.range?data.slice(o.range.offset,o.range.offset+o.range.length):data).body}}}};
 globalThis.fetch=async(url,opts={})=>{
  const u=new URL(url);remote.push(u);
  if(u.hostname==='auth.example'){const a=opts.headers.Authorization;return a==='Bearer owner'?Response.json({id:owner}):a==='Bearer suspended'?Response.json({id:other,app_metadata:{sonora_access:'suspended'}}):new Response('',{status:401})}
  if(u.hostname==='lrclib.net'&&u.pathname==='/api/get-cached')return Response.json({trackName:track.title,artistName:track.artist,albumName:track.album,duration:120,syncedLyrics:'[00:01.00]Example line'});
  return new Response('',{status:404})
 };
 const call=(path,opts={})=>worker.fetch(new Request(base+path,opts),env);
 const issue=(who,id=song)=>call('/guest-song-link',{method:'POST',headers:{...(who?{Authorization:'Bearer '+who}:{}),Origin:env.APP_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({id,expires:9999999999,key:key(other)})});
 try{
  assert.equal((await issue('')).status,401);assert.equal((await issue('suspended')).status,403);
  const published=await issue('owner');assert.equal(published.status,201);const grant=await published.json();const token=new URL(grant.url).searchParams.get('token');assert.equal(grant.expires,Math.floor(initial/1000)+86400);assert.match(grant.url,/^https:\/\/worker\.example\/guest-song\?token=/);
  const url=(path,raw=token)=>path+'?token='+encodeURIComponent(raw);
  const page=await call(url('/guest-song'));assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/default-src 'none'/);assert.equal(page.headers.get('referrer-policy'),'no-referrer');
  const html=await page.text();assert.match(html,/My song &lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(html,/Secret other track|<script>alert\(1\)<\/script>|data-nav=|href=|Connections|Favoritos/);
  assert.match(html,/id="guest-full"/);assert.match(html,/id="guest-lyrics"/);assert.match(html,/guest-song-motion/);assert.match(html,/guest-song-lyrics/);assert.match(html,/id="guest-repeat"/);
  const script=html.match(/<script nonce="[^"]+">([\s\S]+)<\/script>/)[1];assert.doesNotThrow(()=>new vm.Script(script));
  const en=await call(url('/guest-song'),{headers:{'Accept-Language':'en-US'}});assert.match(await en.text(),/Now playing/);
  const range=await call(url('/guest-song-audio')+'&key='+encodeURIComponent(key(other)),{headers:{Range:'bytes=1-2'}});assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 1-2/5');assert.deepEqual([...new Uint8Array(await range.arrayBuffer())],[2,3]);assert.equal(reads.at(-1),key(song));assert.equal(range.headers.get('cache-control'),'private, no-store');
  assert.equal((await call(url('/guest-song-audio'),{method:'HEAD'})).status,200);assert.equal((await call(url('/guest-song-audio'),{headers:{Range:'bytes=50-'}})).status,416);
  const image=await call(url('/guest-song-cover')+'&key='+encodeURIComponent(key(other)));assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');assert.equal(reads.at(-1),cover);
  const changed=token.replace(song,other);let count=reads.length;for(const bad of [changed,token.replace(String(grant.expires),String(grant.expires+1)),token.slice(0,-1)+(token.endsWith('0')?'1':'0')])assert.equal((await call(url('/guest-song-audio',bad))).status,403);assert.equal(reads.length,count);
  for(const p of ['/catalog','/sign','/playlist-share','/audio'])assert.ok((await call(url(p)+'&key='+encodeURIComponent(key(song)))).status>=400);
  assert.equal((await call(url('/guest-song-lyrics')+'&track_name=other')).status,200);
  const lyrics=await (await call(url('/guest-song-lyrics'))).json();assert.deepEqual(lyrics.lines,[{time:1,text:'Example line'}]);assert.ok(remote.filter(u=>u.hostname==='lrclib.net'&&u.pathname==='/api/get-cached').every(u=>u.searchParams.get('track_name')===track.title));
  assert.equal((await call(url('/guest-song-motion'))).status,404);
  put(song,{...track,visible:false});assert.equal((await issue('owner')).status,404);assert.equal((await call(url('/guest-song-audio'))).status,404);put(song,track);
  Date.now=()=>initial+86400000;count=reads.length;for(const p of ['/guest-song','/guest-song-audio','/guest-song-cover','/guest-song-lyrics','/guest-song-motion'])assert.equal((await call(url(p))).status,403);assert.equal(reads.length,count);
 }finally{globalThis.fetch=original;Date.now=now}
});
test('guest links are explicit song-only actions; translations and one-line artwork card layout are wired',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');const app=read('js/app.js'),css=read('css/styles.css');
 assert.match(app,/kind==='song'&&isCloudTrack\(track\(id\)\)/);assert.match(app,/await cloud.createGuestSongLink\(id\)/);assert.match(app,/global-direct-heart/);assert.match(css,/playlist-auto-switch:checked\+\.global-direct-heart\{[^}]+color:#9254da/);assert.match(css,/home-carousel>\.featured:not\(\.recap-hero\) \.featured-copy p\{[^}]+white-space:nowrap;[^}]*text-overflow:ellipsis/);assert.equal(interfaceText('Crear enlace de invitado (24 h)','en'),'Create guest link (24 h)');
});
