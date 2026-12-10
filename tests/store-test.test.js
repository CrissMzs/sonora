import test from 'node:test';import assert from 'node:assert/strict';
import {spotifyTrackId,getStoreAudio} from '../js/store-test.js';
const id='1234567890123456789012';
test('only canonical Spotify track links and URIs',()=>{
 assert.equal(spotifyTrackId('https://open.spotify.com/intl-es/track/'+id+'?si=abc'),id);
 assert.equal(spotifyTrackId('spotify:track:'+id),id);
 for(const x of ['https://open.spotify.com/playlist/'+id,'https://evil.test/track/'+id,'https://open.spotify.com@evil.test/track/'+id,'http://open.spotify.com/track/'+id,'https://open.spotify.com/track/short'])assert.equal(spotifyTrackId(x),null);
});
test('requests one authenticated track and returns the actual MP3 bytes',async()=>{
 const blob=await getStoreAudio({workerUrl:'https://example.test',id,token:'test',request:async(u,opts)=>{
  assert.equal(u.pathname,'/store-test');assert.equal(u.searchParams.get('id'),id);assert.equal(opts.headers.Authorization,'Bearer test');
  return new Response(new Uint8Array([73,68,51,4]),{headers:{'Content-Type':'audio/mpeg'}});
 }});
 assert.equal(blob.size,4);assert.equal(blob.type,'audio/mpeg');
});
test('rejects HTTP errors, incorrect content type, and oversize responses',async()=>{
 for(const response of [new Response('not configured',{status:503}),new Response('{}',{headers:{'Content-Type':'application/json'}}),new Response('x',{headers:{'Content-Type':'audio/mpeg','Content-Length':String(26*1024*1024)}})])
  await assert.rejects(getStoreAudio({workerUrl:'https://example.test',id,token:'test',request:async()=>response}));
});
