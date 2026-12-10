import test from 'node:test';
import assert from 'node:assert/strict';
import {uniquePlaylistTracks,playlistSegment} from '../js/spotify-store.js';
const track=(i,name='Song '+i)=>({id:String(i).padStart(22,'0'),type:'track',name,artists:[{name:'Artist'}]});
test('segments fill 999 new recordings after excluding existing tracks and duplicates',()=>{
 const list=Array.from({length:2002},(_,i)=>({track:track(i)}));
 list.splice(2,0,{track:track(4000,'Song 1 - Remastered')});
 const fresh=[{id:'local',title:'Song 0',artist:'Artist'}];
 const unique=uniquePlaylistTracks(list,fresh);
 assert.equal(unique.length,2001);
 const a=playlistSegment(unique,[]),b=playlistSegment(a.remaining,[]);
 assert.equal(a.segment.length,999);assert.equal(b.segment.length,999);assert.equal(b.remaining.length,3);
 assert.equal(new Set([...a.segment,...b.segment,...b.remaining].map(t=>t.id)).size,2001);
});

test('replenishes a segment when new catalog matches appear',()=>{
 const tracks=uniquePlaylistTracks(Array.from({length:1200},(_,i)=>({track:track(i)})));
 const first=playlistSegment(tracks);const catalog=[{id:'local',title:'Song 12',artist:'Artist'}];
 const refill=playlistSegment([...first.segment,...first.remaining],catalog);
 assert.equal(refill.segment.length,999);assert.equal(refill.remaining.length,200);assert.equal(refill.segment.some(t=>t.name==='Song 12'),false);
});
