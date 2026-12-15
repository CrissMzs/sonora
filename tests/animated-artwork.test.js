import test from 'node:test';
import assert from 'node:assert/strict';
import {motionAlbum,motionVariant,motionSegments,videoOnlyInit,fetchMotionArtwork,createMotionController,mountMotionArtwork,MOTION_MAX_BYTES} from '../js/animated-artwork.js';
const base='https://mvod.itunes.apple.com/art/master.m3u8';
const master='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1400000,RESOLUTION=640x640,CODECS="avc1.64001f"\nbig.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=300000,RESOLUTION=320x320,CODECS="avc1.64001f"\nsmall.m3u8\n';
const media='#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:4.0,\nfirst.m4s\n#EXTINF:4.0,\nsecond.m4s\n#EXT-X-ENDLIST';
const box=(type,...data)=>{const bytes=Buffer.concat(data.map(x=>Buffer.from(x))),h=Buffer.alloc(8);h.writeUInt32BE(bytes.length+8);h.write(type,4);return Buffer.concat([h,bytes])};
const track=type=>box('trak',box('mdia',box('hdlr',Buffer.alloc(8),Buffer.from(type))));
const init=(audio=false)=>new Blob([box('ftyp',Buffer.from('isom')),box('moov',track('vide'),...(audio?[track('soun')]:[]))]);
const fragment=()=>new Blob([box('moof'),box('mdat',Buffer.from('data'))]);
const album=motionAlbum('Gorillaz','Plastic Beach');
const pause=(ms=15)=>new Promise(r=>setTimeout(r,ms));
test('album keys normalize and exclude placeholder albums',()=>{
 assert.equal(motionAlbum('Gorillaz','Plástic Beach').key,album.key);
 assert.equal(motionAlbum('Gorillaz','Sencillos'),null);
});
test('highest-resolution compatible visual-only AVC variant',()=>{
 assert.equal(motionVariant(master,base),'https://mvod.itunes.apple.com/art/big.m3u8');
 assert.throws(()=>motionVariant(master.replaceAll('avc1.64001f','hvc1.1.6'),base));
 assert.throws(()=>motionVariant(master.replace('small.m3u8','https://evil.example/small.m3u8'),base));
});
test('finite unencrypted fragment playlist, including byte ranges',()=>{
 assert.equal(motionSegments(media,base).length,3);
 const list=motionSegments('#EXTM3U\n#EXT-X-MAP:URI="asset.mp4",BYTERANGE="100@0"\n#EXTINF:4,\n#EXT-X-BYTERANGE:40@100\nasset.mp4\n#EXTINF:4,\n#EXT-X-BYTERANGE:50\nasset.mp4\n#EXT-X-ENDLIST',base);
 assert.deepEqual(list.map(x=>x.range),[{start:0,length:100},{start:100,length:40},{start:140,length:50}]);
 for(const forbidden of [media.replace('#EXT-X-ENDLIST',''),media.replace('#EXTINF:4.0,','#EXT-X-KEY:METHOD=AES-128,URI="key"\n#EXTINF:4.0,'),media.replace('4.0','46'),media.replace('first.m4s','https://evil.example/first.m4s')])assert.throws(()=>motionSegments(forbidden,base));
});
test('validate actual video-only init, reject audio',async()=>{
 assert.equal(await videoOnlyInit(init()),true);
 assert.equal(await videoOnlyInit(init(true)),false);
 assert.equal(await videoOnlyInit(new Blob(['fake'])),false);
});
test('fetch public API -> manifest -> highest compatible fragments, no cookies or credentials',async()=>{
 const urls=[],fetcher=async(url,options)=>{urls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.priority,'low');
  if(url.includes('artwork/search'))return new Response(JSON.stringify({artist:album.artist,album:album.album,url:base}));
  if(url===base)return new Response(master);
  if(url.endsWith('big.m3u8'))return new Response(media);
  return new Response(url.endsWith('init.mp4')?init():fragment())};
 const out=await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher});
 assert.equal(out.type,'video/mp4');assert.equal(urls.length,6);assert(out.size>0);
 assert(urls[0].includes('artist=Gorillaz&album=Plastic+Beach'));
});
test('wrong album result and 404 stop before downloading artwork',async()=>{
 for(const response of [new Response(JSON.stringify({artist:album.artist,album:'Demon Days',url:base})),new Response('',{status:404})]){
  let calls=0;assert.equal(await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher:async()=>{calls++;return response}}),null);assert.equal(calls,1);
 }
});
test('size cap rejects large media without buffering the whole response',async()=>{
 let requests=0;await assert.rejects(fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher:async url=>{requests++;if(url.includes('artwork/search'))return new Response(JSON.stringify({...album,url:base}));if(url===base)return new Response(media);if(url.endsWith('init.mp4'))return new Response(init());return new Response(new Uint8Array(8),{headers:{'content-length':String(MOTION_MAX_BYTES+1)}})}}));assert.equal(requests,4);
});
test('closed, disabled or quickly closed player performs no searches or local reads',async()=>{
 const calls=[];const c=createMotionController({delay:10,read:async()=>{calls.push('read');return null},load:async()=>{calls.push('load');return null},write:async()=>{},show:()=>{},hide:()=>{}});
 c.update(album,{visible:false,enabled:true,online:true});
 c.update(album,{visible:true,enabled:false,online:true});
 c.update(album,{visible:true,enabled:true,online:true});c.stop();
 await pause(30);assert.deepEqual(calls,[]);
});
test('offline cached art is shown, never downloaded; same album deduplicates',async()=>{
 let reads=0,loads=0,shows=0;const b=new Blob(['art']);
 const c=createMotionController({delay:0,read:async()=>{reads++;return {blob:b}},load:async()=>{loads++},write:async()=>{},show:v=>{assert.equal(v,b);shows++},hide:()=>{}});
 c.update(album,{visible:true,enabled:true,online:false});
 await pause();c.update(album,{visible:true,enabled:true,online:true});
 await pause();assert.deepEqual([reads,loads,shows],[1,0,1]);c.stop();
});
test('abort pending request when disabled or switching albums; stale result never shown or written',async()=>{
 let aborted=false,shows=0,writes=0;
 let resolve;const started=new Promise(r=>resolve=r);
 const c=createMotionController({delay:0,read:async()=>null,load:async(a,{signal})=>{resolve();await new Promise(r=>signal.addEventListener('abort',()=>{aborted=true;r()},{once:true}));return new Blob(['stale'])},write:async()=>{writes++},show:()=>{shows++},hide:()=>{}});
 c.update(album,{visible:true,enabled:true,online:true});await started;
 c.update(album,{visible:true,enabled:false,online:true});
 await pause();assert(aborted);assert.equal(shows,0);assert.equal(writes,0);
});
test('offline miss or data-saver does not fetch, then resumes when allowed',async()=>{
 let loads=0,writes=0;const c=createMotionController({delay:0,read:async()=>null,load:async()=>{loads++;return null},write:async()=>{writes++},show:()=>{},hide:()=>{}});
 c.update(album,{visible:true,enabled:true,online:false});await pause();
 c.update(album,{visible:true,enabled:true,online:true,networkAllowed:false});await pause();assert.equal(loads,0);
 c.update(album,{visible:true,enabled:true,online:true});await pause();assert.equal(loads,1);assert.equal(writes,1);c.stop();
});

test('private artwork identity separates accounts on the same device',()=>{
 const a=motionAlbum('Gorillaz','Plastic Beach','account-a'),b=motionAlbum('Gorillaz','Plastic Beach','account-b');
 assert.notEqual(a.key,b.key);assert.notEqual(a.key,album.key);
 assert.equal(a.artist,b.artist);assert.equal(a.album,b.album);
});
test('same-album transition releases visual art and reuses cache only after actual end',async()=>{
 const blob=new Blob(['animation']),trace=[];
 const c=createMotionController({delay:0,read:async()=>{trace.push('cache');return {blob}},load:async()=>{trace.push('network');return blob},write:async()=>{},show:()=>trace.push('show'),hide:()=>trace.push('hide')});
 const state={visible:true,enabled:true,online:true};
 c.update(album,state);await pause();assert.equal(trace.filter(x=>x==='show').length,1);
 c.update(album,{...state,transitioning:true});assert.equal(trace.at(-1),'hide');
 await pause();c.update(album,{...state,transitioning:true});await pause();assert.equal(trace.filter(x=>x==='cache').length,1);
 c.update(album,state);await pause();assert.equal(trace.filter(x=>x==='show').length,2);assert.equal(trace.filter(x=>x==='cache').length,2);assert(!trace.includes('network'));c.stop();
});
test('transition aborts in-flight downloads, and checking the new track during a mix never searches',async()=>{
 let aborted=false,loaded=0,showed=0;let notifyStarted;
 const started=new Promise(r=>notifyStarted=r);
 const c=createMotionController({delay:0,read:async()=>null,load:async(a,{signal})=>{loaded++;notifyStarted();await new Promise(r=>signal.addEventListener('abort',()=>{aborted=true;r()},{once:true}));return new Blob(['stale'])},write:async()=>{},show:()=>showed++,hide:()=>{}});
 const state={visible:true,enabled:true,online:true};
 c.update(album,state);await started;c.update(motionAlbum('Gorillaz','Demon Days'),{...state,transitioning:true});
 await pause();assert(aborted);assert.equal(loaded,1);assert.equal(showed,0);c.stop();
});
test('visual replacement restores the original before freeing the video, with no decoder active during transition',async()=>{
 const classes=new Set(),trace=[],videos=[];
 let visual=null;
 class FakeVideo extends EventTarget {
  style={};setAttribute(){};removeAttribute(name){trace.push('remove-'+name)};
  play(){this.dispatchEvent(new Event('playing'));return Promise.resolve()}
  pause(){assert(!classes.has('motion-cover-playing'));trace.push('pause')}
  load(){trace.push('unload')}remove(){visual=null;trace.push('remove')}
 }
 const host={ownerDocument:{createElement:()=>{const v=new FakeVideo();videos.push(v);return v}},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},append:v=>{visual=v}};
 const c=mountMotionArtwork(host,{delay:0,read:async()=>({blob:new Blob(['visual'],{type:'video/mp4'})}),load:async()=>{throw Error('must use cache')}});
 const state={visible:true,enabled:true,online:false};
 c.update(album,state);await pause();
 assert(!classes.has('motion-cover-playing'),'still show original while fading');assert.equal(visual.style.opacity,'1');assert.match(visual.style.cssText,/transition:opacity 320ms/);const faded=new Event('transitionend');Object.defineProperty(faded,'propertyName',{value:'opacity'});visual.dispatchEvent(faded);assert(classes.has('motion-cover-playing'));assert.equal(visual,videos[0]);assert(visual.muted&&visual.playsInline&&visual.loop);
 c.update(album,{...state,transitioning:true});assert(!classes.has('motion-cover-playing'));assert.equal(visual,null);assert.deepEqual(trace,['pause','remove-src','unload','remove']);
 videos[0].dispatchEvent(new Event('playing'));assert(!classes.has('motion-cover-playing'));
 await pause();assert.equal(videos.length,1);
 c.update(album,state);await pause();assert.equal(videos.length,2);assert(!classes.has('motion-cover-playing'));c.stop();
});
test('cache miss honors network debounce and is canceled by a new transition',async()=>{
 let reads=0,loads=0;
 const c=createMotionController({delay:180,read:async()=>{reads++;return null},load:async()=>{loads++;return null},write:async()=>{},show:()=>{},hide:()=>{}});
 const state={visible:true,enabled:true,online:true};c.update(album,state);
 await pause(125);assert.equal(reads,1);assert.equal(loads,0);
 c.update(album,{...state,transitioning:true});await pause(100);assert.equal(loads,0);c.stop();
});

test('high-quality variant that exceeds budget falls back before fetching video data',async()=>{
 const urls=[],big=media.replaceAll('4.0','18.0'),fetcher=async(url)=>{urls.push(url);
  if(url.includes('artwork/search'))return new Response(JSON.stringify({...album,url:base}));
  if(url===base)return new Response(master);
  if(url.endsWith('big.m3u8'))return new Response(big);
  if(url.endsWith('small.m3u8'))return new Response(media);
  return new Response(url.endsWith('init.mp4')?init():fragment());
 };
 const result=await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher,withMetadata:true});
 assert.equal(result.quality,320*320);assert(result.blob.size);assert(urls[2].endsWith('big.m3u8'));assert(urls[3].endsWith('small.m3u8'));assert.equal(urls.length,7);
});
test('version refresh compares HLS manifest without downloading unchanged video',async()=>{
 let calls=0,changed=false;
 const fetcher=async url=>{calls++;if(url.includes('artwork/search'))return new Response(JSON.stringify({...album,url:base}));if(url===base)return new Response(master);if(url.endsWith('big.m3u8'))return new Response(changed?media.replace('second.m4s','new.m4s'):media);return new Response(url.endsWith('init.mp4')?init():fragment())};
 const first=await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher,withMetadata:true});assert(first.version);assert.equal(first.quality,640*640);
 calls=0;const second=await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher,withMetadata:true,previous:first});assert(second.unchanged);assert.equal(calls,3);
 changed=true;calls=0;const third=await fetchMotionArtwork(album,{signal:new AbortController().signal,fetcher,withMetadata:true,previous:first});assert.notEqual(third.version,first.version);assert.equal(calls,6);assert(third.blob.size);
});
test('outdated local asset displays immediately and is only replaced after successful refresh',async()=>{
 const old=new Blob(['old']),fresh=new Blob(['new']);let loads=0;const shown=[],saved=[];
 const c=createMotionController({delay:0,read:async()=>({blob:old,version:'v1',refresh:true}),load:async(a,opts)=>{loads++;assert.equal(opts.previous.version,'v1');return {blob:fresh,version:'v2',quality:640*640}},write:async(k,b,d)=>saved.push([b,d]),show:b=>shown.push(b),hide:()=>{}});
 c.update(album,{visible:true,enabled:true,online:true});await pause(30);assert.deepEqual(shown,[old,fresh]);assert.equal(loads,1);assert.equal(saved[0][1].version,'v2');c.stop();
});
test('no new provider result leaves existing local animation without deleting it',async()=>{
 const old=new Blob(['old']),shown=[],writes=[];
 const c=createMotionController({delay:0,read:async()=>({blob:old,version:'v1',refresh:true}),load:async()=>null,write:async(k,b,d)=>writes.push([b,d]),show:b=>shown.push(b),hide:()=>{}});
 c.update(album,{visible:true,enabled:true,online:true});await pause(30);assert.deepEqual(shown,[old]);assert.equal(writes[0][0],old);assert(writes[0][1].unchanged);c.stop();
});
