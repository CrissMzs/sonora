import test from 'node:test';import assert from 'node:assert/strict';
import {noiseSelection} from '../js/music-discovery.js';
import {iosFadeLead,iosFadeEstimate,iosFadeWindow} from '../js/audio-preferences.js';
test('Selection prioritizes the searched artist and avoids duplicates',()=>{
 const songs=[...Array.from({length:45},(_,i)=>({id:'a'+i,artist:'Alpha',artists:i<5?['Alpha','Beta']:['Alpha'],genres:['pop']})),...Array.from({length:30},(_,i)=>({id:'b'+i,artist:'Beta',artists:['Beta'],genres:['pop']})),{id:'c',artist:'Gamma',artists:['Gamma'],genres:['rock']}];
 const rows=noiseSelection(songs,'Alpha',{favorites:['c'],random:()=>.5});
 assert.equal(rows.length,50);assert.equal(new Set(rows.map(t=>t.id)).size,50);assert.ok(rows.filter(t=>t.artists.includes('Alpha')).length>=35);assert.equal(rows[0].artist,'Alpha');assert.deepEqual(noiseSelection(songs,'Unknown'),[]);
});
test('iOS handoff estimate is bounded and both ramps share the remaining window',()=>{
 assert.equal(iosFadeLead(3,.2),.75);assert.ok(Math.abs(iosFadeEstimate(.3,.6)-.39)<1e-8);const w=iosFadeWindow(10,4.3,10.3,4);assert.equal(w.end,14.3);assert.equal(w.remaining,4);assert.equal(iosFadeWindow(10,4,15,4).remaining,0);
});
