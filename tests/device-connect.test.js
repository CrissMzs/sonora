import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDeviceControl} from '../js/device-control.js';

const ids=['a','b','c'].map(c=>c.repeat(8)+'-1111-4111-8111-'+c.repeat(12));
const song={id:'dddddddd-1111-4111-8111-dddddddddddd',duration:200};
const settle=async(predicate)=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,5))}assert.fail('transfer did not settle')};
test('third device requests a handoff; source stops before target begins',async()=>{
 const original=globalThis.fetch,log=[],registered=new Map();
 let state={device:ids[0],label:'Mac',state:{track:song.id,entry:'entry',position:42,duration:200,playing:true},commands:[],updated_ms:Date.now(),expires_ms:Date.now()+90000};
 const response=(device)=>({server_ms:Date.now(),devices:[...registered].map(([device,label])=>({device,label,expires_ms:Date.now()+45000})),session:{...state,commands:state.device===device?state.commands:[]}});
 globalThis.fetch=async(_url,opts)=>{
  const body=JSON.parse(opts.body),d=body.p_device,a=body.p_action;
  if(a!=='release'){assert.equal(body.p_command.connect_v,1);registered.set(d,body.p_label)}
  if(a==='transfer'){assert.equal(body.p_command.device,ids[0]);assert.equal(body.p_command.target,ids[1]);state.commands=[{id:'out',type:'transfer_out',track:song.id,at:Date.now()}]}
  if(a==='complete_transfer'){assert.equal(d,ids[0]);assert.ok(log.includes('pause:a'));assert.equal(body.p_state.position,42);assert.equal(body.p_state.playing,true);state={...state,device:ids[1],label:'iOS',state:{...body.p_state,playing:false},commands:[{id:'in',type:'handoff',track:song.id,position:42,playing:true,at:Date.now()}]}}
  if(a==='ack')state.commands=[];
  if(a==='publish'||a==='heartbeat')state.state=body.p_state;
  return {ok:true,json:async()=>structuredClone(response(d))};
 };
 const controllers=[];
 const make=(id,i)=>{
  const p={track:song,currentEntryId:'entry',position:42,duration:200,wantPlay:i===0,loading:false,audio:{paused:i!==0,ended:false},playing:i===0,
   pause(){this.wantPlay=false;this.audio.paused=true;this.playing=false;log.push('pause:'+id[0])},
   suspend(){this.pause()},
   restore(t,_q,pos){this.track=t;this.position=pos;this.wantPlay=false},
   async resume(){this.wantPlay=true;this.audio.paused=false;this.playing=true;log.push('play:'+id[0])},
   async load(t,_q,play,pos){this.restore(t,[],pos);if(play)await this.resume()}
  };
  const c=createDeviceControl({config:{supabaseUrl:'https://example.invalid',supabaseKey:'public'},account:()=>({id:'account'}),token:async()=> 'test',allowed:()=>true,player:p,track:()=>song,label:()=>['Mac','iOS','PWA'][i],id});
  controllers.push(c);return {c,p}
 };
 try{
  const a=make(ids[0],0),b=make(ids[1],1),c=make(ids[2],2);
  await a.c.sync();await b.c.sync();await c.c.sync();
  assert.equal(c.c.info().devices.length,3);
  await c.c.transfer(ids[1]);await a.c.sync();
  await settle(()=>state.device===ids[1]);
  b.c.setQueueTransfer(async(t,pos)=>{assert.equal(t.id,song.id);assert.equal(pos,42);b.p.position=pos;log.push('restore:b');return true});
  await b.c.sync();await settle(()=>b.p.wantPlay&&!state.commands.length);
  assert.equal(a.p.wantPlay,false);assert.equal(b.p.position,42);
  assert.ok(log.indexOf('pause:a')<log.indexOf('play:b'));assert.ok(log.indexOf('restore:b')<log.indexOf('play:b'));
 }finally{controllers.forEach(c=>c.releaseOnExit());globalThis.fetch=original}
});
test('presence excludes expired entries and refuses an unavailable destination',async()=>{
 const original=globalThis.fetch,now=Date.now();
 globalThis.fetch=async()=>({ok:true,json:async()=>({server_ms:now,devices:[{device:ids[0],label:'Mac',expires_ms:now+45000},{device:ids[1],label:'Old',expires_ms:now-1}],session:{device:ids[0],label:'Mac',state:{track:song.id,position:0,duration:200,playing:true},updated_ms:now,expires_ms:now+90000,commands:[]}})});
 const p={track:song,position:0,duration:200,loading:false,wantPlay:false,audio:{paused:true},pause(){},restore(){}};
 const c=createDeviceControl({config:{supabaseUrl:'https://example.invalid',supabaseKey:'public'},account:()=>({id:'account'}),token:async()=> 'test',allowed:()=>true,player:p,track:()=>song,label:()=> 'PWA',id:ids[2]});
 try{await c.sync();assert.deepEqual(c.info().devices.map(x=>x.device),[ids[0]]);await assert.rejects(c.transfer(ids[1]),/ya no está conectado/)}finally{c.releaseOnExit();globalThis.fetch=original}
});
