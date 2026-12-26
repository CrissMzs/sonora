import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {albumId} from '../js/music-metadata.js';
import {playlistAutoKey,localAutoRules} from '../js/auto-downloads.js';
import {validPlaylistCover} from '../js/playlist-cover.js';
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const segment=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const btn=(i,a,label,id='',active=false)=>`<button class="icon-btn ${active?'active':''}" data-action="${a}" data-id="${esc(id)}">${icon(i)}</button>`;
const primary=(i,a,label,id='')=>`<button class="primary" data-action="${a}" data-id="${esc(id)}">${icon(i)}${esc(label)}</button>`;
const noiseCover=src=>`<span class="noise-cover-art">${src?'<img data-noise-cover data-cover-ready src="'+esc(src)+'" alt="">':icon('music')}</span>`;
const art=t=>noiseCover(t?.cover);
const demo=(id,album,cover)=>({id,album,artist:'Artist',title:'Song '+id,cover});
const rows=[demo('1','One','one.jpg'),demo('2','One','one.jpg'),demo('3','Two','two.jpg'),demo('4','Three','three.jpg'),demo('5','Four','four.jpg'),demo('6','Five','five.jpg')];
function context({songs=rows,settings={},p={},offline=false,remote=false,mix=false}={}){
 const playlistData={id:'p',name:'Mi playlist',description:'',tracks:songs.map(t=>t.id),auto:true,...p};
 const vmctx=vm.createContext({playlistAutoKey,localAutoRules,autoCollectionScope:()=> 'device-account',route:remote?'shared-playlist:x':'playlist:p',state:{favorites:[],settings},track:id=>songs.find(t=>t.id===id),tracks:ids=>ids.map(id=>songs.find(t=>t.id===id)).filter(Boolean),playlist:()=>playlistData,albumId,validPlaylistCover,coverOf:t=>t.cover,noiseCover,art,esc,icon,btn,primary,artistReleaseRoute:()=>false,has:id=>!offline||id!=='1',offlineSearch:()=>offline,previousLabel:()=> 'Biblioteca',spotifyAttribution:()=>'<a class="playlist-spotify-origin">Spotify</a>',playlistOwnerMarkup:()=>'<button class="playlist-owner-link">Dueño</button>',playlistSummary:()=>songs.length+' canciones · 20 min',mixButton:()=>btn('vinyl','mix-toggle','Mezclas','p'),mixOn:()=>mix,progress:'',list:()=>'<div class="track-list">songs</div>',mixList:()=>'<div class="mix-track-list">songs</div>',detailVirtualList:()=>'<div id="virtual-detail"></div>',playlistSuggestionMarkup:()=>'',profileRouteInfo:()=>({kind:'shared-playlist',id:'x'}),backTo:()=>'<button class="back-link">Volver</button>',cloud:{account:()=>({id:'u'})},profileEntry:()=>({data:{playlist:playlistData,owner:{user_id:'owner',display_name:'Dueño'}}}),isCloudTrack:()=>true,sourcePlaylist:()=>true,followButton:()=>btn('plus','follow-playlist','Guardar','p'),secondary:(i,a,label,id)=>btn(i,a,label,id),sharedMixList:()=>'<div class="mix-track-list">shared</div>'});
 vm.runInContext(segment('function autoCollectionRules()','function autoCollectionTracks(')+segment('function playlistArt(','function spotifyAttribution(')+segment('function detail(target=route','function storage()')+segment('function referencePage()','function sharedMixRow('),vmctx);
 return {hero:()=>vmctx.playlistHeroArt(playlistData,songs),render:()=>remote?vmctx.referencePage():vmctx.detail()};
}
test('uses four distinct album covers in playlist order, never a fifth',()=>{
 const h=context().hero();
 assert.match(h,/data-count="4"/);
 assert.equal((h.match(/class="playlist-art-tile"/g)||[]).length,4);
 assert.equal((h.match(/one.jpg/g)||[]).length,1);
 assert(!h.includes('five.jpg'));
});
test('skips missing and identical covers, supports one, two, three and empty',()=>{
 assert.match(context({songs:[demo('1','One',''),demo('2','Two','a'),demo('3','Three','a'),demo('4','Four','b')]}).hero(),/data-count="2"/);
 assert.match(context({songs:[rows[0],rows[2],rows[3]]}).hero(),/data-count="3"/);
 assert(!context({songs:[rows[0],rows[1]]}).hero().includes('playlist-art-mosaic'));
 assert(!context({songs:[]}).hero().includes('<img'));
});
test('a valid custom cover always wins without changing list artwork or the playlist',()=>{
 const cover='data:image/jpeg;base64,/9j/AAAA';
 assert(validPlaylistCover(cover));
 const h=context({p:{cover}}).hero();
 assert(h.includes(cover));assert(!h.includes('playlist-art-mosaic'));
});
test('default detail keeps all current playlist actions and download preference',()=>{
 const h=context().render();
 for(const content of ['immersive-collection immersive-playlist','immersive-back','playlist-art-mosaic','playlist-options','edit-playlist','play-context','download-context','mix-toggle','add-tracks','reorder-playlist','data-setting="auto"','track-list','playlist-suggestions-host'])assert(h.includes(content),content);
 assert.doesNotMatch(h,/data-setting="auto"[^>]*\bchecked\b/);
 const opted=context({settings:{autoCollections:{'device-account':['playlist:p']}}}).render();
 assert.match(opted,/data-setting="auto"[^>]*\bchecked\b/);
 const legacy=context({settings:{legacyPlaylistDesign:true}}).render();
 assert(!legacy.includes('immersive-collection'));assert(!legacy.includes('playlist-art-mosaic'));assert(legacy.includes('playlist-options'));
 assert(context({mix:true}).render().includes('mix-track-list'));
 assert(context({offline:true}).render().includes('canción no disponible'));
 const songs=Array.from({length:89},(_,i)=>demo(String(i),'Album '+i,'cover'+i));
 assert(context({songs}).render().includes('id="virtual-detail"'));
});
test('shared detail uses the new header but retains read-only access and old-design option',()=>{
 const h=context({remote:true}).render();
 for(const text of ['immersive-shared-playlist','playlist-art-mosaic','play-shared','follow-playlist','share-existing-playlist','person:owner'])assert(h.includes(text),text);
 assert(!h.includes('edit-playlist'));assert(!h.includes('playlist-options'));
 assert(!context({remote:true,settings:{legacyPlaylistDesign:true}}).render().includes('immersive-collection'));
});
test('independent appearance toggle defaults off and has a persistent change handler',()=>{
 assert.match(app,/legacyPlaylistDesign:false/);
 assert.match(app,/legacyPlaylistDesign','Activar diseño anterior de playlist/);
 assert.match(app,/legacyPlaylistDesign'\]\.includes\(k\)\)\{state\.settings\[k\]=t\.checked;applyPerformance\(\);await save\(false\);render\(\)/);
 assert.match(css,/\.playlist-art-mosaic\[data-count="3"\]/);
});
