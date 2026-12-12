import test from 'node:test';
import assert from 'node:assert/strict';
import {groupGenreAlbums,albumGenreSearchPath,matchGenreAlbum,createSpotifyArtistGenreResolver,resolveGenreAlbum,matchGenreTrack,genreSearchPath,createGenreJob,spotifyGenreJob,resolveTrackGenre,sameGenres,retryAfterMs} from '../js/genre-sync.js';
import {validRelease} from '../js/update-notice.js';
const t={id:'x',title:'Song',artists:['Artist'],album:'Wrong album',duration:180},match={id:'a'.repeat(22),name:'Song',artists:[{id:'b'.repeat(22),name:'Artist'}],album:{name:'Different album'},duration_ms:180000};
test('match ignores album, rejects wrong artist',()=>{assert.equal(matchGenreTrack(t,[{...match,artists:[{name:'Other'}]},match]),match);assert.ok(!genreSearchPath(t).includes('album'));assert.equal(matchGenreTrack(t,[{...match,name:'Song (Live)'}]),null)});
test('Spotify-only fallback verifies the exact recording via genre filter',async()=>{const cache={},hints={},calls=[];const get=async path=>{calls.push(path);if(path.startsWith('/artists/'))return {};if(!path.includes('genre'))return {tracks:{items:[match]}};if(path.includes('genre%3A%22rock%22'))return {tracks:{items:[match]}};return {tracks:{items:[{...match,id:'c'.repeat(22)}]}}};const row=await resolveTrackGenre(t,{get,cache,hints});assert.equal(row.source,'spotify-search');assert.deepEqual(row.genres,['rock']);assert.ok(calls.every(x=>x.startsWith('/search?')||x.startsWith('/artists/')));assert.deepEqual(hints['b'.repeat(22)],['rock'])});
test('no confirmed genre means no entry; incompatible old jobs cannot publish',async()=>{const get=async path=>path.startsWith('/artists/')?{}:path.includes('genre')?{tracks:{items:[]}}:{tracks:{items:[match]}};assert.equal(await resolveTrackGenre(t,{get}),null);assert.equal(spotifyGenreJob({schema:1,tracks:{x:{source:'itunes-track'}}}),null);assert.ok(spotifyGenreJob(createGenreJob([t])))});
test('job unique ids and genre equivalence',()=>{assert.equal(createGenreJob([t,t]).ids.length,1);assert.ok(sameGenres(['ROCK','Pop'],['pop','rock']));assert.equal(retryAfterMs('30'),30000)});
test('legacy release with five notes no longer disables updater',()=>assert.ok(validRelease({version:'3.20.0',changes:Array(5).fill('Cambio')})));

test('album grouping, one lookup per artist and one album detail for multiple songs',async()=>{
 const rows=[{...t,id:'1',album:'Real Album'},{...t,id:'2',title:'Second',album:'Real Album'}],groups=groupGenreAlbums(rows);
 assert.equal(groups.length,1);assert.equal(groupGenreAlbums([...rows,{...t,id:'3',album:'Sencillos'},{...t,id:'4',album:'Sencillos'}]).length,3);
 const album={id:'d'.repeat(22),name:'Real Album',artists:[{name:'Artist'}]},second={...match,id:'e'.repeat(22),name:'Second'};
 const calls=[];const get=async p=>{calls.push(p);if(p.startsWith('/search?'))return {albums:{items:[album]}};if(p.startsWith('/albums/'))return {...album,tracks:{items:[match,second]}};return {genres:['Rock']}};
 const resolve=createSpotifyArtistGenreResolver(get,{});const result=await resolveGenreAlbum(groups[0],rows,{get,artistGenre:resolve});
 assert.equal(result.length,2);assert.equal(calls.length,3);assert.deepEqual(result.map(x=>x.row.genres),[['Rock'],['Rock']]);
 await Promise.all([resolve(match.artists[0]),resolve(match.artists[0])]);assert.equal(calls.length,3);
});
