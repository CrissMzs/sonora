import test from 'node:test';
import assert from 'node:assert/strict';
import {createHomeRecents,recentCards,recentEntry} from '../js/home-recents.js';
import {readFileSync} from 'node:fs';
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
const t=id=>({id,title:id});
const album={kind:'album',route:'album:a'},playlist={kind:'playlist',route:'playlist:p'};
const resolveTrack=id=>id==='missing'?null:t(id);
const resolveCollection=key=>key==='playlist:p'||key==='album:a'?{key,kind:key.split(':')[0],track:t('cover')}:null;
test('records actual origin and groups repeated album and playlist plays, with standalone tracks',()=>{
 const history=createHomeRecents(()=> 'user',{storage:mem()});
 history.record(t('1'),album);history.record(t('2'),album);history.record(t('1'),playlist);history.record(t('3'),playlist);history.record(t('4'),{kind:'all'});
 const result=recentCards(history.list(),['3','2','1','old'],{resolveTrack,resolveCollection});
 assert.deepEqual(result.map(x=>x.key),['song:4','playlist:p','album:a','song:old']);
});
test('direct and automatic plays are not attributed to a collection',()=>{
 assert.equal(recentEntry(t('a'),{...album,single:true}).route,null);
 assert.equal(recentEntry({...t('a'),autoFlow:true},playlist).route,null);
 assert.equal(recentEntry(t('a'),{kind:'playlist',route:'artist:x'}).route,null);
});
test('history is private per account and survives reloads, newest collection first',()=>{
 const storage=mem();let account='one';let h=createHomeRecents(()=>account,{storage});
 h.record(t('1'),album);h.record(t('1'),playlist);h.record(t('1'),album);
 assert.deepEqual(h.list().map(x=>x.route),['album:a','playlist:p']);account='two';assert.deepEqual(h.list(),[]);
 h.record(t('2'),null);h=createHomeRecents(()=>account,{storage});assert.equal(h.list()[0].id,'2');account='one';assert.equal(h.list()[0].route,'album:a');
});
test('deleted or unavailable collection falls back to the available song, not phantom cards',()=>{
 const events=[{id:'missing',route:'playlist:deleted'},{id:'a',route:'album:deleted'}];
 assert.deepEqual(recentCards(events,[],{resolveTrack,resolveCollection}).map(x=>x.key),['song:a']);
});
test('Home and expanded Recientes use navigation for collections, not play commands',()=>{
 const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 assert.match(source,/function homeRecentCards[\s\S]*?groupCard\(albumName\(item.track\)[\s\S]*?data-nav="\$\{esc\(item.key\)\}"/);
 assert.match(source,/section\('Recientes',homeRecentCards\(recent\),'recent'\)/);
 assert.match(source,/case 'current-album':[\s\S]*?playerSheet.close\(\);navigate\(target,\{owner:'library'\}\)/);
 assert.match(source,/data-nav="playlist:\$\{esc\(p.id\)\}"/);
});
test('motion uses one active surface, releases on switch and retains private album slot',()=>{
 const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 assert.match(source,/if\(target!==activeMotion\)\{stopActiveMotion\(\);activeMotion=target\}/);
 assert.match(source,/albumMotionObserver=new IntersectionObserver/);
 assert.match(source,/motionSheet.hidden&&albumMotionVisible&&albumMotionHost/);
 assert.match(source,/car\?carAnimatedArtwork:animatedArtwork/);
 const patch=readFileSync(new URL('../js/dom-patch.js',import.meta.url),'utf8');
 assert.match(patch,/data-noise-motion-slot.*motionArtist===next.dataset.motionArtist/);
});
test('all three layout toggles default to new layouts, and full, compact and car titles open albums',()=>{
 const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(source,/legacyPlayerDesign:false,legacyAlbumDesign:false,legacyArtistDesign:false/);
 for(const id of ['full-title','compact-title','car-title'])assert.match(html,new RegExp('id="'+id+'"[^>]*data-action="current-album"'));
 for(const id of ['legacyPlayerDesign','legacyAlbumDesign','legacyArtistDesign'])assert(source.includes(id));
});
