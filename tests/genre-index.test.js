import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const worker=readFileSync(new URL('../cloud/worker.js',import.meta.url),'utf8');
const start=worker.indexOf("const GENRE_KEY="),end=worker.indexOf("export default",start);
const {mergeGenreIndex,genreRecord}=new Function('enc','validId',worker.slice(start,end)+';return {mergeGenreIndex,genreRecord}')(new TextEncoder(),()=>true);
function fakeBucket(){let value=null,writes=0,revision=0,conflict=true;return {get:async()=>value?{size:value.length,etag:String(revision),json:async()=>JSON.parse(value)}:null,put:async(key,v,{onlyIf})=>{if(conflict){conflict=false;return null}if(value&&onlyIf.etagMatches!==String(revision))return null;value=v;revision++;writes++;return {etag:String(revision)}},read:()=>JSON.parse(value),writes:()=>writes}}
const row=genreRecord({genres:['Rock'],source:'deezer-album',deezerAlbumId:'1',deezerTrackId:'2'});
test('one index merges batches and retries an ETag conflict without losing other genres',async()=>{const b=fakeBucket();await mergeGenreIndex(b,[['a',row],['b',row]]);await mergeGenreIndex(b,[['c',row]]);assert.equal(b.read().track_count,3);assert.equal(b.writes(),2);await mergeGenreIndex(b,[['a',{...row,genres:['Pop']}]],{onlyMissing:true});assert.deepEqual(b.read().tracks.a.genres,['Rock']);assert.equal(b.writes(),2)});
test('pending row remains in same index and is activated or removed',async()=>{const b=fakeBucket();await mergeGenreIndex(b,[['a',genreRecord(row,true)]]);assert.equal(b.read().tracks.a.pending,true);await mergeGenreIndex(b,[],{activate:['a']});assert.equal(b.read().tracks.a.pending,undefined);await mergeGenreIndex(b,[],{remove:['a']});assert.equal(b.read().track_count,0)});
test('new import uses batch index rather than audio metadata',()=>{const importer=readFileSync(new URL('../js/import-queue.js',import.meta.url),'utf8');assert.ok(importer.includes('await indexGenre(track,genreData)'));assert.ok(!importer.includes('...genreData'));assert.ok(worker.includes("if(!row.pending){compact[id]"));assert.ok(!worker.includes('Object.assign(track,next)'))});

test('metadata-only entries and read flag survive the existing R2 index',async()=>{const b=fakeBucket(),r=genreRecord({genres:[],read:1,source:'deezer-album',deezerAlbumId:'1',deezerTrackId:'2',metadata:{year:2004,intensity:0.3}});await mergeGenreIndex(b,[['a',r]]);assert.equal(b.read().tracks.a.read,1);assert.equal(b.read().tracks.a.metadata.year,2004);assert.equal(b.read().tracks.a.metadata.intensity,0.3);assert.deepEqual(b.read().tracks.a.genres,[])});
