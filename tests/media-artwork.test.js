import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMediaArtwork,prepareMediaArtwork} from '../js/media-artwork.js';
import {needsDownloadedCover} from '../js/downloads.js';

const artA={src:'data:image/jpeg;base64,YQ==',type:'image/jpeg'},artB={src:'data:image/jpeg;base64,Yg==',type:'image/jpeg'};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
function fixture(initial,prepare=async()=>[artA]){
 let current={scope:'member',id:'song',title:'Die For You',artist:'Joji',album:'Smithereens',online:true,src:'',identity:'',...initial},serial=0;
 const publishes=[],requests=[],timers=new Map();
 const controller=createMediaArtwork({
  read:()=>current,publish:m=>publishes.push(m),normalize:src=>src==='expired'?'':src,prepare:(src,signal)=>{requests.push({src,signal});return prepare(src,signal)},
  schedule:(fn,ms)=>{const key=++serial;timers.set(key,{fn,ms});return key},cancel:key=>timers.delete(key)
 });
 return {controller,publishes,requests,timers,change:fields=>{current={...current,...fields}},stop:()=>{current=null;controller.sync({republish:true})},tick:ms=>{for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.fn()}}};
}

test('offline fallback is replaced as soon as the real artwork becomes available; metadata is not rewritten on playback ticks',async()=>{
 const pending=deferred(),f=fixture({online:false},()=>pending.promise);
 f.controller.sync();assert.equal(f.publishes.length,1);assert.deepEqual(f.publishes[0].artwork,[]);assert.equal(f.requests.length,0);
 f.change({online:true});f.controller.sync({wake:true});assert.equal(f.requests.length,0);
 f.change({src:'https://covers.example/joji.jpg',identity:'album-hash'});f.controller.sync();
 for(let i=0;i<20;i++)f.controller.sync();
 assert.equal(f.requests.length,1);assert.equal(f.publishes.length,1);
 pending.resolve([artA]);await flush();
 assert.deepEqual(f.publishes.at(-1),{title:'Die For You',artist:'Joji',album:'Smithereens',artwork:[artA]});
 for(let i=0;i<20;i++)f.controller.sync();
 assert.equal(f.publishes.length,2);assert.equal(f.requests.length,1);
 f.change({online:false,src:''});f.controller.sync();
 assert.deepEqual(f.publishes.at(-1).artwork,[artA]);assert.equal(f.requests.length,1);
 f.controller.sync({wake:true,republish:true});assert.deepEqual(f.publishes.at(-1).artwork,[artA]);
 f.stop();assert.equal(f.publishes.at(-1),null);
});

test('expired signed artwork is renewed and installed, without publishing the broken URL',async()=>{
 let renewals=0;
 const f=fixture({src:'expired',identity:'cover-key',renew:async failed=>{assert.equal(failed,'expired');renewals++;return 'https://covers.example/signed.jpg'}});
 f.controller.sync();await flush();
 assert.equal(renewals,1);assert.equal(f.requests.length,1);assert.equal(f.requests[0].src,'https://covers.example/signed.jpg');assert.deepEqual(f.publishes.at(-1).artwork,[artA]);
 f.change({src:'https://covers.example/new-signature.jpg'});f.controller.sync();assert.equal(f.requests.length,1);
});

test('transient failures retry only the active song with a bounded delay',async()=>{
 let n=0;const f=fixture({src:'https://covers.example/photo.jpg',identity:'photo'},async()=>{if(++n===1)throw Error('network');return [artA]});
 f.controller.sync();await flush();assert.equal(f.requests.length,1);assert.deepEqual(f.publishes.at(-1).artwork,[]);
 for(let i=0;i<32;i++)f.controller.sync();assert.equal(f.requests.length,1);
 f.tick(2000);await flush();assert.equal(f.requests.length,2);assert.deepEqual(f.publishes.at(-1).artwork,[artA]);
});

test('a late image never overwrites the next song or a different account',async()=>{
 const pending=deferred(),f=fixture({src:'https://covers.example/a.jpg',identity:'A'},()=>pending.promise);
 f.controller.sync();f.change({id:'next',title:'Next',src:artB.src,identity:'B'});f.controller.sync();
 assert.equal(f.requests[0].signal.aborted,true);pending.resolve([artA]);await flush();
 assert.equal(f.publishes.at(-1).title,'Next');assert.deepEqual(f.publishes.at(-1).artwork,[artB]);
 f.change({id:'another',title:'Another',src:'',identity:'B',online:false});f.controller.sync();
 assert.deepEqual(f.publishes.at(-1).artwork,[artB]); // same immutable cover, no extra request
 f.change({scope:'other-account'});f.controller.sync();assert.deepEqual(f.publishes.at(-1).artwork,[]);
});

test('a replacement photo keeps the current cover until the new image is ready',async()=>{
 const pending=deferred(),f=fixture({src:artA.src,identity:'A'},()=>pending.promise);
 f.controller.sync();f.change({src:'https://covers.example/b.jpg',identity:'B'});f.controller.sync();
 assert.deepEqual(f.publishes.at(-1).artwork,[artA]);pending.resolve([artB]);await flush();
 assert.deepEqual(f.publishes.at(-1).artwork,[artB]);
});

test('cached audio with the right cover key but no actual offline image still needs repair',()=>{
 const track={coverKey:'album-cover',cover:'https://covers.example/signed.jpg'};
 assert.equal(needsDownloadedCover(track,{coverKey:'album-cover',cover:track.cover}),true);
 assert.equal(needsDownloadedCover(track,{coverKey:'album-cover',cover:''}),true);
 assert.equal(needsDownloadedCover(track,{coverKey:'old',cover:artA.src}),true);
 assert.equal(needsDownloadedCover(track,{coverKey:'album-cover',cover:artA.src}),false);
 assert.equal(needsDownloadedCover({},{}),false);
});

test('prepared network artwork includes self-contained image bytes, independent of URL expiration',async t=>{
 const priorDocument=globalThis.document,priorReader=globalThis.FileReader;
 globalThis.document={baseURI:'https://app.example/'};
 globalThis.FileReader=class {readAsDataURL(blob){blob.arrayBuffer().then(bytes=>{this.result='data:'+blob.type+';base64,'+Buffer.from(bytes).toString('base64');this.onload()})}};
 t.after(()=>{if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;if(priorReader===undefined)delete globalThis.FileReader;else globalThis.FileReader=priorReader});
 t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array([255,216,255,1]),{headers:{'Content-Type':'image/jpeg'}}));
 const result=await prepareMediaArtwork('https://covers.example/image.jpg',new AbortController().signal);
 assert.equal(result[0].src,'data:image/jpeg;base64,/9j/AQ==');assert.equal(result[1].src,'https://covers.example/image.jpg');
});

test('artwork refresh does not touch transport handlers and is wired to cover and download updates',()=>{
 const player=readFileSync(new URL('../js/player.js',import.meta.url),'utf8'),app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),sw=readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
 const fn=player.slice(player.indexOf(' refreshMediaArtwork(options)'),player.indexOf(' media(t){'));
 assert.doesNotMatch(fn,/bindMediaActions|syncMediaPosition|pause\(|play\(|seek\(|crossfade/i);
 assert.match(player,/addEventListener\('online',\(\)=>this\.refreshMediaArtwork/);
 assert.match(app,/player\.resolveMediaArtwork=mediaArtworkInfo/);
 assert.match(app,/downloads\.addEventListener\('change',\(\)=>\{player\.refreshMediaArtwork/);
 assert.match(app,/\(t\.coverKey\|\|t\.metadataVersion/);
 assert.match(sw,/\.\/js\/media-artwork\.js/);
});
