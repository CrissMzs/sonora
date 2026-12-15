import test from 'node:test';
import assert from 'node:assert/strict';
import {motionAlbum,motionVariant,motionSegments,videoOnlyInit,fetchMotionArtwork,createMotionController,MOTION_MAX_BYTES} from '../js/animated-artwork.js';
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
test('lowest-resolution compatible visual-only AVC variant',()=>{
 assert.equal(motionVariant(master,base),'https://mvod.itunes.apple.com/art/small.m3u8');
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
test('fetch public API -> manifest -> smallest fragments, no cookies or credentials',async()=>{
 const urls=[],fetcher=async(url,options)=>{urls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.priority,'low');
  if(url.includes('artwork/search'))return new Response(JSON.stringify({artist:album.artist,album:album.album,url:base}));
  if(url===base)return new Response(master);
  if(url.endsWith('small.m3u8'))return new Response(media);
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
