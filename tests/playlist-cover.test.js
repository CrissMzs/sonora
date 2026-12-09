import test from 'node:test';import assert from 'node:assert/strict';import {validPlaylistCover,spotifyCoverSource,spotifyCoverURL,saveSpotifyCoverImage} from '../js/playlist-cover.js';import {encodePlaylistCode,decodePlaylistCode} from '../js/playlist-code.js';
test('personal covers remain portable and old codes remain compatible',()=>{const cover='data:image/jpeg;base64,/9j/AA==',p={name:'List',description:'',tracks:['a'],cover};assert.equal(validPlaylistCover(cover),true);assert.deepEqual(decodePlaylistCode(encodePlaylistCode(p)),p);assert.deepEqual(decodePlaylistCode(encodePlaylistCode({name:'Old',tracks:[]})),{name:'Old',description:'',tracks:[]});assert.equal(validPlaylistCover('data:image/svg+xml;base64,AA=='),false)});
test('Spotify sources are restricted and expire safely',()=>{const id='1234567890123456789012',url='https://i.scdn.co/image/abc';assert.equal(spotifyCoverURL('https://evil.test/image/a'),'');assert.equal(spotifyCoverSource({id,url,expires:100},99).url,url);assert.equal(spotifyCoverSource({id,url,expires:100},100).url,'')});

test('permitted cover is stored as bytes and survives URL expiry; uses proxy only on failure',async()=>{
 const url='https://i.scdn.co/image/example',cover='data:image/jpeg;base64,/9j/AA==',blob={type:'image/jpeg',size:4};
 let proxyCalls=0;const prepare=async(value,opts)=>{assert.equal(value,blob);assert.equal(opts.preserveAspect,true);return cover};
 const saved=await saveSpotifyCoverImage(url,{fetchImage:async()=>({ok:true,headers:{get:()=>null},blob:async()=>blob}),proxy:async()=>{proxyCalls++;return blob},prepare});
 assert.equal(saved,cover);assert.equal(proxyCalls,0);
 assert.equal(await saveSpotifyCoverImage(url,{fetchImage:async()=>{throw Error('CORS')},proxy:async()=>{proxyCalls++;return blob},prepare}),cover);
 assert.equal(proxyCalls,1);
 assert.equal(decodePlaylistCode(encodePlaylistCode({name:'List',tracks:[],cover:saved})).cover,cover);
 await assert.rejects(()=>saveSpotifyCoverImage('https://example.com/image',{fetchImage:async()=>{throw Error('must not request')}}));
});
