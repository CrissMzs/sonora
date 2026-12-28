import test from 'node:test';import assert from 'node:assert/strict';import {snapshotQueue,restoreQueue,alignQueue,queueRows,validQueue,createQueueSync} from '../js/queue-sync.js';
const a='10000000-0000-0000-0000-000000000001',b='10000000-0000-0000-0000-000000000002';
test('shuffle preserves actual order and repeated tracks',()=>{const rows=[{id:a,queueId:'one'},{id:a,queueId:'two'},{id:b,queueId:'three'}];const p={queue:rows,index:1,track:rows[1],shuffle:true,shuffleHistory:['three'],upcomingTracks:()=>[rows[0]],repeat:1,position:12};const s=snapshotQueue(p);assert.deepEqual(s.track_ids,[b,a,a]);assert.equal(s.index,1);assert.equal(s.repeat,'all');assert.ok(validQueue(s));assert.deepEqual(queueRows(s,id=>({id})).upcoming.map(t=>t.id),[a]);assert.equal(alignQueue(s,a,50).index,1);let restored;assert.ok(restoreQueue({entry:t=>({...t,queueId:Math.random().toString()}),restore:(...args)=>restored=args},id=>({id}),s));assert.equal(restored[5],restored[1][1].queueId);assert.deepEqual(restored[4],[restored[1][2].queueId]);assert.equal(restoreQueue({entry:t=>t},id=>id===b?null:{id},s),false);});
test('local current is not uploaded',()=>assert.equal(snapshotQueue({queue:[],index:-1,track:{id:'local:1'}}),null));

test('new local order written on restart; Share guest never writes account or room',async()=>{
 const original=globalThis.fetch,requests=[],remote={track_ids:[a,b],index:0,position:2,shuffle:false,repeat:'off'};
 let room=null,host=false,seq=0,uid=a;const tracks=new Map([[a,{id:a,duration:90}],[b,{id:b,duration:90}]]);
 const player={queue:[{id:b,queueId:'b'},{id:a,queueId:'a'}],index:0,position:10,shuffle:false,repeat:0,wantPlay:false,upcomingTracks(){return this.queue.slice(this.index+1)},entry(t){return {...t,queueId:String(++seq)}},restore(t,rows,pos,quality,plan,entry){this.track=t;this.queue=rows;this.index=rows.findIndex(x=>x.queueId===entry);this.position=pos}};
 player.track=player.queue[0];
 globalThis.fetch=async(_url,init)=>{const body=JSON.parse(init.body);requests.push(body);return {ok:true,json:async()=>({revision:1,writer:a,updated_ms:100,state:body.p_state||remote})}};
 try{const sync=createQueueSync({config:{supabaseUrl:'https://example.invalid',supabaseKey:'test'},account:()=>({id:uid}),token:async()=>'',allowed:()=>true,player,track:id=>tracks.get(id),device:{id:b,ready:()=>true,info:()=>({remote:false})},share:()=>({room,host}),getOrigin:()=>null,getUpdatedMS:()=>200});await sync.tick();assert.equal(requests.length,2);assert.deepEqual(requests[1].p_state.track_ids,[b,a]);requests.length=0;room={id:a};await sync.tick();assert.equal(requests.length,1);assert.equal(requests[0].p_room,a);assert.equal(requests[0].p_state,null);assert.equal(player.noiseRemoteQueue.rows.current.id,a);}
 finally{globalThis.fetch=original}
});
