import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/player-132.css',import.meta.url),'utf8');
function setup(){
 const classes=new Set(),attrs=new Set(),button={hidden:true},media={matches:true,addEventListener(){}},events={},winEvents={};
 const sheet={hidden:false,classList:{contains:name=>classes.has(name)},hasAttribute:name=>attrs.has(name),querySelector:()=>button,addEventListener(){}};
 const art={addEventListener:(name,fn)=>{events[name]=fn}};
 const ctx=vm.createContext({state:{settings:{}},player:{track:{id:'song'},prepareVisualAudio(){ctx.prepared++}},playbackOrigin:{kind:'album'},momentPreview:null,connectionsPhase:'idle',connectionsSheet:sheet,matchMedia:()=>media,$:()=>art,window:{addEventListener:(name,fn)=>{winEvents[name]=fn}},document:{addEventListener(){}},MutationObserver:class {observe(){}},performance:{now:()=>0},prepared:0,entered:0,exited:0,enterConnections(){ctx.entered++;ctx.connectionsPhase='entering'},exitConnections(){ctx.exited++;ctx.connectionsPhase='idle'}});
 const from=app.indexOf('function connectionsEligible()'),to=app.indexOf('function connectionsReduced()',from);
 vm.runInContext(app.slice(from,to),ctx);
 const listenerStart=app.indexOf("{\n const art=$('#full-art-image');let hold=null,suppress=0;",to),listenerEnd=app.indexOf('\nlet momentPreview=',listenerStart);
 assert.ok(listenerStart>=0&&listenerEnd>listenerStart);
 vm.runInContext(app.slice(listenerStart,listenerEnd),ctx);
 const actionStart=app.indexOf("if(a==='connections-open')"),actionEnd=app.indexOf("if(a==='connections-exit')",actionStart);
 vm.runInContext('function open(a){'+app.slice(actionStart,actionEnd)+'}',ctx);
 return {ctx,classes,attrs,button,media,events,winEvents,sheet,sync:()=>vm.runInContext('syncConnectionsAccess()',ctx),open:()=>vm.runInContext("open('connections-open')",ctx)};
}
test('planet appears exclusively for the eligible expanded immersive portrait style',()=>{
 const h=setup();h.sync();assert.equal(h.button.hidden,false);
 h.ctx.state.settings.legacyPlayerDesign=true;h.sync();assert(h.button.hidden);h.ctx.state.settings.legacyPlayerDesign=false;
 h.media.matches=false;h.sync();assert(h.button.hidden);h.media.matches=true;
 for(const cls of ['car-active','now-compact','manual-flow','sheet-closing']){h.classes.add(cls);h.sync();assert(h.button.hidden,cls);h.classes.delete(cls)}
 for(const kind of ['flow','dj','moments']){h.ctx.playbackOrigin.kind=kind;h.sync();assert(h.button.hidden,kind)}h.ctx.playbackOrigin.kind='album';
 h.attrs.add('data-moment-period');h.sync();assert(h.button.hidden);h.attrs.clear();h.ctx.state.settings.noiseConnections=false;h.sync();assert(h.button.hidden);
 h.ctx.state.settings.noiseConnections=true;h.ctx.connectionsPhase='active';h.sync();assert(h.button.hidden);
 h.ctx.connectionsPhase='idle';h.sync();assert(!h.button.hidden);
});
test('immersive press-and-hold is disabled; the planet enters Connections once',()=>{
 const h=setup(),event={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:10,target:{closest:()=>null}};
 h.events.pointerdown(event);assert.equal(h.ctx.entered,0);
 h.open();assert.equal(h.ctx.prepared,1);assert.equal(h.ctx.entered,1);
 h.winEvents.pointerup(event);assert.equal(h.ctx.exited,0,'releasing the new button cannot cancel its entry');
 h.open();assert.equal(h.ctx.entered,1,'no duplicate entry');
});
test('legacy press-and-hold is unchanged and cannot use the immersive button',()=>{
 const h=setup();h.ctx.state.settings.legacyPlayerDesign=true;
 h.open();assert.equal(h.ctx.entered,0);
 const event={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:10,target:{closest:()=>null}};
 h.events.pointerdown(event);assert.equal(h.ctx.entered,1);h.winEvents.pointerup(event);assert.equal(h.ctx.exited,1);
});
test('planet precedes the optional store cloud and heart, with no duplicate compact button',()=>{
 assert.equal([...index.matchAll(/data-action="connections-open"/g)].length,1);
 assert.match(index,/<symbol id="i-planet"/);
 assert.match(index,/<div class="now-meta-actions"><button[^>]+data-action="connections-open"[^>]*>[\s\S]*?<\/button><button[^>]+data-action="transfer-store"[^>]*>[\s\S]*?<\/button><button[^>]+data-action="like-current"/);
 assert.match(css,/#now-playing \.now-connections\{display:none\}/);
 assert.match(css,/\.now-meta-actions>\.now-connections:not\(\[hidden\]\)\{display:grid/);
});
