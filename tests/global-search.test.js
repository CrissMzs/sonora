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
