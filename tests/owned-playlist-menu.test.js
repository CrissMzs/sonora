import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const segment=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
function render(id,{pinned=false}={}){
 let captured=null,notices=[];
 const p={id:'mine',name:'A & <B>',description:'"details"',tracks:['one','two'],spotifyCover:{id:'spot'}};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const form={};const file={addEventListener(){}};
 const ctx=vm.createContext({playlist:id=>id===p.id?p:null,playlistOrder:()=>({pinned}),playlistSummary:()=> '2 canciones · 7 min',esc,icon:n=>'<svg data-icon="'+n+'"></svg>',playlistArt:()=>'<span>cover</span>',spotifyAttribution:()=>'<a>Spotify</a>',validPlaylistCover:()=>true,dialog:(title,html)=>captured={title,html},notify:m=>notices.push(m),cloud:{account:()=>({id:'u'})},$:sel=>sel==='#playlist-form'?form:file});
 vm.runInContext(segment('function playlistOptions(id)','async function changePlaylistPin(')+segment('function editPlaylist(id)','function setPlaylistCoverMenu('),ctx);
 vm.runInContext('playlistOptions('+JSON.stringify(id)+')',ctx);
 if(id==='')vm.runInContext('editPlaylist("")',ctx);
 return {captured,notices,form};
}
test('own playlist ellipsis opens the single editable menu with existing actions',()=>{
 const {captured,form}=render('mine');assert.equal(captured.title,'A & <B>');assert.equal(form._coverAccount,'u');
 const h=captured.html;for(const content of ['Opciones de playlist','2 canciones · 7 min','Fijar playlist','data-action="playlist-pin"','data-action="playlist-code-share"','data-action="delete-playlist"','data-icon="share"','Guardar','value="A &amp; &lt;B&gt;"','value="&quot;details&quot;"'])assert(h.includes(content),content);
});
test('pinned playlist offers unpin; new and missing playlists do not get destructive own actions',()=>{
 assert(render('mine',{pinned:true}).captured.html.includes('Desfijar playlist'));
 const fresh=render('').captured.html;assert(!fresh.includes('data-action="delete-playlist"'));assert(!fresh.includes('data-action="playlist-code-share"'));
 assert.equal(render('not-owned').captured,null);
});
test('cover chooser starts closed with remove and select actions; toggle updates ARIA',()=>{
 const {captured}=render('mine');assert.match(captured.html,/id="playlist-cover-submenu"[^>]+hidden/);
 assert(captured.html.includes('Eliminar portada'));assert(captured.html.includes('Seleccionar archivo'));assert(captured.html.includes('accept="image/*"'));
 const panel={hidden:true},trigger={setAttribute(name,value){this[name]=value}},form={querySelector:selector=>selector==='#playlist-cover-submenu'?panel:trigger};
 const ctx=vm.createContext({form,$:()=>form});vm.runInContext(segment('function setPlaylistCoverMenu(','document.addEventListener(\'click\',e=>{const panel=$('),ctx);
 vm.runInContext('setPlaylistCoverMenu(true,form)',ctx);assert.equal(panel.hidden,false);assert.equal(trigger['aria-expanded'],'true');
 vm.runInContext('setPlaylistCoverMenu(false,form)',ctx);assert.equal(panel.hidden,true);assert.equal(trigger['aria-expanded'],'false');
});
test('detail, row, home and sidebar entry points use the same own playlist ellipsis action',()=>{
 assert.match(app,/function playlistRowOptions\(p\)[\s\S]*?btn\('more','playlist-options','Opciones de playlist',p\.id\)/);
 assert.match(app,/personal-playlist-more[^\n]*?btn\('more','playlist-options'/);
 assert.match(app,/side-owned-playlist[^\n]*?btn\('more','playlist-options'/);
 assert.match(app,/\$\{p\?btn\('more','playlist-options','Opciones de playlist',p\.id\):''\}/);
 assert.match(app,/case 'playlist-code-share':await openPlaylistCodeShare\(id\)/);
 assert.match(index,/<symbol id="i-share"/);
 assert.match(css,/#dialog:has\(\.owned-playlist-menu\)/);
 assert.match(css,/\.owned-playlist-cover-submenu\[hidden\]\{display:none!important\}/);
});
