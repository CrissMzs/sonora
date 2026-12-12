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

import {createDeezerGenreJob,deezerGenreJob,deezerRetryAt,genreResumeDue,matchDeezerGenreAlbum} from '../js/genre-sync.js';
test('migration keeps verified Spotify rows, requeues missing, ignores former cooldown',()=>{const old=createGenreJob([{id:'a'},{id:'b'}]);old.cursor=2;old.tracks.a={source:'spotify-search',spotifyId:'a'.repeat(22),genres:['Rock']};old.quotaUntil=999999;const job=deezerGenreJob(old);assert.equal(job.cursor,1);assert.equal(job.tracks.a.genres[0],'Rock');assert.equal(job.retryAt,0);assert.equal(job.autoResume,true)});
test('Deezer album validates identities and returns actual album genres',()=>{const row={...t,album:'Real Album'},group=groupGenreAlbums([row])[0],album={id:'123',title:'Real Album',artists:['Artist'],genres:['Rock'],tracks:[{id:'456',title:'Song',artist:'Artist'}]};assert.equal(matchDeezerGenreAlbum(group,[row],album)[0].row.source,'deezer-album');assert.equal(matchDeezerGenreAlbum(group,[row],{...album,artists:['Other']}).length,0);assert.equal(matchDeezerGenreAlbum(group,[row],{...album,genres:[]})[0].row.read,1)});
test('retry schedule respects deadline and manual pause',()=>{const j=createDeezerGenreJob([t]);j.autoResume=true;j.retryAt=deezerRetryAt('10',1000);assert.equal(j.retryAt,11000);assert.equal(genreResumeDue(j,10999),false);assert.equal(genreResumeDue(j,11000),true);j.autoResume=false;assert.equal(genreResumeDue(j,12000),false)});

import {createImportGenreResolver} from '../js/genre-sync.js';
test('parallel uploads share one Deezer lookup per album',async()=>{
 const rows=[{...t,id:'1',album:'Real Album'},{...t,id:'2',title:'Second',album:'Real Album'}],album={id:'123',title:'Real Album',artists:['Artist'],genres:['Rock'],tracks:[{id:'456',title:'Song',artist:'Artist'},{id:'789',title:'Second',artist:'Artist'}]};let calls=0;
 const resolve=createImportGenreResolver({lookup:async()=>{calls++;return album},scope:()=>'account'});
 const results=await Promise.all(rows.map(resolve));assert.equal(calls,1);assert.equal(results[0].deezerTrackId,'456');assert.equal(results[1].deezerTrackId,'789');assert.equal((await resolve({...rows[0],title:'Wrong'})),null);assert.equal(calls,1);
});
test('metadata service failure does not stop uploads and respects cooldown',async()=>{
 let calls=0;const resolve=createImportGenreResolver({lookup:async()=>{calls++;throw Object.assign(Error('quota'),{status:429,retryAfter:'30'})},scope:()=>'account',now:()=>1000});
 assert.equal(await resolve(t),null);assert.equal(await resolve({...t,album:'Other'}),null);assert.equal(calls,1);
});

test('metadata scan skips only read 1 and saves available fields without inventing genres',()=>{assert.deepEqual(createDeezerGenreJob([{id:'a',read:1},{id:'b',read:0},{id:'c'}]).ids,['b','c']);const local={...t,album:'Real Album'},g=groupGenreAlbums([local])[0],r=matchDeezerGenreAlbum(g,[local],{id:'123',title:'Real Album',artists:['Artist'],genres:[],metadata:{year:2002,label:'Label'},tracks:[{id:'456',title:'Song',artist:'Artist',metadata:{bpm:123}}]})[0].row;assert.deepEqual(r.metadata,{year:2002,label:'Label',bpm:123});assert.equal(r.read,1);assert.deepEqual(r.genres,[]);assert.equal(r.metadata.energy,undefined)});

import {uploadGenreReference} from '../js/genre-sync.js';
test('uploads distinguish temporary failures from a confirmed no-match and reuse the whole album response',async()=>{let time=1000,calls=0;const rows=[{...t,id:'one',album:'Real Album'},{...t,id:'two',album:'Real Album',title:'Second'}],album={id:'123',title:'Real Album',artists:['Artist'],genres:['Rock'],metadata:{year:2001,label:'Label'},tracks:[{id:'456',title:'Song',artist:'Artist',metadata:{bpm:123}},{id:'789',title:'Second',artist:'Artist',metadata:{intensity:.6}}]};const resolve=createImportGenreResolver({scope:()=>'account',now:()=>time,deferFailures:true,lookup:async()=>{if(++calls===1)throw Object.assign(Error('quota'),{status:429,retryAfter:'1'});return album}});assert.equal(await resolve(rows[0]),undefined);assert.equal(await resolve(rows[1]),undefined);time+=2000;const result=await Promise.all(rows.map(resolve));assert.equal(calls,2);assert.equal(result[0].read,1);assert.equal(result[0].metadata.year,2001);assert.equal(result[0].metadata.bpm,123);assert.equal(result[1].metadata.intensity,.6);assert.equal(await resolve({...rows[0],title:'Unknown'}),null);const ref=uploadGenreReference({...rows[0],file:{bytes:5},cover:{},pcm:[1]});assert.equal(ref.file,undefined);assert.equal(ref.cover,undefined);assert.equal(ref.pcm,undefined);assert.equal(ref.album,'Real Album')});
