import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blendCandidates,blendInviteText,blendInviteId,blendInvitationRows} from '../js/noise-blend.js';
import {setPlaylistVisibility,mergePlaylistVisibility} from '../js/playlist-visibility.js';
import {createChatStore} from '../js/social-chat.js';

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
const sql=readFileSync(new URL('../cloud/playlist-blend-invitations.sql',import.meta.url),'utf8');
test('only chat initiates Blend and pair merge requires both consents',()=>{
 const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.equal(((app+index).match(/data-action="blend-open"/g)||[]).length,1);
 assert.match(index,/id="chat-top-actions"[^>]*hidden/);
 assert.match(app,/peer=route\.startsWith\('chat:'\)\?root\.querySelector\('#chat-form'\)\?\.dataset\.peer/);
 assert.match(app,/function openChatBlend\(peer,action='status',invitationId=null\)\{\s*if\(route!=='chat:'\+peer/);
 assert.match(sql,/if not \(pair\.consent_a and pair\.consent_b\)/);
 assert.match(sql,/tracks=result,candidates_a=null,candidates_b=null/);
 assert.match(sql,/pair.invitation_id is distinct from p_invitation_id/);
 assert.match(sql,/p_action in \('accept','reject'\) and pair.inviter is distinct from p_peer/);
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

test('authoritative invitation appears in chat even without the R2 notice, never as duplicate',()=>{
 const uid='11111111-1111-1111-1111-111111111111',peer='22222222-2222-2222-2222-222222222222',id='33333333-3333-3333-3333-333333333333';
 const snap={invitation_id:id,inviter:peer,requested_at:100,status:'invited'};
 assert.equal(blendInviteId(blendInviteText(id)),id);
 assert.equal(blendInvitationRows([],snap,uid,peer)[0].blend.status,'invited');
 const notice={id:'m',text:blendInviteText(id),from:peer,to:uid,ts:110,ref:''};
 const duplicate={...notice,id:'other',ts:115};
 assert.equal(blendInvitationRows([notice,duplicate],snap,uid,peer).length,1);
 assert.equal(blendInvitationRows([notice],{...snap,status:'rejected'},uid,peer)[0].blend.status,'rejected');
 const fake={...notice,from:uid,to:peer};
 assert.equal(blendInvitationRows([fake],snap,uid,peer).find(x=>x.id==='m').blend,undefined);
 assert.equal(blendInvitationRows([notice],null,uid,peer)[0].blend,undefined);
});

test('sending a Blend invitation leaves a drafted music attachment untouched',async()=>{
 const uid='11111111-1111-1111-1111-111111111111',peer='22222222-2222-2222-2222-222222222222',id='33333333-3333-3333-3333-333333333333',attachment='T-'+id;
 const chat=createChatStore({scope:()=>uid,account:()=>uid,allowed:()=>true,friend:()=>true,history:async()=>({messages:[]}),send:async(to,m)=>({message:{...m,from:uid,to}}),makeId:()=>id});
 chat.setDraft(peer,attachment);assert.equal(await chat.submit(peer,blendInviteText(id),'',{preserveDraft:true}),true);
 assert.equal(chat.draft(peer),attachment);assert.equal(chat.info(peer).rows[0].text,blendInviteText(id));
});
