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
