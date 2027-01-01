import test from 'node:test';import assert from 'node:assert/strict';
import {spotifyTrackId,spotifyStoreLink,catalogStoreLink,singleAlbumButton,sessionOnly,freshResponses,audioInfo,resolvedBotUser,resolveStorePeer,pageResults,eligibleUpload,pollFloor,sourceFromMessage,audioStages,getAllButton,collectionExpected,missingTrack,finishedResponse,queryOutcome,splitUploadBatches,existingStoreTrack} from '../js/telegram-store.js';
const id='1234567890123456789012';
test('canonical Spotify track only',()=>{assert.equal(spotifyTrackId('https://open.spotify.com/intl-es/track/'+id+'?si=1'),id);assert.equal(spotifyTrackId('spotify:track:'+id),id);assert.equal(spotifyTrackId('https://evil.test/track/'+id),null);assert.equal(spotifyTrackId('https://open.spotify.com/playlist/'+id),null)});
test('only fresh incoming responses',()=>assert.deepEqual(freshResponses([{id:3,out:true},{id:2},{id:5},{id:4}],2).map(x=>x.id),[4,5]));
test('audio documents only',()=>{assert.equal(audioInfo({media:{document:{mimeType:'image/jpeg',size:12}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:0}}}),null);assert.equal(audioInfo({media:{document:{mimeType:'audio/mpeg',size:120,attributes:[{fileName:'track.mp3'}]}}}).extension,'mp3')});

test('accepts a bot resolved by exact alias even if its primary username differs',async()=>{
 const user={id:123n,accessHash:456n,bot:true,username:'otherPrimary',usernames:[{username:'DeezLoadApp',active:true}]};
 class ResolveUsername{constructor(args){Object.assign(this,args)}}
 class InputPeerUser{constructor(args){Object.assign(this,args)}}
 const res=await resolveStorePeer({invoke:async req=>{assert.equal(req.username,'deezloadapp');return {peer:{userId:123n},users:[{id:2n,bot:false},user]}}},{contacts:{ResolveUsername},InputPeerUser});
 assert.equal(res.peer.userId,123n);assert.equal(res.peer.accessHash,456n);
});
test('rejects channels, wrong peer IDs, non-bots and missing access hashes',()=>{
 for(const res of [{peer:{channelId:1n},users:[]},{peer:{userId:1n},users:[{id:2n,bot:true,accessHash:1n}]},{peer:{userId:1n},users:[{id:1n,bot:false,accessHash:1n}]},{peer:{userId:1n},users:[{id:1n,bot:true}]}])assert.throws(()=>resolvedBotUser(res));
});

test('results are paginated ten at a time',()=>{const rows=Array.from({length:23},(_,i)=>i);assert.equal(pageResults(rows,0).items.length,10);assert.deepEqual(pageResults(rows,9),{index:2,total:3,items:[20,21,22]})});
test('store accepts supported files even above the old size limit',()=>{assert.equal(eligibleUpload({extension:'mp3',size:123}),true);assert.equal(eligibleUpload({extension:'flac',size:123}),false);assert.equal(eligibleUpload({extension:'wav',size:26*1024*1024}),true)});

test('polling retains overlap without rescanning the entire conversation',()=>{assert.equal(pollFloor(100,0),100);assert.equal(pollFloor(100,120),100);assert.equal(pollFloor(100,200),150)});

test('source only displays actual trusted track URLs in bot messages',()=>{assert.equal(sourceFromMessage({message:'Track https://www.deezer.com/track/3591781112'}),'https://www.deezer.com/track/3591781112');assert.equal(sourceFromMessage({message:'https://example.com/track/12'}),'');assert.equal(sourceFromMessage({message:'hidden',entities:[{url:'https://open.spotify.com/track/'+id}]}),'https://open.spotify.com/track/'+id)});
test('stage indicators do not falsely mark pending audio imported',()=>{assert.deepEqual(audioStages(),[true,false,false,false]);assert.deepEqual(audioStages({analyzed:true,downloaded:true}),[true,true,true,false]);assert.deepEqual(audioStages({imported:true}),[true,true,true,true])});

test('store accepts collection links without converting them to tracks',()=>{for(const kind of ['playlist','album','track']){assert.deepEqual(spotifyStoreLink('https://open.spotify.com/intl-es/'+kind+'/'+id+'?si=abc'),{kind,id,url:'https://open.spotify.com/'+kind+'/'+id});assert.equal(spotifyStoreLink('spotify:'+kind+':'+id).kind,kind)}assert.equal(spotifyStoreLink('https://evil.test/playlist/'+id),null)});
test('persistent storage contains session credentials only, not history',()=>{assert.deepEqual(sessionOnly({apiId:42,apiHash:'hash',session:'session',after:23,submitted:[1],files:['audio']}),{apiId:42,apiHash:'hash',session:'session'})});

test('finds GET ALL in any row and never selects ZIP or a song',()=>{const b={text:'GET ALL ⬇️',data:new Uint8Array([1])};assert.equal(getAllButton({replyMarkup:{rows:[{buttons:[b,{text:'ZIP'}]}]}}),b);assert.equal(getAllButton({replyMarkup:{rows:[{buttons:[{text:'Song 1',data:[2]}]},{buttons:[{text:'ZIP',data:[1]},b]}]}}),b);assert.equal(getAllButton({replyMarkup:{rows:[{buttons:[{text:'ZIP',data:[1]}]}]}}),null)});
test('counts tracks and distinct missing messages',()=>{assert.equal(collectionExpected('💿 Playlist: X\n🎧 Total tracks: 11'),11);assert.equal(missingTrack('No alternative found'),true);assert.equal(missingTrack('Date: Unknown'),false);const r=new Map([[1,'audio'],[2,'missing']]);assert.equal(queryOutcome(2,r).done,true);assert.equal(queryOutcome(3,r).done,false);assert.equal(queryOutcome(3,r,finishedResponse('Finished.')).unconfirmed,1)});

test('50 MiB is a per-batch bound, not a limit on the whole selection',()=>{const rows=Array.from({length:17},(_,i)=>({id:i+1,media:{document:{mimeType:'audio/mpeg',size:8*1024*1024}}}));const batches=splitUploadBatches(rows);assert.deepEqual(batches.map(b=>b.length),[6,6,5]);assert.deepEqual(batches.flat().map(m=>m.id),rows.map(m=>m.id));assert.ok(batches.every(b=>b.reduce((n,m)=>n+m.media.document.size,0)<=50*1024*1024))});

test('pre-download duplicate requires unique title artist and close duration',()=>{const info={title:'Song',artist:'Artist',duration:180},a={id:'a',title:'Song',artist:'Artist',duration:181};assert.equal(existingStoreTrack(info,[a]),a);assert.equal(existingStoreTrack({...info,duration:190},[a]),null);assert.equal(existingStoreTrack(info,[a,{...a,id:'b'}]),null);assert.equal(existingStoreTrack({...info,artist:''},[a]),null)});

import {spotifyIdentityMatch,spotifyExisting,likeCheckpoint,nextLikeCheckpoint,savedTracksPage,normalizeLike} from '../js/spotify-store.js';
test('Likes match by title and artist independent of album',()=>{const t={id:'local',title:'Canción',artist:'Artista',artists:['Artista'],album:'Other'};const s={id:'1234567890123456789012',name:'Cancion',artists:[{name:'Artista'}],album:{name:'Album'}};assert.equal(spotifyExisting(s,[t]),t);assert.equal(spotifyIdentityMatch(s,{title:'Cancion',artist:'Other'}),false);assert.equal(spotifyIdentityMatch(s,{title:'Cancion (Live)',artist:'Artista'}),false)});
test('Likes only advance for confirmed results',()=>{const p=likeCheckpoint(null,100);const id='1234567890123456789012',item={track:{id,type:'track',name:'A',artists:[{name:'B'}]}};assert.equal(normalizeLike(item).id,id);const next=nextLikeCheckpoint(p,item,'duplicate');assert.equal(next.offset,1);assert.equal(next.duplicates,1);assert.equal(next.anchor,id);assert.throws(()=>nextLikeCheckpoint(next,item,'network-error'));assert.equal(nextLikeCheckpoint(next,item,'missing').offset,2)});
test('saved track pages use official endpoint with bounded limit and offset',async()=>{const page=await savedTracksPage('token',25,50,async(url,opts)=>{assert.equal(url,'https://api.spotify.com/v1/me/tracks?limit=50&offset=25');assert.equal(opts.headers.Authorization,'Bearer token');return new Response(JSON.stringify({total:100,items:[]}))});assert.equal(page.total,100)});

import {planLikeBatch,advanceLikeBatch,createLikePlaylist,fillLikePlaylist,removeLikePlaylist} from '../js/spotify-store.js';
test('playlist batch skips existing songs and only advances contiguous confirmed outcomes',()=>{
 const ids=['1234567890123456789012','2234567890123456789012','3234567890123456789012'];
 const items=ids.map((id,i)=>({track:{id,type:'track',name:'Song '+i,artists:[{name:'Artist'}]}}));
 const entries=planLikeBatch(items,0,[{id:'local',title:'Song 0',artist:'Artist',album:'Different'}]);assert.equal(entries[0].outcome,'duplicate');assert.equal(entries[1].outcome,null);
 entries[2].outcome='imported';assert.equal(advanceLikeBatch(likeCheckpoint(null,3),entries).offset,1);
 entries[1].outcome='missing';const done=advanceLikeBatch(likeCheckpoint(null,3),entries);assert.equal(done.offset,3);assert.equal(done.missing,1);assert.equal(done.imported,1);
});
test('temporary playlist uses current Spotify routes, private visibility and idempotent replacement',async()=>{
 const id='1234567890123456789012',calls=[];const request=async(url,o)=>{calls.push([url,o]);return o.method==='DELETE'?new Response(null,{status:200}):new Response(JSON.stringify({id,snapshot_id:'s'}),{status:201})};
 assert.equal(await createLikePlaylist('token',request),id);await fillLikePlaylist(id,[{id},{id}],'token',request);await removeLikePlaylist(id,'token',request);
 assert.equal(calls[0][0],'https://api.spotify.com/v1/me/playlists');assert.equal(JSON.parse(calls[0][1].body).public,false);
 assert.equal(calls[1][1].method,'PUT');assert.deepEqual(JSON.parse(calls[1][1].body).uris,['spotify:track:'+id]);
 assert.equal(calls[2][0],'https://api.spotify.com/v1/me/library?uris='+encodeURIComponent('spotify:playlist:'+id));
});

import {storePage} from '../js/spotify-store.js';
test('store category pagination uses ten tracks and clamps pages',()=>{const rows=Array.from({length:23},(_,i)=>i);assert.deepEqual(storePage(rows,0).items,rows.slice(0,10));assert.deepEqual(storePage(rows,1).items,rows.slice(10,20));assert.deepEqual(storePage(rows,99),{page:2,pages:3,items:[20,21,22]});assert.deepEqual(storePage([],1),{page:0,pages:1,items:[]})});

import {playlistContains,waitLikePlaylist} from '../js/spotify-store.js';
test('playlist verification waits for two complete matching Spotify reads before continuing',async()=>{
 const id='1234567890123456789012',other='2234567890123456789012',ids=[id,other],correct={total:2,items:[{item:{id}},{track:{id:other}}]},responses=[{total:0,items:[]},{total:2,items:[{item:{id}},{item:{id}}]},correct,correct];let calls=0,waits=0;
 assert.equal(playlistContains(responses[1],ids),false);
 assert.equal(await waitLikePlaylist(id,ids,'token',{request:async(url)=>{assert.equal(url,'https://api.spotify.com/v1/playlists/'+id+'/items?limit=50&offset=0');return new Response(JSON.stringify(responses[calls++]))},wait:async()=>{waits++}}),true);
 assert.equal(calls,4);assert.equal(waits,3);
});
test('unconfirmed playlist never proceeds and pause exits readiness check',async()=>{
 const id='1234567890123456789012';let calls=0;
 const request=async()=>{calls++;return new Response(JSON.stringify({total:0,items:[]}))};
 await assert.rejects(waitLikePlaylist(id,[id],'token',{request,wait:async()=>{}}),/No se envió el enlace/);assert.equal(calls,8);
 assert.equal(await waitLikePlaylist(id,[id],'token',{request,shouldStop:()=>true,wait:async()=>{}}),false);assert.equal(calls,8);
});
test('collections do not finish on zero or a full count without Finished',()=>{
 const r=new Map([[1,'audio'],[2,'missing']]);assert.equal(queryOutcome(0,new Map()).done,false);assert.equal(queryOutcome(0,new Map(),false,true).done,false);assert.equal(queryOutcome(2,r,false,true).done,false);assert.equal(queryOutcome(2,r,true,true).done,true);assert.equal(queryOutcome(3,r,true,true).unconfirmed,1);
});

import {likeBatchDetail} from '../js/spotify-store.js';
test('like range includes all entries even after the checkpoint advances, and identifies the pending song',()=>{
 const rows=[{index:9,anchor:'a',track:{name:'First',artists:['A']},outcome:'imported'},{index:10,anchor:'b',track:{name:'Second',artists:['B']},outcome:'duplicate'},{index:11,anchor:'c',track:{name:'Third',artists:['C']},outcome:null},{index:12,anchor:'d',track:{name:'Fourth',artists:['D']},outcome:'missing'}];
 const view=likeBatchDetail(rows,11);assert.equal(view.first.track.name,'First');assert.equal(view.last.track.name,'Fourth');assert.equal(view.previous.track.name,'Second');assert.equal(view.next.track.name,'Third');assert.deepEqual(view.counts,{imported:1,duplicate:1,missing:1,pending:1});assert.equal(view.resolved,3);assert.equal(likeBatchDetail([],0).next,null)
});

import {recheckLikeBatch} from '../js/spotify-store.js';
test('recheck advances confirmed gaps and preserves existing import classifications',()=>{
 const rows=[{index:0,anchor:'a',track:{name:'A',artists:['X']},outcome:'missing'},{index:1,anchor:'b',track:{name:'B',artists:['X']},outcome:null},{index:2,anchor:'c',track:{name:'C',artists:['X']},outcome:'imported'},{index:3,anchor:'d',track:{name:'D',artists:['Y']},outcome:null}];
 const initial={...likeCheckpoint(null,4),offset:1,anchor:'a',missing:1};
 const result=recheckLikeBatch(rows,initial,[{id:'a',title:'A',artist:'X'},{id:'b',title:'B',artist:'X',album:'Other'},{id:'c',title:'C',artist:'X'},{id:'d',title:'D',artist:'Other'}]);
 assert.equal(result.found,2);assert.deepEqual(result.entries.map(e=>e.outcome),['duplicate','duplicate','imported',null]);assert.equal(result.checkpoint.offset,3);assert.equal(result.checkpoint.missing,0);assert.equal(result.checkpoint.duplicates,2);assert.equal(result.checkpoint.imported,1);
 const again=recheckLikeBatch(result.entries,result.checkpoint,[]);assert.equal(again.found,0);assert.deepEqual(again.checkpoint,result.checkpoint);
});

import {spotifyTitleKey} from '../js/spotify-store.js';
test('remaster labels do not block a match or advance for a different recording',()=>{
 const liked={name:'Bye Bye',artists:['Vilma Palma e Vampiros']};
 const local={id:'local',title:'Bye Bye (Remasterización 2022)',artist:'Vilma Palma e Vampiros',album:'La Pachanga'};
 assert.equal(spotifyExisting(liked,[local]),local);
 for(const title of ['Bye Bye (Remastered 2022)','Bye Bye - 2022 Remaster','Bye Bye [Remasterizado 2022]','Bye Bye – Remasterización 2022','Bye Bye (Remaster)'])assert.equal(spotifyTitleKey(title),'bye bye');
 for(const title of ['Bye Bye (Live)','Bye Bye (Remix)','Bye Bye (Acoustic)','Bye Bye (Demo)','Bye Bye (Remastered Live 2022)','Bye Bye (Live) - 2022 Remaster','Bye Bye (2022)','Bye Bye (Radio Edit)'])assert.equal(spotifyIdentityMatch(liked,{...local,title}),false,title);
 assert.equal(spotifyIdentityMatch(liked,{...local,artist:'Otro artista'}),false);
 const rows=[{index:11,anchor:'bye',track:liked,outcome:null},{index:12,anchor:'next',track:{name:'Next',artists:['X']},outcome:'imported'}];
 const r=recheckLikeBatch(rows,{...likeCheckpoint(null,4404),offset:11},[local]);
 assert.equal(r.found,1);assert.equal(r.entries[0].outcome,'duplicate');assert.equal(r.checkpoint.offset,13);assert.equal(r.checkpoint.duplicates,1);assert.equal(r.checkpoint.imported,1);
});

import {skipLikeBatch} from '../js/spotify-store.js';
test('skipping unresolved Likes advances the real checkpoint without counting them as imported',()=>{
 const initial=likeCheckpoint(null,4),entries=[{index:0,anchor:'a',outcome:'imported'},{index:1,anchor:'b',outcome:null},{index:2,anchor:'c',outcome:'duplicate'},{index:3,anchor:'d',outcome:null}];
 const before=advanceLikeBatch(initial,entries);assert.equal(before.offset,1);
 const result=skipLikeBatch(entries,before);assert.equal(result.skipped,2);assert.equal(result.checkpoint.offset,4);assert.equal(result.checkpoint.imported,1);assert.equal(result.checkpoint.duplicates,1);assert.equal(result.checkpoint.missing,2);assert.equal(result.entries[1].skipped,true);
 const again=skipLikeBatch(result.entries,result.checkpoint);assert.equal(again.skipped,0);assert.deepEqual(again.checkpoint,result.checkpoint);
});

import {playlistLinkError} from '../js/telegram-store.js';
test('detects the specific playlist retrieval error without treating Finished or missing songs as link failures',()=>{
 assert.equal(playlistLinkError('Could not retrieve playlist information. Please make sure this playlist is public and try again.'),true);
 assert.equal(playlistLinkError('Finished'),false);assert.equal(playlistLinkError('No alternatives found'),false);assert.equal(playlistLinkError('Total tracks: 50'),false);
});

import {collectLikeBatch} from '../js/spotify-store.js';
test('batch skips catalog matches until it finds the requested number of new tracks',async()=>{
 const items=Array.from({length:100},(_,i)=>({track:{id:String(i).padStart(22,'0'),type:'track',name:'Song '+i,artists:[{name:'Artist'}]}}));
 const catalog=Array.from({length:30},(_,i)=>({id:'local'+i,title:'Song '+i,artist:'Artist'}));
 const calls=[];const readPage=async(offset,limit)=>{calls.push(offset);return {items:items.slice(offset,offset+limit),total:items.length}};
 const result=await collectLikeBatch({offset:0,target:50,catalog,readPage});assert.equal(result.entries.length,80);assert.equal(result.needed,50);assert.equal(result.entries[79].index,79);assert.deepEqual(calls,[0,50]);
 assert.equal(result.entries.filter(e=>e.outcome==='duplicate').length,30);const confirmed=result.entries.map(e=>e.outcome?e:{...e,outcome:'imported'});const checkpoint=advanceLikeBatch(likeCheckpoint(null,100),confirmed);assert.equal(checkpoint.offset,80);assert.equal(checkpoint.duplicates,30);assert.equal(checkpoint.imported,50);
 const tail=await collectLikeBatch({offset:95,target:50,catalog,readPage});assert.equal(tail.entries.length,5);assert.equal(tail.needed,5);
});

import {storeUploadChunks,runStoreDownloadPool,STORE_DOWNLOAD_CONCURRENCY} from '../js/telegram-store.js';
test('store pipeline caps the number of prefetched audio files',()=>{
 const items=Array.from({length:21},(_,i)=>({id:i,media:{document:{size:1024,mimeType:'audio/mpeg',attributes:[{fileName:'song.mp3'}]}}}));
 assert.deepEqual(storeUploadChunks(items).map(c=>c.length),[10,10,1]);
});

import {playlistConfirmation} from '../js/telegram-store.js';
import {notificationEnabled} from '../js/notifications.js';
test('store notices require admin and exact playlist confirmation content',()=>{
 const id='2PWCfAQ41RKTRe4Uvm3TLM',link={kind:'playlist',id};const msg='💽 Playlist:\nhttps://open.spotify.com/playlist/'+id+'\n📅 Date: Unknown\n🎧 Total tracks: 50';
 assert.equal(playlistConfirmation(msg,link),true);assert.equal(playlistConfirmation(msg.replace('50','0'),link),false);assert.equal(playlistConfirmation('Track 1 of 50\nDownloading...',link),false);assert.equal(playlistConfirmation(msg,{kind:'playlist',id:'0000000000000000000000'}),false);
 for(const key of ['notifyStoreResend','notifyStoreConfirm','notifyStoreBatch']){assert.equal(notificationEnabled({},key,false),false);assert.equal(notificationEnabled({},key,true),true);assert.equal(notificationEnabled({[key]:false},key,true),false)}
});

import {storeRingProgress} from '../js/telegram-store.js';
test('download mosaic stays safe at zero and maps real counts to smooth SVG offsets',()=>{const empty=storeRingProgress(0,0),half=storeRingProgress(25,50),full=storeRingProgress(50,50);assert.equal(empty.percent,0);assert.equal(empty.label,'0 de 0 (0%)');assert.equal(half.percent,50);assert.ok(Math.abs(half.offset-empty.offset/2)<1e-9);assert.equal(full.offset,0);assert.equal(storeRingProgress(60,50).value,50);assert.equal(storeRingProgress(-1,50).percent,0);assert.equal(storeRingProgress(30,48).percent,63)});

import {LIKE_BATCH_SIZES} from '../js/spotify-store.js';
import {oldStoreHistoryIds} from '../js/telegram-store.js';
test('large playlists use a replacement followed by bounded appends and verify every page',async()=>{
 const id='1234567890123456789012',tracks=Array.from({length:999},(_,i)=>({id:String(i).padStart(22,'0')}));let stored=[],writes=[],reads=0;
 const request=async(url,o)=>{if(o.method==='PUT'||o.method==='POST'){const uris=JSON.parse(o.body).uris;writes.push([o.method,uris.length]);if(o.method==='PUT')stored=[];stored.push(...uris);return new Response(JSON.stringify({snapshot_id:'s'}))}
 const offset=Number(url.match(/offset=(\d+)/)[1]);reads++;return new Response(JSON.stringify({total:stored.length,items:stored.slice(offset,offset+50).map(uri=>({item:{id:uri.split(':').at(-1)}}))}))};
 assert.deepEqual(LIKE_BATCH_SIZES,[10,25,50,100,250,500,999]);await fillLikePlaylist(id,tracks,'t',request);assert.equal(stored.length,999);assert.equal(writes.length,10);assert.deepEqual(writes[0],['PUT',100]);assert.deepEqual(writes.at(-1),['POST',99]);await fillLikePlaylist(id,tracks,'t',request);assert.equal(stored.length,999);
 assert.equal(await waitLikePlaylist(id,tracks.map(t=>t.id),'t',{request,wait:async()=>{}}),true);assert.equal(reads,40);
});
test('999-song quota skips existing catalog matches and retains all current bot messages',async()=>{
 const items=Array.from({length:1100},(_,i)=>({track:{id:String(i).padStart(22,'0'),type:'track',name:'Song '+i,artists:[{name:'Artist'}]}}));
 const catalog=items.slice(0,100).map((x,i)=>({id:'local'+i,title:x.track.name,artist:'Artist'}));
 const result=await collectLikeBatch({target:999,catalog,readPage:async(offset,size)=>({total:items.length,items:items.slice(offset,offset+size)})});assert.equal(result.needed,999);assert.equal(result.entries.length,1099);
 const rows=new Map(Array.from({length:1200},(_,i)=>[i+1,{}]));const removed=oldStoreHistoryIds(rows,100);assert.equal(removed.length,100);assert.ok(removed.every(id=>id<=100));
});

test('downloads two files concurrently by default and preserves result order',async()=>{
 let release;const gate=new Promise(r=>{release=r});let active=0,peak=0;
 const task=runStoreDownloadPool(Array.from({length:12},(_,i)=>i),async i=>{active++;peak=Math.max(peak,active);await gate;active--;return {i}});
 assert.equal(active,STORE_DOWNLOAD_CONCURRENCY);release();assert.deepEqual((await task).map(x=>x.i),Array.from({length:12},(_,i)=>i));assert.equal(peak,2);
});

import {storeStageCounts} from '../js/telegram-store.js';
test('duplicate songs never contribute to download denominator or completed stages',()=>{const rows=new Map([[1,{obtained:true,compressed:true,uploaded:true,complete:true}],[2,{obtained:true,compressed:true,complete:true,skipped:true}],[3,{obtained:false}],[4,{complete:true,skipped:true}]]);assert.deepEqual(storeStageCounts(rows),{total:2,obtained:1,compressed:1,uploaded:1,complete:1,skipped:2,failed:0});assert.deepEqual(storeStageCounts(new Map([[1,{skipped:true,complete:true}]])),{total:0,obtained:0,compressed:0,uploaded:0,complete:0,skipped:1,failed:0})});

import {createStoreDuplicateIndex} from '../js/telegram-store.js';
test('bulk store duplicate index preserves unique title, artist and duration matches',()=>{const catalog=Array.from({length:4404},(_,i)=>({id:String(i),title:'Tema '+i,artist:'Artista',duration:180}));const index=createStoreDuplicateIndex(catalog);for(let i=0;i<999;i++){const info={title:'Tema '+i,artist:'Artista',duration:181};assert.equal(index.find(info),existingStoreTrack(info,catalog));}assert.equal(index.find({title:'Tema 1',artist:'Artista',duration:190}),null);const ambiguous=createStoreDuplicateIndex([...catalog,{...catalog[0],id:'other'}]);assert.equal(ambiguous.find({title:'Tema 0',artist:'Artista',duration:180}),null)});

test('explicit store retry skips existing remasters and identical duplicates while preserving distinct versions',()=>{const base={id:'a',title:'Tema',artist:'Artista',album:'Disco',duration:180};const index=createStoreDuplicateIndex([base,{...base,id:'b'}]);assert.equal(index.find({title:'Tema',artist:'Artista',duration:180}),null);assert.equal(index.find({title:'Tema',artist:'Artista',duration:180},{retry:true}).id,'a');assert.equal(index.find({title:'Tema - Remastered',artist:'Artista',duration:181},{retry:true}).id,'a');assert.equal(index.find({title:'Tema - Live',artist:'Artista',duration:181},{retry:true}),null);assert.equal(index.find({title:'Tema',artist:'Artista',duration:190},{retry:true}),null)});

import {storeBatchCounts} from '../js/telegram-store.js';
test('fixed batch total includes duplicates, conflicts, missing and pending exactly once',()=>{const state=new Map([[1,{uploaded:true}],[2,{skipped:true,obtained:true}],[3,{failed:true,compressed:true}],[4,{}]]);assert.deepEqual(storeBatchCounts(state,{expected:6,missing:1,finished:true}),{total:6,uploaded:1,skipped:1,failed:3,obtained:1,compressed:2,complete:5,pending:1,workTotal:3,missing:1,unconfirmed:1});state.set(3,{uploaded:true,failed:true});assert.equal(storeBatchCounts(state,{expected:6,missing:1,finished:true}).failed,2)});

import {audioOrdinal,storeRecoveryNeeded} from '../js/telegram-store.js';
test('numbered bot responses count errors and do not close incomplete recovery',()=>{assert.deepEqual(audioOrdinal('🎵 Audio 17 / 20'),{index:17,total:20});assert.deepEqual(audioOrdinal('Audio 2 de 4'),{index:2,total:4});assert.equal(audioOrdinal('Audio 21/20'),null);const r=new Map([[1,'audio'],[2,'missing'],[3,'audio']]),positions=new Map([[1,1],[2,2],[3,1]]);const partial=queryOutcome(3,r,true,true,positions);assert.equal(partial.processed,2);assert.equal(partial.unconfirmed,1);assert.equal(storeRecoveryNeeded(partial),true);r.set(4,'audio');positions.set(4,3);assert.equal(storeRecoveryNeeded(queryOutcome(3,r,true,true,positions)),false)});

import {readStorePlaylist,uniquePlaylistTracks,playlistSegment} from '../js/spotify-store.js';
test('playlist items remain readable if metadata endpoint is forbidden',async()=>{
 const source='S'.repeat(22),items=Array.from({length:51},(_,i)=>({item:{id:String(i+1).padStart(22,'0'),type:'track',name:'Song '+i,artists:[{name:'Artist'}]}}));
 const read=await readStorePlaylist(source,'token',async url=>{if(url.includes('fields='))return new Response('{}',{status:403});const offset=Number(new URL(url).searchParams.get('offset'));return new Response(JSON.stringify({items:items.slice(offset,offset+50),total:items.length}))});
 assert.equal(read.length,51);assert.equal(read[50].item.name,'Song 50');
});
test('playlist imports use Likes identity matching before partitioning',()=>{
 const items=Array.from({length:1003},(_,i)=>({item:{id:String(i+1).padStart(22,'0'),type:'track',name:'Song '+i,artists:[{name:'Artist'}]}}));
 items.push({item:{id:'Z'.repeat(22),type:'track',name:'Song 1 - Remastered 2011',artists:[{name:'Artist'}]}},{item:null});
 const existing=[{id:'local-a',title:'Song 0',artist:'Artist'},{id:'local-b',title:'Song 3',artist:'Artist'}];
 const fresh=uniquePlaylistTracks(items,existing);assert.equal(fresh.length,1001);
 const first=playlistSegment(fresh,existing),last=playlistSegment(first.remaining,existing);assert.equal(first.segment.length,999);assert.equal(last.segment.length,2);assert.equal(last.remaining.length,0);
});
test('restricted item access is never treated as an empty playlist',async()=>{
 await assert.rejects(readStorePlaylist('S'.repeat(22),'token',async()=>new Response('{}',{status:404})),e=>e.status===404);
});

import {playlistAccessDenied} from '../js/spotify-store.js';
test('restricted playlist access is distinguished from transient failures',()=>{assert.equal(playlistAccessDenied({status:403}),true);assert.equal(playlistAccessDenied({status:404}),true);for(const e of [new Error('network'),{status:429},{status:500},{code:'spotify_expired'}])assert.equal(playlistAccessDenied(e),false)});

import {storeJobOutcome,albumReplyTimedOut,albumTrackFailure,ALBUM_REPLY_IDLE_MS} from '../js/telegram-store.js';
test('albums finish by announced total without Finished, playlists still require Finished',()=>{
 const expected=collectionExpected('💿 Album: HOTEL MALIGNO\n👤 Artist: Los Diozes\n📅 Date: 2024-09-28\n🎧 Total tracks: 8');
 const results=new Map(Array.from({length:8},(_,i)=>[i+1,'audio']));
 assert.equal(expected,8);assert.equal(storeJobOutcome({kind:'album',expected,results,finished:false}).done,true);
 assert.equal(storeJobOutcome({kind:'playlist',expected,results,finished:false}).done,false);
 results.set(8,'missing');const mixed=storeJobOutcome({kind:'album',expected,results});assert.equal(mixed.done,true);assert.equal(mixed.received,7);assert.equal(mixed.missing,1);
});
test('album silence is unconfirmed, never an invented missing track',()=>{
 const job={kind:'album',expected:8,results:new Map([[1,'audio']]),clicked:true};
 assert.equal(albumReplyTimedOut(job,ALBUM_REPLY_IDLE_MS-1),false);assert.equal(albumReplyTimedOut(job,ALBUM_REPLY_IDLE_MS),true);
 assert.equal(albumReplyTimedOut({...job,needsUser:true},ALBUM_REPLY_IDLE_MS),false);assert.equal(albumReplyTimedOut({...job,clicked:false},ALBUM_REPLY_IDLE_MS),false);
 const partial=storeJobOutcome({...job,albumTimedOut:true});assert.equal(partial.done,true);assert.equal(partial.missing,0);assert.equal(partial.unconfirmed,7);assert.equal(storeRecoveryNeeded(partial),true);
});
test('album track failure messages do not count album summaries',()=>{
 assert.equal(albumTrackFailure('Track is unavailable'),true);assert.equal(albumTrackFailure('Failed to download this track'),true);assert.equal(albumTrackFailure('Album: X\nTotal tracks: 8'),false);
});

import {integratedImportProgress} from '../js/telegram-store.js';
test('integrated rings reflect measured stages and do not guess totals',()=>{
 assert.equal(integratedImportProgress({waiting:true}).percent,null);
 assert.equal(integratedImportProgress({waiting:true,expected:8,processed:4}).percent,50);
 assert.deepEqual(integratedImportProgress({expected:1,rows:[{downloadPercent:40}]}),{phase:'download',percent:40,completed:0,total:1});
 assert.equal(integratedImportProgress({expected:1,rows:[{download:true,compressPercent:75}]}).phase,'compress');
 assert.equal(integratedImportProgress({expected:1,rows:[{download:true,compress:true,uploadPercent:60}]}).percent,60);
 assert.equal(integratedImportProgress({expected:2,rows:[{skipped:true},{downloadPercent:30}]}).percent,30);
 assert.equal(integratedImportProgress({expected:1,rows:[{confirmed:true}],done:true}).percent,100);
});

test('Deezer catalog links are canonical and provider-specific',()=>{assert.deepEqual(catalogStoreLink('https://www.deezer.com/mx/album/123?utm=abc'),{kind:'album',id:'d123',url:'https://www.deezer.com/album/123'});assert.equal(catalogStoreLink('https://evil.test/album/123'),null);assert.equal(catalogStoreLink('https://open.spotify.com/album/'+id).id,id)});
test('single album button automatically selects only the uniquely labelled audio',()=>{const song={text:'0:04:11 | Keyblade - Yūgen',data:new Uint8Array([1])},back={text:'BACK ⬅',data:new Uint8Array([2])};const m={message:'💿 Album: Yūgen\n👤 Artist: Keyblade\n🎧 Total tracks: 1',replyMarkup:{rows:[{buttons:[song]},{buttons:[back]}]}};assert.equal(singleAlbumButton(m),song);assert.equal(singleAlbumButton({...m,message:m.message.replace('tracks: 1','tracks: 2')}),null);assert.equal(singleAlbumButton({...m,out:true}),null);assert.equal(singleAlbumButton({...m,replyMarkup:{rows:[{buttons:[song,{...song,text:'0:03:00 | Other'}]},{buttons:[back]}]}}),null)});

test('GET ALL recognizes emoji and download variants, never ZIP or password',()=>{const message=text=>({replyMarkup:{rows:[{buttons:[{text,data:new Uint8Array([1])}]}]}});assert.ok(getAllButton(message('⬇️ GET ALL')));assert.ok(getAllButton(message('📥 Download all')));assert.equal(getAllButton(message('GET ALL ZIP')),null);assert.equal(getAllButton(message('BACK')),null)});

import {botCallbackData,storeBotChoices as callbackChoices} from '../js/telegram-store.js';
test('Teleproto nested inline callback payload is recognized and sent unchanged',()=>{const data=new Uint8Array([0,42,255]),button={text:'⬇️ GET ALL',type:{data,requiresPassword:false}},message={message:'💿 Album: OASIS\n🎧 Total tracks: 8',replyMarkup:{rows:[{buttons:[button]}]}};assert.equal(getAllButton(message),button);assert.equal(botCallbackData(getAllButton(message)),data);assert.equal(getAllButton({...message,replyMarkup:{rows:[{buttons:[{...button,type:{data,requiresPassword:true}}]}]}}),null);assert.equal(botCallbackData({text:'GET ALL',type:{url:'https://example.com'}}),null);assert.equal(botCallbackData({text:'GET ALL',type:{data:'not bytes'}}),null)});
test('nested callback on one-track album and manual choice',()=>{const data=new Uint8Array([1,2]),button={text:'0:04:11 | Keyblade - Yūgen',type:{data}},m={message:'💿 Album: Yūgen\n🎧 Total tracks: 1',replyMarkup:{rows:[{buttons:[button]},{buttons:[{text:'BACK',type:{data}}]}]}};assert.equal(singleAlbumButton(m),button);assert.equal(botCallbackData(singleAlbumButton(m)),data);assert.equal(callbackChoices(m).length,1)});

import {pastedStoreRequest,unknownLinkReplyTimedOut,collectionJob} from '../js/telegram-store.js';
test('with no Client ID the store passes the entire pasted link without playlist preparation or URL restrictions',()=>{
 const spotify='https://open.spotify.com/intl-es/playlist/'+id+'?si=xyz&pt=abc#fragment';
 assert.deepEqual(pastedStoreRequest(spotify,''),{link:{kind:'playlist',id,url:spotify},preparePlaylist:false});
 for(const value of ['https://spotify.link/abc123?si=x','https://link.deezer.com/s/xyz','https://www.deezer.com/es/album/123?utm_source=x','spotify:album:'+id]){
  const request=pastedStoreRequest(value,null);assert.equal(request.link.url,value);assert.equal(request.preparePlaylist,false);
 }
 assert.equal(pastedStoreRequest('https://spotify.link/abc','').link.kind,'link');
 assert.equal(pastedStoreRequest('  ','') ,null);
});
test('configured Spotify flow still prepares Spotify playlists and preserves the existing handling of songs and Deezer',()=>{
 const client='a'.repeat(32),url='https://open.spotify.com/intl-es/playlist/'+id+'?si=xyz';
 assert.deepEqual(pastedStoreRequest(url,client),{link:{kind:'playlist',id,url:'https://open.spotify.com/playlist/'+id},preparePlaylist:true});
 assert.equal(pastedStoreRequest('https://open.spotify.com/track/'+id,client).preparePlaylist,false);
 assert.equal(pastedStoreRequest('https://www.deezer.com/playlist/123',client).preparePlaylist,false);
 assert.equal(pastedStoreRequest('https://spotify.link/unknown',client),null);
});
test('unknown direct links accept collection responses and only settle unknown totals after the idle window',()=>{
 const job={kind:'link',expected:null,results:new Map([[1,'audio']]),clicked:false};
 assert.equal(collectionJob(job.kind),true);
 assert.equal(storeJobOutcome(job).done,false);
 assert.equal(unknownLinkReplyTimedOut(job,ALBUM_REPLY_IDLE_MS-1),false);
 assert.equal(unknownLinkReplyTimedOut(job,ALBUM_REPLY_IDLE_MS),true);
 assert.equal(unknownLinkReplyTimedOut({...job,needsUser:true},ALBUM_REPLY_IDLE_MS),false);
 assert.equal(unknownLinkReplyTimedOut({...job,expected:2,clicked:true},ALBUM_REPLY_IDLE_MS),false);
 assert.equal(storeJobOutcome({...job,expected:2,results:new Map([[1,'audio'],[2,'audio']])}).done,true);
 assert.equal(storeJobOutcome({...job,albumTimedOut:true}).done,true);
});


import {storeFailureCheckpoint,restoreStoreFailures} from '../js/telegram-store.js';
test('failed processing stages survive a reload instead of restarting the download',()=>{
 const states=new Map([[1,{failed:true,failedStage:'compress',error:'No se pudo comprimir',obtained:true}],[2,{failed:true,failedStage:'upload',error:'R2 no confirmó',obtained:true,compressed:true}],[3,{complete:true,failed:false}],[4,{failed:true,failedStage:'download',error:'Other task'}]]);
 const checkpoint=storeFailureCheckpoint(states,[1,2,3]);
 assert.deepEqual(checkpoint.map(x=>x[0]),[1,2]);
 const restored=restoreStoreFailures(checkpoint,[1,2,3]);
 assert.equal(restored.get(1).obtained,true);assert.equal(restored.get(2).compressed,true);assert.equal(restored.get(1).error,'No se pudo comprimir');
 assert.equal(restoreStoreFailures(checkpoint,[3]).size,0);
});
