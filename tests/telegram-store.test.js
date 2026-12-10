import test from 'node:test';import assert from 'node:assert/strict';
import {spotifyTrackId,freshResponses,audioInfo,resolvedBotUser,resolveStorePeer} from '../js/telegram-store.js';
const id='1234567890123456789012';
test('canonical Spotify track only',()=>{assert.equal(spotifyTrackId('https://open.spotify.com/intl-es/track/'+id+'?si=1'),id);assert.equal(spotifyTrackId('spotify:track:'+id),id);assert.equal(spotifyTrackId('https://evil.test/track/'+id),null);assert.equal(spotifyTrackId('https://open.spotify.com/playlist/'+id),null)});
test('only fresh incoming responses',()=>assert.deepEqual(freshResponses([{id:3,out:true},{id:2},{id:5},{id:4}],2).map(x=>x.id),[4,5]));
test('audio documents only',()=>{assert.equal(audioInfo({media:{document:{mimeType:'image/jpeg',size:12}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:0}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:120,attributes:[{fileName:'track.mp3'}]}}}).extension,'mp3')});

test('accepts a bot resolved by exact alias even if its primary username differs',async()=>{
 const user={id:123n,accessHash:456n,bot:true,username:'otherPrimary',usernames:[{username:'DeezLoadApp',active:true}]};
 class ResolveUsername{constructor(args){Object.assign(this,args)}}
 class InputPeerUser{constructor(args){Object.assign(this,args)}}
 const res=await resolveStorePeer({invoke:async req=>{assert.equal(req.username,'deezloadapp');return {peer:{userId:123n},users:[{id:2n,bot:false},user]}}},{contacts:{ResolveUsername},InputPeerUser});
 assert.equal(res.peer.userId,123n);assert.equal(res.peer.accessHash,456n);
});
test('rejects channels, wrong peer IDs, non-bots and missing access hashes',()=>{
 for(const res of [{peer:{channelId:1n},users:[]},{peer:{userId:1n},users:[{id:2n,bot:true,accessHash:1n}]},{peer:{userId:1n},users:[{id:1n,bot:false,accessHash:1n}]},{peer:{userId:1n},users:[{id:1n,bot:true}]}])assert.throws(()=>resolvedBotUser(res));
});
