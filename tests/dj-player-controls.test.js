import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('js/app.js');
test('car controls follow playback origin and never become duplicate DJ buttons',()=>{
 const fn=source.slice(source.indexOf('function paintDJPlayer()'),source.indexOf('const djReducedMotion='));
 const node=()=>({hidden:false,disabled:false,firstElementChild:{},classList:{toggle(){}},setAttribute(){}});
 const car=node(),shuffle=node(),repeat=node();
 const selectors={'#share-invite-button':null,'#car-dj-button':car};
 const collections={'#car-shuffle-button,#car-repeat-button':[shuffle,repeat],'[data-action="shuffle"]:not([data-car-transport]),[data-dj-player]:not([data-car-dj])':[],'[data-action="repeat"]':[repeat]};
 const body=node(),player={track:{}};
 const paint=new Function('$','$$','document','player','dj','djPhase','djTooltipSpeaking','djMark',fn+';return origin=>{playbackOrigin=origin;paintDJPlayer()};'.replace('return origin','let playbackOrigin;return origin'))(s=>selectors[s],s=>collections[s],{body},player,{},()=>'',false,()=>'<svg/>');
 for(const kind of ['playlist','flow','dj','album','dj','all']){paint({kind});const active=kind==='dj';assert.equal(car.hidden,!active);assert.equal(car.disabled,!active);for(const b of [shuffle,repeat]){assert.equal(b.hidden,active);assert.equal(b.disabled,active)}}
 player.track=null;paint({kind:'dj'});assert.equal(car.hidden,true);assert.equal(shuffle.hidden,false);
 const html=read('index.html');assert.match(html,/id="car-dj-button"[^>]* hidden disabled/);assert.match(html,/id="car-shuffle-button"[^>]*data-action="shuffle"/);assert.match(html,/id="car-repeat-button"[^>]*data-action="repeat"/);
 assert.match(source,/paintDJPlayer\(\);for\(const b of \$\$\('\[data-action="shuffle"\]'\)\)/);
});
