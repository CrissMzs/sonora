import test from 'node:test';
import assert from 'node:assert/strict';
import {matchGenreTrack,genreSearchPath,createGenreJob,resolveTrackGenre,sameGenres,retryAfterMs} from '../js/genre-sync.js';
import {validRelease} from '../js/update-notice.js';
const t={id:'x',title:'Song',artists:['Artist'],album:'Wrong album',duration:180},match={id:'a'.repeat(22),name:'Song',artists:[{id:'b'.repeat(22),name:'Artist'}],album:{name:'Different album'},duration_ms:180000};
test('match ignores album, rejects wrong artist',()=>{assert.equal(matchGenreTrack(t,[{...match,artists:[{name:'Other'}]},match]),match);assert.ok(!genreSearchPath(t).includes('album'));assert.equal(matchGenreTrack(t,[{...match,name:'Song (Live)'}]),null)});
test('fallback uses track genre only after Spotify identity confirmed',async()=>{const cache={};let lookups=0;const get=async path=>path.startsWith('/search')?{tracks:{items:[match]}}:{};const row=await resolveTrackGenre(t,{get,cache,lookup:async()=>{lookups++;return {genres:['Rock'],itunesId:'123'}}});assert.equal(row.source,'itunes-track');assert.deepEqual(row.genres,['Rock']);assert.equal(lookups,1)});
test('job unique ids and genre equivalence',()=>{assert.equal(createGenreJob([t,t]).ids.length,1);assert.ok(sameGenres(['ROCK','Pop'],['pop','rock']));assert.equal(retryAfterMs('30'),30000)});
test('legacy release with five notes no longer disables updater',()=>assert.ok(validRelease({version:'3.20.0',changes:Array(5).fill('Cambio')})));
