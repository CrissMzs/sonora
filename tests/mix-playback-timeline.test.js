import test from 'node:test';
import assert from 'node:assert/strict';
import {Player} from '../js/player.js';
import {normalizeMix} from '../js/playlist-mix.js';
function fixture(){
 const p=Object.create(Player.prototype);
 p.track={id:'a',queueId:'a',duration:250};
 p.audio={getAttribute:()=>null,currentTime:10};
 p.currentEntryId='a';p.repeat=0;
 p.mixActive=()=>true;p.noiseKActive=()=>false;
 p.upcoming=()=>({id:'b',queueId:'b',duration:180});
 p.transitionFor=()=>normalizeMix({duration:6,outOffset:10,inOffset:4});
 p.seek=(t,options)=>{p.seekResult={t,options}};
 return p;
}
test('visible mix timeline ends at the saved start without changing source duration',()=>{
 const p=fixture();assert.equal(p.duration,250);assert.equal(p.timelineDuration,234);
 p.seekTimeline(234);assert.deepEqual(p.seekResult,{t:234,options:{mixBoundary:true}});
 p.seekTimeline(120);assert.equal(p.seekResult.options.mixBoundary,false);
 p.repeat=2;assert.equal(p.timelineDuration,250);
 p.repeat=0;p.mixActive=()=>false;assert.equal(p.timelineDuration,250);
});
test('a prepared pair survives pause and seek but an active mix remains cancellable',()=>{
 const p=fixture();p.queue=[p.track,p.upcoming()];p.index=0;p.nextIndex=()=>1;p.generation=3;
 p.fadePending={mix:normalizeMix({}),generation:3,from:p.audio,track:p.queue[1]};
 assert.equal(p.preservePreparedMix(),true);
 p.fadePending.starting=true;assert.equal(p.preservePreparedMix(),false);
});
