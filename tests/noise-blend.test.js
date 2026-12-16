import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blendCandidates} from '../js/noise-blend.js';
import {setPlaylistVisibility,mergePlaylistVisibility} from '../js/playlist-visibility.js';

const today=new Date().toISOString().slice(0,10);
const pool=[
 {id:'one',artist:'Artist A',title:'One',genres:['rock']},
 {id:'two',artist:'Artist B',title:'Two',genres:['soul']},
 {id:'skip',artist:'Artist C',title:'Skip',genres:['classical']},
 {id:'hidden',artist:'Artist A',title:'Hidden',genres:['rock'],visible:false}
];
test('Blend uses real ADN signals, ignores hidden tracks and strongly skipped songs',()=>{
 const stats=[{id:'one',day:today,completed:4},{id:'skip',day:today,skipped:12}];
 const ranked=blendCandidates(pool,stats,['two','hidden']);
 assert(ranked.includes('one'));assert(ranked.includes('two'));assert(!ranked.includes('skip'));assert(!ranked.includes('hidden'));
 assert.equal(ranked.length,new Set(ranked).size);
});
test('no invented candidates for an empty or entirely negative DNA',()=>{
 assert.deepEqual(blendCandidates(pool,[],[]),[]);
 assert.deepEqual(blendCandidates(pool,[{id:'skip',day:today,skipped:4}],[]),[]);
});
test('old listening statistics remain a fallback and output only bounded IDs',()=>{
 assert.deepEqual(blendCandidates(pool,[{id:'one',day:today,seconds:180,plays:4}],[],1),['one']);
 const tracks=Array.from({length:20},(_,i)=>({id:'id'+i,artist:'Same',title:'Title'}));
 assert.equal(blendCandidates(tracks,[],tracks.map(t=>t.id)).length,5);
});
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const sql=readFileSync(new URL('../cloud/playlist-blend-r2-adn.sql',import.meta.url),'utf8');
test('only chat initiates Blend and pair merge requires both consents',()=>{
 assert.equal((app.match(/data-action="blend-open"/g)||[]).length,1);
 assert.match(app,/function openChatBlend\(peer\)\{\s*if\(route!=='chat:'\+peer/);
 assert.match(sql,/if not \(pair\.consent_a and pair\.consent_b\)/);
 assert.match(sql,/tracks=result,candidates_a=null,candidates_b=null/);
});
test('existing playlists default private and only public playlists appear in own profile',()=>{
 assert.match(app,/const visible=p\.isPublic===true/);
 assert.match(app,/state\.playlists\.filter\(p=>p\.isPublic===true\)/);
 assert.match(app,/isPublic:false/);
});

test('stale offline edits never reopen a newer private playlist',()=>{
 const old=setPlaylistVisibility({id:'p',name:'Original'},true,100);
 const current=setPlaylistVisibility({...old},false,200);
 const merged=mergePlaylistVisibility(current,{...old,name:'Edited offline'});
 assert.equal(merged.name,'Edited offline');assert.equal(merged.isPublic,false);assert.equal(merged.visibilityUpdatedAt,200);
 assert.equal(mergePlaylistVisibility(current,setPlaylistVisibility({...current},true,300)).isPublic,true);
});
