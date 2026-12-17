import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChatStore} from '../js/social-chat.js';
import {createChatViewport} from '../js/chat-viewport.js';
const uid='11111111-1111-1111-1111-111111111111',peer='22222222-2222-2222-2222-222222222222',other='33333333-3333-3333-3333-333333333333';
const id=n=>'aaaaaaaa-aaaa-aaaa-aaaa-'+String(n).padStart(12,'0');
const msg=(n,from=peer,to=uid)=>({id:id(n),ts:n,from,to,text:'Mensaje '+n,ref:''});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
let count=100;
function fixture(overrides={}){
 let scope=uid,online=true,now=100000;
 const chat=createChatStore({scope:()=>scope,account:()=>uid,allowed:()=>online,friend:p=>[peer,other].includes(p),history:async()=>({messages:[]}),send:async(to,m)=>({message:{...m,from:uid,to}}),makeId:()=>id(++count),now:()=>now,...overrides});
 return {chat,scope:v=>scope=v,online:v=>online=v,tick:()=>now+=1000}
}
test('opening, leaving and promptly reopening joins the in-flight history',async()=>{
 const d=deferred();let requests=0;
 const {chat}=fixture({history:()=>{requests++;return d.promise}});
 chat.route(peer);const result=chat.load(peer);chat.route(null);chat.route(peer);
 d.resolve({messages:[msg(1)]});assert.equal(await result,true);assert.equal(requests,1);assert.equal(chat.info(peer).rows.length,1);assert.equal(chat.info(peer).loading,false)
});
test('timeout releases the history request even if the transport never settles',async()=>{
 let calls=0;const {chat}=fixture({timeout:12,history:()=>++calls===1?new Promise(()=>{}):Promise.resolve({messages:[msg(2)]})});
 assert.equal(await chat.load(peer),false);assert.match(chat.info(peer).error,/tardó/);assert.equal(chat.info(peer).loading,false);
 assert.equal(await chat.load(peer),true);assert.equal(chat.info(peer).rows[0].id,id(2))
});
test('reconnect recovers missed pages and keeps earlier pagination cursor',async()=>{
 let phase=0;const requests=[];
 const {chat}=fixture({history:async(_,cursor)=>{requests.push(cursor);if(phase===0)return cursor?{messages:[msg(1)],cursor:'older'}:{messages:[msg(2),msg(3)],cursor:'page2'};return cursor==='gap'?{messages:[msg(3),msg(4)],cursor:'page2'}:{messages:[msg(5),msg(6)],cursor:'gap'}}});
 chat.route(peer);await chat.load(peer);await chat.load(peer,true);assert.equal(chat.info(peer).cursor,'older');
 phase=1;chat.connection(true);await chat.load(peer);
 assert.deepEqual(chat.info(peer).rows.map(m=>m.ts),[1,2,3,4,5,6]);assert.equal(chat.info(peer).cursor,'older');assert.deepEqual(requests,[null,'page2',null,'gap'])
});
test('reconnection while fetching older messages schedules reconciliation',async()=>{
 let requests=[];const d=deferred();
 const {chat}=fixture({history:async(_,cursor)=>{requests.push(cursor);return cursor?d.promise:{messages:[msg(3)],cursor:'older'}}});
 chat.route(peer);await chat.load(peer);const older=chat.load(peer,true);chat.connection(true);
 d.resolve({messages:[msg(2)],cursor:null});await older;await chat.load(peer);
 assert.deepEqual(requests,[null,'older',null]);assert.equal(chat.info(peer).cursor,null)
});
test('draft survives navigation and sending does not delete newly typed text',async()=>{
 const d=deferred();let payload;
 const {chat}=fixture({send:(_,m)=>{payload=m;return d.promise}});
 chat.setText(peer,'Borrador');chat.route(peer);chat.route(other);assert.equal(chat.text(peer),'Borrador');assert.equal(chat.text(other),'');
 const sending=chat.submit(peer,'Borrador');await Promise.resolve();chat.setText(peer,'Otro mensaje');d.resolve({message:{...payload,from:uid,to:peer}});
 assert.equal(await sending,true);assert.equal(chat.text(peer),'Otro mensaje')
});
test('failed send keeps exact draft and retry reuses id and timestamp',async()=>{
 const sent=[];let fail=true;const {chat,tick}=fixture({send:async(to,m)=>{sent.push(m);if(fail)throw Error('Sin conexión');return {message:{...m,from:uid,to}}}});
 chat.setText(peer,'Hola');assert.equal(await chat.submit(peer,'Hola'),false);assert.equal(chat.text(peer),'Hola');
 tick();fail=false;assert.equal(await chat.submit(peer,'Hola'),true);assert.deepEqual(sent[0],sent[1]);assert.equal(chat.text(peer),'');assert.equal(chat.info(peer).rows.length,1)
});
test('realtime confirmation of outgoing message succeeds if HTTP response fails',async()=>{
 const d=deferred();let payload;const {chat}=fixture({send:(_,m)=>{payload=m;return d.promise}});
 chat.setText(peer,'Hola');const result=chat.submit(peer,'Hola');await Promise.resolve();chat.receive({...payload,from:uid,to:peer});d.reject(Error('transport'));
 assert.equal(await result,true);assert.equal(chat.text(peer),'');assert.equal(chat.info(peer).rows.length,1)
});
test('account switch aborts pending requests and removes cached history and drafts',async()=>{
 const d=deferred();const {chat,scope}=fixture({history:()=>d.promise});
 chat.setText(peer,'privado');const result=chat.load(peer);scope('new');assert.equal(chat.text(peer),'');d.resolve({messages:[msg(8)]});assert.equal(await result,false);assert.equal(chat.info(peer).rows.length,0)
});
function viewportFixture(){
 let callback=null,listener=null,frames=[],height=400,top=0,scrollHeight=1200;
 const host={get scrollHeight(){return scrollHeight},get clientHeight(){return height},get scrollTop(){return top},set scrollTop(v){top=Math.max(0,Math.min(v,scrollHeight-height))},addEventListener:(_,fn)=>listener=fn,removeEventListener:()=>listener=null,getBoundingClientRect:()=>({top:0})};
 const thread={children:[]},jump={hidden:true};
 const viewport=createChatViewport({frame:fn=>{frames.push(fn);return frames.length},cancel:()=>{},observe:fn=>{callback=fn;return {observe(){},disconnect(){}}}});
 const flush=()=>{const work=frames;frames=[];work.forEach(fn=>fn())};
 viewport.mount(host,thread,peer,jump);flush();
 return {viewport,host,thread,jump,flush,change:(h,s)=>{height=h;scrollHeight=s;callback()},scroll:v=>{host.scrollTop=v;listener()},row:(name,y)=>({dataset:{chatMessage:name},getBoundingClientRect:()=>({top:y()-top,bottom:y()-top+50})})}
}
test('entry, new messages and keyboard resize remain at the bottom',()=>{
 const {viewport,host,flush,change}=viewportFixture();assert.equal(host.scrollTop,800);
 const snapshot=viewport.capture();change(400,1450);viewport.restore(snapshot);flush();assert.equal(host.scrollTop,1050);
 change(220,1450);flush();assert.equal(host.scrollTop,1230)
});
test('reading old messages preserves visible anchor and can jump to latest',()=>{
 const {viewport,host,thread,jump,flush,scroll,change,row}=viewportFixture();let offset=300;
 thread.children=[row('anchor',()=>offset)];scroll(280);assert.equal(jump.hidden,false);
 const snapshot=viewport.capture({older:true});offset+=200;change(400,1400);viewport.restore(snapshot);flush();assert.equal(host.scrollTop,480);
 viewport.latest();flush();assert.equal(host.scrollTop,1000);assert.equal(jump.hidden,true)
});
test('stable chat markup is keyed, cached by route and included in offline shell',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),patch=readFileSync(new URL('../js/dom-patch.js',import.meta.url),'utf8'),sw=readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
 assert.match(app,/const safeView=route\.startsWith\('chat:'\)/);assert.match(app,/patchMarkup\(thread,markup\)/);assert.match(app,/chatViewport\.mount\(host,thread,peer/);assert.match(app,/chatStore\.setText\(peer,e\.target\.value\)/);
 assert.match(patch,/data-chat-message/);assert.match(patch,/preserveChatThread/);assert.match(sw,/chat-viewport\.js/)
});
test('a new realtime message does not hide a gap from the last confirmed history page',async()=>{
 let phase=0;const requests=[];
 const {chat}=fixture({history:async(_,cursor)=>{requests.push(cursor);if(!phase)return {messages:[msg(1),msg(2)],cursor:null};return cursor?{messages:[msg(2),msg(3)],cursor:null}:{messages:[msg(4),msg(5)],cursor:'gap'}}});
 chat.route(peer);await chat.load(peer);chat.receive(msg(5));phase=1;
 chat.connection(true);await chat.load(peer);assert.deepEqual(chat.info(peer).rows.map(m=>m.ts),[1,2,3,4,5]);assert.deepEqual(requests,[null,null,'gap'])
});
test('timed-out send is unlocked and its draft is retained for retry',async()=>{
 const {chat}=fixture({timeout:12,send:()=>new Promise(()=>{})});chat.setText(peer,'Pendiente');
 assert.equal(await chat.submit(peer,'Pendiente'),false);assert.equal(chat.info(peer).sending,false);assert.equal(chat.text(peer),'Pendiente');assert.match(chat.info(peer).error,/tardó/)
});
test('sending a different message does not destroy the pending retry identity',async()=>{
 const sent=[];const {chat,tick}=fixture({send:async(to,m)=>{sent.push(m);if(sent.length===1)throw Error('transport');return {message:{...m,from:uid,to}}}});
 chat.setText(peer,'Uno');assert.equal(await chat.submit(peer,'Uno'),false);tick();
 assert.equal(await chat.submit(peer,'Dos','',{preserveDraft:true}),true);assert.equal(chat.text(peer),'Uno');tick();
 assert.equal(await chat.submit(peer,'Uno'),true);assert.deepEqual(sent[0],sent[2])
});

test('chat actions are in the main header and song references have an unwrapped music card',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),index=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
 const actions=index.slice(index.indexOf('id="chat-top-actions"'),index.indexOf('id="artist-photo-sync"'));
 for(const action of ['chat-refresh','blend-open','profile-open-chat-peer'])assert.match(actions,new RegExp('data-action="'+action+'"'));
 const page=app.slice(app.indexOf('function chatPage()'),app.indexOf('let chatBlend='));
 assert.doesNotMatch(page,/chat-blend-heading|inline-buttons/);
 assert.match(page,/rows="1"/);assert.match(page,/chat-compose-pill/);
 assert.match(app,/media\?' media-message'/);assert.match(css,/\.noise-chat-bubble\.media-message\{[^}]*background:none;border:0/);
 assert.match(app,/syncChatComposer\(form,c\)/);
});
test('selecting a friend with a song draft closes the expanded player before opening chat',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const source=app.slice(app.indexOf("if(a==='open-chat'||a==='chat-select')"),app.indexOf("if(a==='chat-latest')"));
 const run=new Function('a','id','chatPickRef','social','chatStore','close','go','parseReference','$','playerSheet','notify',source);
 const calls=[],friends={info:()=>({people:[{user_id:peer,is_friend:true}]})},store={setDraft:(id,ref)=>calls.push(['draft',id,ref])};
 run('chat-select',peer,'song-reference',friends,store,()=>calls.push('dialog'),r=>calls.push(r),()=>({kind:'song'}),()=>({hidden:false}),{close:()=>calls.push('player')},()=>assert.fail());
 assert.deepEqual(calls,[['draft',peer,'song-reference'],'dialog','player','chat:'+peer]);
 calls.length=0;
 run('chat-select',peer,'playlist-reference',friends,store,()=>calls.push('dialog'),r=>calls.push(r),()=>({kind:'playlist'}),()=>({hidden:false}),{close:()=>calls.push('player')},()=>assert.fail());
 assert.deepEqual(calls,[['draft',peer,'playlist-reference'],'dialog','chat:'+peer]);
});
