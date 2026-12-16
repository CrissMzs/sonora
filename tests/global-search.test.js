import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {globalPromptAllowed,lookupGlobalCatalog,normalizeGlobalSpotify,globalRows,globalDeezerSong} from '../js/global-search.js';
import {createTabNavigation} from '../js/tab-navigation.js';
const id='a'.repeat(22);
test('only offers global discovery for a nonempty, completed local miss with session and integrated online store',()=>{
 const flags={term:'Marina',localCount:0,enabled:true,online:true,account:{id:'member'}};
 assert.equal(globalPromptAllowed(flags),true);
 for(const patch of [{term:' '},{localCount:1},{enabled:false},{online:false},{account:null},{loading:true}])assert.equal(globalPromptAllowed({...flags,...patch}),false);
});
test('Spotify searches four categories in one bounded, encoded, cancellable request',async()=>{
 const c=new AbortController(),term='El & Sol';
 const r=await lookupGlobalCatalog({query:term,provider:'spotify',signal:c.signal,spotify:async(path,sig)=>{
  assert.equal(sig,c.signal);assert.equal(new URL('https://api.spotify.com'+path).searchParams.get('q'),term);
  assert.match(path,/type=track,artist,album,playlist/);
  return {tracks:{items:[{id,name:'Song',album:{id,name:'Album'}}]},artists:{items:[{id,name:'Artist'}]},albums:{items:[{id,name:'Album'}]},playlists:{items:[null,{id,name:'Playlist'}]}};
 }});
 assert.deepEqual(Object.values(r.rows).map(x=>x.length),[1,1,1,1]);
 assert.equal(r.provider,'spotify');
});
test('Deezer normalizes all four categories, keeps album navigation IDs and isolates failed categories',async()=>{
 const calls=[];let active=0,max=0;
 const r=await lookupGlobalCatalog({query:'Joji',provider:'deezer',deezer:async(path,{q})=>{
  assert.equal(q,'Joji');calls.push(path);max=Math.max(max,++active);
  await Promise.resolve();active--;
  if(path==='search/playlist')throw Error('old worker');
  if(path==='search')return {data:[{id:1,title:'Run',artist:{id:2,name:'Joji'},album:{id:3,title:'Nectar'}}]};
  if(path==='search/artist')return {data:[{id:2,name:'Joji'}]};
  return {data:[{id:3,title:'Nectar',artist:{id:2,name:'Joji'}}]};
 }});
 assert.deepEqual(calls,['search','search/artist','search/album','search/playlist']);
 assert.equal(max,2);assert.equal(r.rows.songs[0].album.id,'d3');assert.equal(r.rows.artists[0].id,'d2');
 assert.deepEqual(r.rows.playlists,[]);assert.equal(r.errors[0].type,'playlists');
});
test('Deezer playlist and local song metadata are valid and empty/invalid IDs ignored',async()=>{
 const data=await lookupGlobalCatalog({query:'Mix',provider:'deezer',deezer:async(path)=>({data:path==='search/playlist'?[{id:22,title:'Mix',user:{name:'DJ'},nb_tracks:9,picture_big:'https://x.dzcdn.net/a'},{id:22,title:'Mix'},{id:'invalid',title:'bad'}]:[]})});
 assert.equal(data.rows.playlists.length,1);assert.equal(data.rows.playlists[0].id,'d22');assert.equal(data.rows.playlists[0].owner.display_name,'DJ');
 assert.equal(data.rows.playlists[0].tracks.total,9);
 assert.equal(globalDeezerSong({id:4,title:'Track'}).album.id,'');
 assert.equal(globalRows([{id,name:'ok'},{id,name:'duplicate'},null,{id:'bad',name:'bad'}]).length,1);
 assert.deepEqual(normalizeGlobalSpotify({tracks:{items:[{id,name:'Local',is_local:true}]}}).songs,[]);
});
test('never requests after cancellation and surfaces all-provider failure',async()=>{
 const c=new AbortController();c.abort();let called=0;
 await assert.rejects(lookupGlobalCatalog({query:'q',provider:'deezer',signal:c.signal,deezer:async()=>{called++;return {data:[]}}}));
 assert.equal(called,0);
 await assert.rejects(lookupGlobalCatalog({query:'q',provider:'deezer',deezer:async()=>{throw Error('offline')}}),/offline/);
});
test('global playlist navigation stays in Buscar; Worker whitelist and offline shell include implementation',()=>{
 const nav=createTabNavigation();nav.select('search');nav.open('store-playlist:d22');
 assert.equal(nav.current().route,'store-playlist:d22');
 assert.equal(nav.open('search',{back:true}).route,'search');
 const worker=readFileSync(new URL('../cloud/worker.js',import.meta.url),'utf8');
 const section=worker.slice(worker.indexOf("if(u.pathname==='/deezer-catalog'"),worker.indexOf("if(u.pathname==='/deezer'"));
 assert.match(section,/artist\|album\|playlist/);assert.match(section,/playlist\\\/\\d/);
 const sw=readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
 assert.ok(sw.includes("'./js/global-search.js'"));
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 assert.match(app,/entry\.route==='guest-storage'&&cloud\.account\(\)/);
 assert.match(app,/data-action="global-start"/);
 assert.match(app,/cancelGlobalSearch\(true\)/);
});

import {createDirectSearchScheduler,resolveGlobalProvider,GLOBAL_DIRECT_DELAY} from '../js/global-search.js';
import {spotifyStoreAvailable,STORE_SPOTIFY_SCOPES,saveSpotifyClientId} from '../js/spotify-import.js';
import {spotifyGet} from '../js/spotify-store.js';
test('direct search skips the OK prompt regardless of local prediction',()=>{
 const options={term:'Joji',localCount:0,enabled:true,online:true,account:{id:'member'}};
 assert.equal(globalPromptAllowed({...options,direct:true}),false);
 assert.equal(globalPromptAllowed({...options,direct:false}),true);
});
test('provider selection obeys fixed settings and Auto knows if Spotify is available or cooling down',()=>{
 assert.equal(resolveGlobalProvider('deezer',true,0,100),'deezer');
 assert.equal(resolveGlobalProvider('spotify',false,999,100),'spotify');
 assert.equal(resolveGlobalProvider('auto',true,0,100),'spotify');
 assert.equal(resolveGlobalProvider('auto',false,0,100),'deezer');
 assert.equal(resolveGlobalProvider('auto',true,150,100),'deezer');
 assert.equal(resolveGlobalProvider('auto',true,150,150),'spotify');
});
test('Spotify connection detection accepts only current account, client and complete stored scopes',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),values=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)}});
 try{
  const client='a'.repeat(32);saveSpotifyClientId(client);
  assert.equal(spotifyStoreAvailable('member'),false);
  const key='noise.spotify.authorization.v1.'+encodeURIComponent(JSON.stringify(['member',client]));
  values.set(key,JSON.stringify({refresh:'test-refresh',scopes:STORE_SPOTIFY_SCOPES.split(' ')}));
  assert.equal(spotifyStoreAvailable('member'),true);
  assert.equal(spotifyStoreAvailable('other'),false);
  values.set(key,JSON.stringify({refresh:'test-refresh',scopes:['user-library-read']}));
  assert.equal(spotifyStoreAvailable('member'),false);
  saveSpotifyClientId('b'.repeat(32));assert.equal(spotifyStoreAvailable('member'),false);
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage}
});
test('direct search debounces, deduplicates pending work, and invalidates stale timers',()=>{
 const jobs=new Map(),calls=[],removed=[];let sequence=0;
 const timer=createDirectSearchScheduler((scope,term)=>calls.push([scope,term]),{
  setTimer:(fn,delay)=>{assert.equal(delay,GLOBAL_DIRECT_DELAY);jobs.set(++sequence,fn);return sequence},
  clearTimer:id=>removed.push(id)
 });
 assert.equal(timer.schedule('a','  J '),true);
 assert.equal(timer.schedule('a','J'),false);
 timer.schedule('a','Joji');
 assert.deepEqual(removed,[1]);jobs.get(1)();assert.deepEqual(calls,[]);
 jobs.get(2)();assert.deepEqual(calls,[['a','Joji']]);
 timer.schedule('b','Rihanna');timer.cancel();jobs.get(3)();assert.equal(calls.length,1);
 timer.schedule('b','x');assert.equal(timer.schedule('b','   '),false);jobs.get(4)();assert.equal(calls.length,1);
});
test('canceled Spotify response is never presented, even if request ignored AbortSignal',async()=>{
 const c=new AbortController();
 await assert.rejects(lookupGlobalCatalog({query:'test',provider:'spotify',signal:c.signal,spotify:async()=>{c.abort();return {artists:{items:[{id,name:'Old'}]}}}}),/cancelada/);
});
test('Spotify rate limit provides Retry-After to prevent repeated requests while typing',async()=>{
 await assert.rejects(spotifyGet('/search?q=test','token',async()=>({status:429,headers:{get:()=> '42'}})),e=>e.status===429&&e.retryAfter===42);
});
test('direct mode does not enter local fuzzy search; switch uses the existing component before clear',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const source=app.slice(app.indexOf('function searchResults(){'),app.indexOf('function chips('));
 const render=new Function('query','directSearchScheduler','globalSearchCurrent','globalDirectEnabled','globalSearchScope','globalDirectPendingMarkup','createMusicSearchQuery',source+';return searchResults()');
 const jobs=[];
 assert.equal(render('Exact query',{schedule:(...args)=>jobs.push(args)},()=>false,()=>true,()=> 'scope',()=> 'pending',()=>{throw Error('local prediction was run')}),'pending');
 assert.deepEqual(jobs,[['scope','Exact query']]);
 const markup=app.slice(app.indexOf('function search(){'),app.indexOf('let pinTutorialDismissed'));
 assert.ok(markup.indexOf('globalDirectControlMarkup()')<markup.indexOf('data-action="search-clear"'));
 assert.match(app,/role="switch" id="global-direct-switch" class="playlist-auto-switch"/);
 assert.match(app,/if\(!direct\)\{rememberSearch\(\);\$\('#search-input'\)\?\.blur\(\)\}/);
 assert.match(app,/window.addEventListener\('offline',\(\)=>\{globalDirectScope='';cancelGlobalSearch\(\)/);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/id="i-deezer"/);assert.match(html,/id="i-spotify"/);
});
test('switch is temporary, keeps the query, and returns to local search when switched off',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const source=app.slice(app.indexOf('function setGlobalDirectMode(enabled)'),app.indexOf('function globalDirectPendingMarkup'));
 const simulate=new Function(source+String.raw`
 let globalDirectScope='',query='Same query',filter='genres',searchLimit=15,globalSearchEntry=null,allowed=true,cancelled=0,refreshed=0;
 const storeScope=()=> 'account';
 const globalSearchAllowed=()=>allowed;
 const globalDirectEnabled=()=>Boolean(globalDirectScope)&&allowed;
 const globalSearchCurrent=()=>Boolean(globalSearchEntry);
 const cancelGlobalSearch=()=>{cancelled++;globalSearchEntry=null};
 const refreshSearch=()=>refreshed++;
 const updateGlobalDirectUI=()=>{};
 const $$=()=>[];
 setGlobalDirectMode(true);
 const on={scope:globalDirectScope,query,filter,searchLimit,cancelled,refreshed};
 globalSearchEntry={status:'ready'};
 setGlobalDirectMode(false);
 const off={scope:globalDirectScope,query,entry:globalSearchEntry,cancelled,refreshed};
 allowed=false;setGlobalDirectMode(true);
 return {on,off,afterOffline:globalDirectScope};
 `);
 assert.deepEqual(simulate(),{on:{scope:'account',query:'Same query',filter:'all',searchLimit:40,cancelled:1,refreshed:1},off:{scope:'',query:'Same query',entry:null,cancelled:2,refreshed:2},afterOffline:''});
});

import {spotifyExisting} from '../js/spotify-store.js';
import {deezerPreviewURL} from '../js/deezer-preview.js';
const appSource=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const globalTrackSource=appSource.slice(appSource.indexOf('function globalVisibleTracks(){'),appSource.indexOf('function globalResultCard'));
const downloadSource=appSource.slice(appSource.indexOf('async function integratedDownload(el){'),appSource.indexOf('function showIntegratedSummary'));
const makeGlobalImportHarness=new Function('spotifyExisting','options','deezerPreviewURL',globalTrackSource+downloadSource+String.raw`
 const {song,local=[],pending=[],online=true,auth=true,credentials=true,stale=false,route='search',failSave=false,albumEntry=null}=options;
 const cloud={account:()=>({id:'member'}),sessionNeedsLogin:()=>!auth};
 const approvalState={uid:'member',tracks:pending},catalog=local;
 const integratedAllowed=()=>online,globalSearchAllowed=()=>online&&auth;
 const globalSearchCurrent=()=>!stale,globalSearchEntry={status:'ready',rows:{songs:[song]}};
 const parseGlobalPlaylist=r=>r.startsWith('store-playlist:')?r.split(':')[1]:null;
 const globalPlaylists=new Map([['d88',{rows:[song]}]]);
 const integratedId=v=>/^(?:[A-Za-z0-9]{22}|d\d{1,20})$/.test(String(v||''));
 const integratedDeezer=v=>/^d\d{1,20}$/.test(String(v||''));
 const esc=String,icon=x=>'<svg>'+x+'</svg>',integratedImage=()=>'<img>',globalAlbumRoute=a=>'store-album:'+a.id;
 const integratedSpotifyLink=(kind,id)=>'<a>'+id+'</a>',trackRow=t=>'<div class="track local">'+t.title+'</div>';
 const integratedCloudButton=(kind,id,album)=>'<button data-action="integrated-download" data-kind="'+kind+'" data-id="'+id+'" data-album="'+album+'">cloud</button>';
 const integratedScopeCheck=()=>{},storeScope=()=> 'member',telegramCredentials=()=>credentials;
 const integratedTask=null,integratedPending=[],integratedJournal={deferred:[]},notices=[];
 const integratedButtonActive=()=>false,integratedQueued=(kind,id,album)=>integratedPending.some(t=>t.kind===kind&&t.id===id&&t.album===album);
 const integratedLocked=()=>integratedPending.length>0,notify=t=>notices.push(t);
 const parseIntegratedRoute=r=>r.startsWith('store-album:')?{id:r.split(':')[1],local:''}:null;
 const integratedAlbums=new Map(albumEntry?[[song.album.id,albumEntry]]:[]),integratedLocalAlbum=()=>'',collectionTracks=()=>[];
 const integratedAlbumRows=e=>e.tracks.map(remote=>({remote,local:null,pending:false}));
 const albumImportPlan=(rows,album)=>({id:album,kind:'album',album});
 const crypto={randomUUID:()=> 'queue-id'};
 const persistIntegratedTask=(active,rows)=>{if(failSave)return false;integratedPending.splice(0,integratedPending.length,...rows);return true};
 let restored=0,painted=0;
 const refreshIntegratedQueue=()=>painted++,restoreIntegratedStore=()=>restored++;
 return {markup:()=>globalTrackRow(song),click:(patch={})=>integratedDownload({dataset:{kind:'track',id:song.id,album:song.album.id,...patch}}),result:()=>({tasks:integratedPending,notices,restored,painted})};
 `);
const globalImportHarness=(existing,options)=>makeGlobalImportHarness(existing,options,deezerPreviewURL);
const dzSong={id:'d1',name:'Song',artists:[{name:'Artist'}],album:{id:'d2',name:'Album'}};
const spSong={...dzSong,id:'a'.repeat(22),album:{...dzSong.album,id:'b'.repeat(22)}};
test('global remote tracks have independent import action and keep album navigation, for both providers',async()=>{
 for(const song of [dzSong,spSong]){
  const h=globalImportHarness(spotifyExisting,{song});
  assert.match(h.markup(),/data-nav="store-album:/);
  assert.ok(h.markup().includes('data-action="integrated-download" data-kind="track" data-id="'+song.id+'" data-album="'+song.album.id+'"'));
  await h.click();await h.click();
  assert.deepEqual(h.result(),{tasks:[{id:song.id,kind:'track',album:song.album.id,title:'Song',artist:'Artist',trackTitles:{[song.id]:'Song'},expected:1,queueKey:'queue-id',phase:'preparing',needsUser:false}],notices:[],restored:1,painted:1});
 }
});
test('local and approval-pending results retain the correct row without a duplicate import',async()=>{
 const existing={id:'local',title:'Song',artist:'Artist'};
 for(const [key,pattern] of [['local',/class="track local"/],['pending',/Pendiente de aprobación/]]){
  const h=globalImportHarness(spotifyExisting,{song:dzSong,[key]:[existing]});
  assert.match(h.markup(),pattern);assert.doesNotMatch(h.markup(),/data-action="integrated-download"/);
  await h.click();assert.equal(h.result().tasks.length,0);
 }
});
test('global import is rejected for missing album, mixed providers, stale results, signed-out/offline state and invalid action',async()=>{
 for(const patch of [{song:{...dzSong,album:{id:''}}},{song:{...dzSong,album:spSong.album}},{stale:true},{auth:false},{online:false},{route:'home'}]){
  const h=globalImportHarness(spotifyExisting,{song:dzSong,...patch});
  await h.click();assert.equal(h.result().tasks.length,0);
 }
 const h=globalImportHarness(spotifyExisting,{song:dzSong});
 for(const patch of [{id:'d99'},{album:'d99'},{kind:'album'}])await h.click(patch);
 assert.equal(h.result().tasks.length,0);
});
test('global playlist tracks and normal album imports share the persistent queue; refused writes do not start work',async()=>{
 const playlist=globalImportHarness(spotifyExisting,{song:dzSong,route:'store-playlist:d88'});
 await playlist.click();assert.equal(playlist.result().tasks.length,1);
 const album=globalImportHarness(spotifyExisting,{song:dzSong,route:'store-album:d2',albumEntry:{status:'ready',album:{name:'Album',artists:[{name:'Artist'}]},tracks:[dzSong]}});
 await album.click();assert.equal(album.result().tasks.length,1);
 for(const patch of [{credentials:false},{failSave:true}]){
  const h=globalImportHarness(spotifyExisting,{song:dzSong,...patch});
  await h.click();assert.equal(h.result().tasks.length,0);assert.equal(h.result().restored,0);assert.equal(h.result().notices.length,1);
 }
});

import {collectGlobalPlaylistPages,globalPlaylistPageData,planGlobalPlaylistImports} from '../js/global-search.js';
const dzPageSong=i=>({id:i,title:'Song '+i,artist:{id:1,name:'Artist'},album:{id:i+10000,title:'Album'}});
test('full playlist follows every Deezer page past the previous 1000-row display cap',async()=>{
 const offsets=[],total=1213;
 const result=await collectGlobalPlaylistPages({provider:'deezer',all:true,readPage:async offset=>{
  offsets.push(offset);return {total,data:Array.from({length:Math.min(100,total-offset)},(_,j)=>dzPageSong(offset+j+1)),next:offset+100<total?'next':null};
 }});
 assert.equal(result.rows.length,total);assert.equal(result.offset,total);assert.equal(result.more,false);assert.equal(offsets.length,13);
 assert.equal(result.rows.at(-1).id,'d1213');
});
test('pagination supports Spotify, already-loaded pages, duplicate IDs and unavailable items',async()=>{
 const first={...spSong,type:'track',is_local:false};
 const second={...first,id:'c'.repeat(22),name:'Other'};
 const result=await collectGlobalPlaylistPages({provider:'spotify',rows:[first],offset:1,all:true,readPage:async offset=>{
  assert.equal(offset,1);return {total:4,items:[{item:first},{track:second},null]};
 }});
 assert.deepEqual(result.rows.map(t=>t.id),[first.id,second.id]);assert.equal(result.skipped,1);assert.equal(result.offset,4);assert.equal(result.more,false);
 assert.equal(globalPlaylistPageData({data:[dzPageSong(1)],total:2},'deezer',0).more,true);
});
test('full import never treats incomplete, aborted, or beyond-Worker pages as complete',async()=>{
 await assert.rejects(collectGlobalPlaylistPages({provider:'deezer',all:true,readPage:async()=>({data:[],total:5})}),/no avanzó/);
 await assert.rejects(collectGlobalPlaylistPages({provider:'deezer',offset:5000,all:true,readPage:async()=>({data:[dzPageSong(5001)],next:'next'})}),/toda la playlist/);
 const c=new AbortController();
 await assert.rejects(collectGlobalPlaylistPages({provider:'deezer',all:true,signal:c.signal,readPage:async()=>{c.abort();return {data:[dzPageSong(1)]}}}),/cancelada/);
});
test('whole playlist plan skips duplicates, local, approval and already-covered jobs',()=>{
 const rows=Array.from({length:5},(_,i)=>globalDeezerSong(dzPageSong(i+1)));
 const result=planGlobalPlaylistImports([...rows,rows[0],rows[4]],{existing:t=>t.id==='d1',pending:t=>t.id==='d2',covered:t=>t.id==='d3',canImport:t=>t.id!=='d4'});
 assert.deepEqual(result.missing.map(t=>t.id),['d5']);assert.equal(result.available,1);assert.equal(result.waiting,2);assert.equal(result.unavailable,1);
});
const playlistDownloadSource=appSource.slice(appSource.indexOf('async function downloadGlobalPlaylist(id)'),appSource.indexOf('async function globalDiscoveryAction'));
const playlistImportHarness=new Function('options',playlistDownloadSource+String.raw`
 const id='d88',entry={playlist:{name:'Playlist',owner:{display_name:'Owner'},tracks:{total:4}},rows:options.rows||[],status:'ready',more:options.more??true,offset:1,provider:'deezer'};
 const globalPlaylists=new Map([[id,entry]]),route='store-playlist:'+id,scope='member',state={settings:{legacyPlaylistDesign:!!options.legacy}};
 const globalSearchAllowed=()=>true,integratedScopeCheck=()=>scope,integratedAccountScope=()=>scope,storeScope=()=>scope,telegramCredentials=()=>true,globalPlaylistJobs=()=>[],integratedTask=null,integratedPending=[];
 let writes=0,restores=0,fetches=[],notifications=[];
 const globalPlaylistPlan=e=>({missing:e.rows,unavailable:0});
 const persistIntegratedTask=(active,jobs)=>{writes++;integratedPending.push(...jobs);return !options.failSave};
 const crypto={randomUUID:()=> 'key'+Math.random()},notify=x=>notifications.push(x),refreshIntegratedQueue=()=>{},restoreIntegratedStore=()=>restores++,render=()=>{};
 const fetchGlobalPlaylist=async (id,opts)=>{fetches.push(opts);return options.complete===false?null:Object.assign(entry,{rows:options.rows||[],more:false})};
 const queueMicrotask=()=>{},integratedStatusPaint=()=>{},parseGlobalPlaylist=()=>id,backTo=()=>'<button>Back</button>',esc=String,integratedProviderLabel=()=> 'Deezer',integratedImage=()=>'<img>',icon=x=>'<svg>'+x+'</svg>',integratedSpotifyLink=()=>'<a>Deezer</a>',globalPlaylistDownloadMarkup=()=>'<button data-action="global-playlist-download">Cloud</button>',secondary=()=>'',empty=()=>'',section=(label,markup)=>markup,globalTrackRow=t=>'<div>'+t.id+'</div>';
 return {page:()=>globalPlaylistPage(),run:()=>downloadGlobalPlaylist(id),result:()=>({writes,restores,fetches,notifications,jobs:integratedPending})};
 `);
test('external playlist header uses the new immersive layout and honors the legacy setting',()=>{
 const modern=playlistImportHarness({rows:[dzSong]}).page(),legacy=playlistImportHarness({rows:[dzSong],legacy:true}).page();
 assert.match(modern,/immersive-collection immersive-playlist immersive-external-playlist/);
 assert.match(modern,/immersive-back/);assert.match(modern,/global-playlist-download/);assert.match(modern,/d1/);
 assert.doesNotMatch(legacy,/immersive-collection/);assert.match(legacy,/global-playlist-download/);
});
test('playlist cloud enqueues only after complete pagination, in one persistent write',async()=>{
 const h=playlistImportHarness({rows:[dzSong,globalDeezerSong(dzPageSong(2))]});
 await h.run();const r=h.result();
 assert.deepEqual(r.fetches,[{more:true,all:true}]);assert.equal(r.writes,1);assert.equal(r.restores,1);assert.equal(r.jobs.length,2);
 assert(r.jobs.every(t=>t.kind==='track'&&t.playlistId==='d88'&&t.playlistTotal===2&&t.expected===1));
 const failed=playlistImportHarness({complete:false,rows:[dzSong]});await failed.run();assert.equal(failed.result().writes,0);
 const alreadyComplete=playlistImportHarness({more:false,rows:[dzSong]});await alreadyComplete.run();assert.equal(alreadyComplete.result().fetches.length,0);
 const failedWrite=playlistImportHarness({failSave:true,rows:[dzSong]});await failedWrite.run();assert.equal(failedWrite.result().restores,0);
});
