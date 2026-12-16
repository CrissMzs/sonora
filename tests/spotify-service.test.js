import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
const APP='https://noise.example/sonora/',key='noise.spotify.client-id.v1',pendingKey='sonora.spotify.pending.v1',A='a'.repeat(32),B='b'.repeat(32),uid='owner';
function storage(){const values=new Map();let fail=false;return {values,getItem:k=>values.has(k)?values.get(k):null,setItem(k,v){if(fail)throw Error('quota');values.set(k,String(v))},removeItem:k=>values.delete(k),clear:()=>values.clear(),rejectWrites:v=>{fail=v}}}
function fakeDatabase(){
 const values=new Map(),db={transaction(){const tx={objectStore:()=>({get(k){const req={result:values.get(k)};queueMicrotask(()=>tx.oncomplete());return req},put(v,k){values.set(k,structuredClone(v));const req={result:k};queueMicrotask(()=>tx.oncomplete());return req}})};return tx}};
 return {values,open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req}}
}
test('Spotify client ID is restored from IndexedDB and never resurrects a cleared or older value',async()=>{
 const prior={localStorage:globalThis.localStorage,indexedDB:globalThis.indexedDB},local=storage(),idb=fakeDatabase();globalThis.localStorage=local;globalThis.indexedDB=idb;
 try{
  const m=await import('../js/spotify-import.js?client-test=1');assert.equal(m.spotifyClientId(),'');local.setItem(key,A);await m.restoreSpotifyClientId();assert.equal(m.spotifyClientId(),A);assert.ok(await m.spotifyClientSaveResult());
  local.rejectWrites(true);assert.equal(m.saveSpotifyClientId(B),B);assert.ok(await m.spotifyClientSaveResult());assert.equal(local.getItem(key),A);
  local.rejectWrites(false);const restarted=await import('../js/spotify-import.js?client-test=2');assert.equal(await restarted.restoreSpotifyClientId(),B);assert.equal(local.getItem(key),B);
  local.clear();const recovered=await import('../js/spotify-import.js?client-test=3');assert.equal(await recovered.restoreSpotifyClientId(),B);
  assert.equal(recovered.saveSpotifyClientId(''),'');assert.ok(await recovered.spotifyClientSaveResult());local.clear();const cleared=await import('../js/spotify-import.js?client-test=4');assert.equal(await cleared.restoreSpotifyClientId(),'');assert.throws(()=>cleared.saveSpotifyClientId('not an ID'),/inválido/);
 }finally{for(const [k,v] of Object.entries(prior)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
});
test('explicit Spotify connection falls back to same-window PKCE; callback is account-, state-, path- and client-bound',async()=>{
 const names=['localStorage','sessionStorage','indexedDB','location','window','history','fetch','crypto'],old=Object.fromEntries(names.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),local=storage(),session=storage();let assigned='',tokenCalls=0;
 const set=(k,v)=>Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 set('localStorage',local);set('sessionStorage',session);set('indexedDB',fakeDatabase());set('crypto',webcrypto);
 set('location',{origin:new URL(APP).origin,pathname:new URL(APP).pathname,href:APP,assign:u=>{assigned=u}});set('window',{open:()=>null});set('history',{state:null,replaceState(){}});
 try{
  const m=await import('../js/spotify-import.js?oauth-test=1');m.saveSpotifyClientId(A);
  const result=await m.authorizeSpotify(A,null,uid,null,false,{purpose:'store',returnTo:'services-spotify',allowRedirect:true,reauthorize:true});
  assert.equal(result,null);const u=new URL(assigned),pending=JSON.parse(local.getItem(pendingKey));
  assert.equal(u.origin,'https://accounts.spotify.com');assert.equal(u.pathname,'/authorize');assert.equal(u.searchParams.get('redirect_uri'),APP);assert.equal(u.searchParams.get('client_id'),A);assert.equal(u.searchParams.get('state'),pending.state);assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.equal(u.searchParams.get('code_challenge'),Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pending.verifier))).toString('base64url'));assert.equal(u.searchParams.has('client_secret'),false);assert.equal(u.searchParams.has('code_verifier'),false);assert.equal(session.getItem(pendingKey),local.getItem(pendingKey));
  set('fetch',async(url,opts)=>{tokenCalls++;assert.equal(url,'https://accounts.spotify.com/api/token');assert.equal(opts.body.get('redirect_uri'),APP);assert.equal(opts.body.get('code_verifier'),pending.verifier);assert.equal(opts.body.get('client_id'),A);return Response.json({access_token:'test-token',refresh_token:'test-refresh',expires_in:3600,scope:m.STORE_SPOTIFY_SCOPES})});
  const callback=APP+'?state='+pending.state+'&code=sample';
  await assert.rejects(m.completeSpotifyCallback('https://other.example/sonora/?state='+pending.state+'&code=sample',uid),/inválida/);
  await assert.rejects(m.completeSpotifyCallback(callback,'other'),/cambió la cuenta/);
  await assert.rejects(m.completeSpotifyCallback(APP+'?state='+'c'.repeat(64)+'&code=sample',uid),/cambió la cuenta/);assert.equal(tokenCalls,0);
  session.clear();const resumed=await m.completeSpotifyCallback(callback,uid);assert.equal(resumed.returnTo,'services-spotify');assert.equal(resumed.token,'test-token');assert.equal(tokenCalls,1);assert.equal(local.getItem(pendingKey),null);assert.equal(session.getItem(pendingKey),null);assert.ok(m.spotifyStoreAvailable(uid));assert.equal(m.spotifyStoreAvailable('other'),false);
  await assert.rejects(m.completeSpotifyCallback(callback,uid),/cambió la cuenta/);assert.equal(tokenCalls,1);
  // A standalone redirect can also return directly, without any popup relay.
  await m.authorizeSpotify(A,null,uid,null,false,{purpose:'store',returnTo:'services-spotify',allowRedirect:true,forceRedirect:true,reauthorize:true});
  const second=JSON.parse(local.getItem(pendingKey));location.href=APP+'?state='+second.state+'&code=second';
  set('fetch',async(url,opts)=>{assert.equal(opts.body.get('code_verifier'),second.verifier);return Response.json({access_token:'second-token',refresh_token:'second-refresh',expires_in:3600,scope:m.STORE_SPOTIFY_SCOPES})});
  assert.equal((await m.resumeSpotify(uid)).token,'second-token');
  local.clear();const restored=await import('../js/spotify-import.js?oauth-test=2');assert.equal(await restored.restoreSpotifyClientId(),A);await restored.restoreSpotifyConnection(uid);assert.ok(restored.spotifyStoreAvailable(uid));assert.equal(restored.spotifyStoreAvailable('other'),false);
  // Disconnect does not erase the client ID or grant account access.
  restored.clearSpotifyAuthorization(uid);assert.equal(restored.spotifyClientId(),A);assert.equal(restored.spotifyStoreAvailable(uid),false);
 }finally{for(const k of names){if(old[k])Object.defineProperty(globalThis,k,old[k]);else delete globalThis[k]}}
});
test('Spotify Settings has its own submit actions and visible status, and no dependency on mounting Telegram',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),app=read('js/app.js'),view=app.slice(app.indexOf('function spotifyServicePage()'),app.indexOf('function resetSpotifyStoreCredentials()'));
 assert.match(view,/form="spotify-service-form" name="intent" value="connect"/);assert.match(view,/id="spotify-service-status" class="sub" role="status"/);assert.match(view,/id="spotify-callback-form"/);assert.doesNotMatch(view,/id="noise-telegram-store"/);
 assert.match(app,/saveSpotifyService\(f,e.submitter\?\.value==='connect'\)/);assert.match(app,/restoreSpotifyClientId\(\)/);assert.match(app,/restoreSpotifyConnection\(cloud.account\(\)\?\.id\)/);assert.match(app,/returnTo:'services-spotify',allowRedirect:true/);assert.match(app,/auth.returnTo==='services-spotify'/);
});
