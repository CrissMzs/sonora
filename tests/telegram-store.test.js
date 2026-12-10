import test from 'node:test';import assert from 'node:assert/strict';
import {spotifyTrackId,freshResponses,audioInfo} from '../js/telegram-store.js';
const id='1234567890123456789012';
test('canonical Spotify track only',()=>{assert.equal(spotifyTrackId('https://open.spotify.com/intl-es/track/'+id+'?si=1'),id);assert.equal(spotifyTrackId('spotify:track:'+id),id);assert.equal(spotifyTrackId('https://evil.test/track/'+id),null);assert.equal(spotifyTrackId('https://open.spotify.com/playlist/'+id),null)});
test('only fresh incoming responses',()=>assert.deepEqual(freshResponses([{id:3,out:true},{id:2},{id:5},{id:4}],2).map(x=>x.id),[4,5]));
test('audio documents only',()=>{assert.equal(audioInfo({media:{document:{mimeType:'image/jpeg',size:12}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:0}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:120,attributes:[{fileName:'track.mp3'}]}}}).extension,'mp3')});
