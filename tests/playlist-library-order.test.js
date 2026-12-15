import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedPlaylists,playlistOrder,markPlaylistPlayed,togglePlaylistPin,normalizePlaylistPins,mergePlaylistOrder} from '../js/playlist-library-order.js';
const rows=()=>['a','b','c','d','e','f'].map(id=>({id,name:id,tracks:[]}));
test('four pins stay above recently heard unpinned playlists',()=>{
 const p=rows();markPlaylistPlayed(p,'e',10);markPlaylistPlayed(p,'a',11);assert.deepEqual(orderedPlaylists(p).map(x=>x.id),['a','e','b','c','d','f']);
 for(const [i,id] of ['b','c','d','f'].entries())assert.equal(togglePlaylistPin(p,id,20+i),'pinned');
 assert.equal(togglePlaylistPin(p,'e',25),'limit');markPlaylistPlayed(p,'e',26);
 assert.deepEqual(orderedPlaylists(p).map(x=>x.id),['f','d','c','b','e','a']);
 assert.equal(togglePlaylistPin(p,'f',27),'unpinned');assert.equal(togglePlaylistPin(p,'e',28),'pinned');
 assert.deepEqual(orderedPlaylists(p).map(x=>x.id),['e','d','c','b','a','f']);
});
test('concurrent pin and recency updates merge independently, with unpin winning a tie',()=>{
 const a={libraryOrder:{playedAt:100,pinAt:20,pinned:true}},b={libraryOrder:{playedAt:90,pinAt:30,pinned:false}};
 assert.deepEqual(mergePlaylistOrder(a,b),{playedAt:100,pinAt:30,pinned:false});
 assert.equal(mergePlaylistOrder(a,{libraryOrder:{pinAt:20,pinned:false}}).pinned,false);
});
test('offline devices pinning independently converge to four newest pins',()=>{
 const p=rows().map((x,i)=>({...x,libraryOrder:{pinAt:i+1,pinned:true,playedAt:0}}));
 const q=normalizePlaylistPins(p);assert.equal(q.filter(x=>playlistOrder(x).pinned).length,4);
 assert.deepEqual(orderedPlaylists(q).slice(0,4).map(x=>x.id),['f','e','d','c']);
 assert.deepEqual(normalizePlaylistPins([...q].reverse()).filter(x=>playlistOrder(x).pinned).map(x=>x.id).sort(),['c','d','e','f']);
});
