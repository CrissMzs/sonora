import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {Player} from '../js/player.js';
import {createDeviceControl} from '../js/device-control.js';
import {guestStorage} from '../js/guest-storage.js';
import {createPlaybackURLResolver,playbackErrorMessage} from '../js/playback-source.js';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
function device(t,player,fetcher){
 let enabled=true;const notices=[],seen=[];
 t.mock.method(globalThis,'fetch',(_url,opts)=>{const body=JSON.parse(opts.body);seen.push(body.p_action);return fetcher(body)});
 const control=createDeviceControl({config:{supabaseUrl:'https://db.example.test',supabaseKey:'test'},account:()=>({id:'account'}),token:async()=>'token',allowed:()=>enabled,player,track:()=>null,label:()=> 'iPhone',onNotice:x=>notices.push(x),id});
 t.after(async()=>{enabled=false;await control.stop()});
 return {control,notices,seen};
}
const serverResponse=device=>new Response(JSON.stringify({session:{device,expires_ms:Date.now()+90000,state:{}},server_ms:Date.now()}));
function playerFixture(){
 const p=Object.create(Player.prototype),events=[];
 const audio={src:'',currentTime:0,duration:180,readyState:4,paused:true,ended:false,plays:0,getAttribute(){return this.src},async play(){this.plays++;this.paused=false},pause(){this.paused=true}};
 Object.assign(p,{audio,queue:[],generation:0,index:-1,repeat:0,shuffle:false,wantPlay:false,loading:false,offline:false,eq:{enabled:false},normalization:false,crossfade:0,noiseKActive:()=>false,
  resetNoiseK(){},unlockProcessing(){},primeCrossfade(){},media(){},syncMediaState(){},bindMediaActions(){},audioSession(){},tickEffects(){},emit(...args){events.push(args)},
  release(){this.loadAbort?.abort();this.loadAbort=null;if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.sourceBlob=null;this.audio.pause();this.audio.src=''}
 });
 return {p,audio,events};
}
test('downloaded IndexedDB song starts while the online device claim is still pending',async t=>{
 const {p,audio,events}=playerFixture(),pending=deferred();
 const {control,seen,notices}=device(t,p,()=>pending.promise);
 p.deviceAuthorize=control.authorize;p.deviceGate=control.gate;
 const row={id:'saved',duration:180,sources:{128:'r2:cloud-song'}},blob=new Blob(['saved music']);
 // Simulate WebKit's IndexedDB request/transaction; no network is used to read it.
 const db={transaction(){const tx={objectStore:()=>({get:()=>({result:{id:row.id,blob,quality:'96',track:row}})})};queueMicrotask(()=>tx.oncomplete());return tx}};
 let reads=0;globalThis.indexedDB={open(){const request={result:db,error:new DOMException('Open aborted','AbortError')};const failed=++reads===1;queueMicrotask(()=>failed?request.onerror():request.onsuccess());return request}};t.after(()=>{delete globalThis.indexedDB;db.onclose?.()});
 t.after(()=>p.release());
 await p.load(row,[row]);await flush();
 assert.equal(reads,2);assert.equal(audio.plays,1);assert.equal(audio.paused,false);assert.equal(await resolveObjectURL(audio.src).text(),'saved music');
 assert.deepEqual(seen,['claim']);assert.deepEqual(notices,[]);assert.equal(events.some(e=>e[0]==='problem'),false);assert.equal(p.sourceQuality,'96 kbps · Descargado');
 pending.reject(new DOMException('Fetch is aborted','AbortError'));await flush();
 assert.equal(p.wantPlay,true);assert.equal(control.authorize('play'),true);assert.deepEqual(notices,[]);
});
test('local folder songs work offline and do not need fetch at all',async t=>{
 const {p,audio}=playerFixture();p.offline=true;
 t.mock.method(globalThis,'fetch',()=>{throw Error('network must not be used')});
 const blob=new Blob(['phone music']),row={id:'phone',localFolder:true,duration:180};
 t.mock.method(guestStorage,'audio',()=>({blob,track:row,quality:'original',localFolder:true}));
 t.after(()=>p.release());await p.load(row,[row]);
 assert.equal(audio.plays,1);assert.equal(await resolveObjectURL(audio.src).text(),'phone music');assert.match(p.sourceQuality,/Dispositivo/);
});
test('a server-confirmed remote owner still suspends local playback and receives controls',async t=>{
 const {p}=playerFixture(),pending=deferred();let remoteEvents=0;p.wantPlay=true;p.track={id:'local'};p.pause=()=>{remoteEvents++;p.wantPlay=false};
 const {control,seen}=device(t,p,body=>body.p_action==='claim'?pending.promise:Promise.resolve(serverResponse(other)));
 assert.equal(control.authorize('load'),true);assert.equal(control.authorize('playSource'),true);
 await flush();assert.deepEqual(seen,['claim']);
 pending.resolve(serverResponse(other));await flush();await flush();
 assert.equal(control.remote(),true);assert.equal(remoteEvents,1);assert.equal(control.gate('play'),true);await flush();assert.deepEqual(seen,['claim','command']);
});
test('streaming signs again after an aborted fetch, reuses only valid links and isolates accounts',async()=>{
 let now=1800000000000,scope='account-one',calls=0;
 const resolve=createPlaybackURLResolver({sign:async()=>{calls++;if(calls===1)throw new DOMException('fetch is aborted','AbortError');return 'https://r2.example.test/audio?expires='+Math.floor(now/1000+180)+'&sig='+calls},scope:()=>scope,now:()=>now,online:()=>true,wait:async()=>{}});
 const a=await resolve('r2:music');assert.equal(calls,2);assert.equal(await resolve('r2:music'),a);assert.equal(calls,2);
 now+=100000;assert.notEqual(await resolve('r2:music'),a);assert.equal(calls,3);
 scope='account-two';await resolve('r2:music');assert.equal(calls,4);
});
test('changing tracks cancels a hanging signer and late completion cannot poison cache',async()=>{
 const pending=deferred(),controller=new AbortController();let calls=0;
 const resolve=createPlaybackURLResolver({sign:async()=>{calls++;if(calls===1)return pending.promise;return 'https://r2.example.test/audio?expires=9999999999&sig=new'},scope:()=> 'account',online:()=>true});
 const first=resolve('r2:song',{signal:controller.signal});controller.abort();await assert.rejects(first,{name:'AbortError'});
 pending.resolve('https://r2.example.test/audio?expires=9999999999&sig=old');
 assert.match(await resolve('r2:song'),/sig=new/);assert.equal(calls,2);
});
test('permission errors are not retried and aborted fetch errors are localized',async()=>{
 let calls=0;const resolve=createPlaybackURLResolver({sign:async()=>{calls++;throw Error('No tienes acceso (HTTP 403)')},scope:()=> 'account',online:()=>true});
 await assert.rejects(resolve('r2:song'),/403/);assert.equal(calls,1);
 assert.match(playbackErrorMessage(new DOMException('Fetch is aborted','AbortError')),/descargadas/);
});
test('automatic continuation chooses a downloaded track when degraded, manual next preserves order',()=>{
 const {p}=playerFixture();p.queue=['a','b','c'].map(id=>({id,queueId:id}));p.index=0;p.track=p.queue[0];p.currentEntryId='a';p.hasLocalAudio=t=>t.id==='c';p.streamDegradedUntil=Date.now()+90000;
 const selected=[];p.load=t=>selected.push(t.id);p.next(true);p.next(false);
 assert.deepEqual(selected,['c','b']);assert.deepEqual(p.queue.map(t=>t.id),['a','b','c']);
});
test('natural end falls back to a saved song if the next stream cannot start',async t=>{
 const {p,audio,events}=playerFixture(),tracks=[{id:'old',queueId:'old'},{id:'stream',queueId:'stream',sources:{128:'https://audio.example.test/song.mp3'}},{id:'local',queueId:'local',localFolder:true}];
 Object.assign(p,{queue:tracks,track:tracks[0],index:0,currentEntryId:'old',hasLocalAudio:t=>t.id==='local'});
 // A good connection indicator is not proof that the media request will work.
 Object.defineProperty(navigator,'onLine',{value:true,configurable:true});globalThis.document={baseURI:'https://app.example.test'};
 const db={transaction(){const tx={objectStore:()=>({get:()=>({result:undefined})})};queueMicrotask(()=>tx.oncomplete());return tx}};
 globalThis.indexedDB={open(){const request={result:db};queueMicrotask(()=>request.onsuccess());return request}};
 t.after(()=>{delete globalThis.document;delete globalThis.indexedDB;delete navigator.onLine;db.onclose?.();p.release()});
 t.mock.method(guestStorage,'audio',()=>({blob:new Blob(['local']),quality:'original',localFolder:true}));
 audio.play=async function(){if(!this.src.startsWith('blob:'))throw new DOMException('Network error','NetworkError');this.paused=false;this.plays++};
 await p.next(true);
 assert.equal(p.track.id,'local');assert.equal(audio.plays,1);assert.equal(p.wantPlay,true);assert.equal(await resolveObjectURL(audio.src).text(),'local');assert.equal(events.some(e=>e[0]==='problem'),false);
 assert.deepEqual(p.queue.map(t=>t.id),['old','stream','local']);
});

function desktopResumeFixture(){
 const {p,audio,events}=playerFixture(),recovered=[];
 Object.assign(p,{singleMedia:false,track:{id:'song',queueId:'entry',duration:180},currentEntryId:'entry',pendingPosition:null,volume:.7,graphs:new Map(),cancelGapless(){},cancelCrossfade(){},preservePreparedMix:()=>false,primeCrossfade(){throw Error('resume must not prime a second audio element')},
  load(...args){recovered.push(args)},pauseGain:{gain:{value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v}}},context:{currentTime:5,state:'running'}});
 Object.assign(audio,{src:'blob:audio',currentTime:42,volume:0,paused:true});
 return {p,audio,events,recovered};
}
test('desktop Play restores the transport and resumes existing media without a reload',async()=>{
 const {p,audio,recovered}=desktopResumeFixture();
 audio.play=async function(){this.plays++;this.paused=false;this.currentTime+=.2};
 await p.resume();
 assert.equal(audio.volume,.7);assert.equal(p.pauseGain.gain.value,1);assert.equal(audio.plays,1);assert.equal(p.wantPlay,true);assert.deepEqual(recovered,[]);
});
test('a rejected desktop resume reloads the exact queue entry and saved position with a fresh source',async()=>{
 const {p,audio,recovered}=desktopResumeFixture();
 audio.play=async()=>{throw new DOMException('Network error','NetworkError')};
 await p.resume();
 assert.equal(recovered.length,1);assert.equal(recovered[0][0],p.track);assert.equal(recovered[0][1],null);assert.equal(recovered[0][3],42);assert.equal(recovered[0][4],false);assert.deepEqual(recovered[0][8],{refreshSource:true});
});
test('a resolved play promise with a stalled clock is retried once',async()=>{
 const {p,audio,recovered}=desktopResumeFixture();
 p.wantPlay=true;audio.play=async function(){this.paused=false};
 await p.resumeCurrentSource({timeout:50});
 assert.equal(recovered.length,1);assert.equal(recovered[0][3],42);
});
test('user pause cancels a pending resume even if play eventually resolves',async()=>{
 const {p,audio,recovered}=desktopResumeFixture(),pending=deferred();
 p.wantPlay=true;audio.play=()=>pending.promise;
 const resume=p.resumeCurrentSource({timeout:100});
 p.pause();pending.resolve();await resume;
 assert.equal(p.wantPlay,false);assert.equal(audio.paused,true);assert.deepEqual(recovered,[]);
});
test('blocked browser autoplay is reported without reloading or losing the position',async()=>{
 const {p,audio,events,recovered}=desktopResumeFixture();
 audio.play=async()=>{throw new DOMException('Not allowed','NotAllowedError')};
 await p.resume();
 assert.equal(p.wantPlay,false);assert.equal(p.position,42);assert.deepEqual(recovered,[]);assert.ok(events.some(e=>e[0]==='problem'));
});
test('an expired signed stream is refreshed without attempting stale media',async t=>{
 const {p,audio,recovered}=desktopResumeFixture();
 Object.defineProperty(navigator,'onLine',{value:true,configurable:true});t.after(()=>delete navigator.onLine);
 audio.src='https://r2.example.test/audio?expires=1&sig=old';
 await p.resume();
 assert.equal(audio.plays,0);assert.equal(recovered.length,1);assert.equal(recovered[0][3],42);
});
test('explicit source recovery bypasses a still-valid but unusable signed URL',async()=>{
 let calls=0;const resolve=createPlaybackURLResolver({sign:async()=> 'https://r2.example.test/audio?expires=9999999999&sig='+ (++calls),scope:()=> 'account',online:()=>true});
 const a=await resolve('r2:song');assert.equal(await resolve('r2:song'),a);
 assert.notEqual(await resolve('r2:song',{refresh:true}),a);assert.equal(calls,2);
});
test('a failing Web Audio pause envelope cannot prevent a subsequent Play',async()=>{
 const {p,audio,recovered}=desktopResumeFixture();
 audio.paused=false;p.wantPlay=true;p.graphs.set(audio,{});p.pauseGain.gain.cancelScheduledValues=()=>{throw Error('AudioContext interrupted')};
 audio.play=async function(){this.paused=false;this.currentTime+=.2};
 const pause=p.pause();assert.ok(p.pauseFade.native);await p.resume();await pause;
 assert.equal(p.pauseFade,null);assert.equal(p.wantPlay,true);assert.equal(audio.volume,.7);assert.deepEqual(recovered,[]);
});
test('recovering a stalled downloaded song works offline and keeps the original queue entry',async t=>{
 const {p,audio,events}=desktopResumeFixture(),row={id:'song',queueId:'entry',duration:180,localFolder:true};
 const other={id:'other',queueId:'other'};Object.assign(p,{track:row,queue:[row,other],index:0,offline:true,load:Player.prototype.load,primeCrossfade(){}});p.sourceBlob=new Blob(['local audio']);
 t.mock.method(guestStorage,'audio',()=>({blob:new Blob(['local audio']),quality:'original',localFolder:true}));
 t.mock.method(globalThis,'fetch',()=>{throw Error('offline recovery must not fetch')});
 let plays=0;audio.play=async function(){if(++plays===1)throw Error('resume failed');this.paused=false;this.currentTime+=.2};
 t.after(()=>p.release());await p.resume();
 assert.equal(plays,2);assert.equal(p.currentEntryId,'entry');assert.equal(p.queue[1],other);assert.ok(p.position>=42);assert.equal(p.wantPlay,true);assert.equal(events.some(e=>e[0]==='track'),false);
});
