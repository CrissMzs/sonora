import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLyrics} from '../js/lyrics.js';

// The layout controller is exercised with actual event dispatch and movable
// nodes. The lyric fetch/paint loops remain sleeping for a hidden document.
class Element extends EventTarget{
 constructor(){super();this.children=[];this.selectors=new Map();this.attrs=new Map();this.hidden=false;
  const names=new Set();this.classList={contains:k=>names.has(k),toggle:(k,on)=>on?names.add(k):names.delete(k),remove:(...keys)=>keys.forEach(k=>names.delete(k))};
  const props=new Map();this.style={setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)};
 }
 querySelector(s){return this.selectors.get(s)||null}
 querySelectorAll(){return []}
 get nextSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]||null}
 append(...items){for(const v of items)this.insertBefore(v,null)}
 prepend(v){this.insertBefore(v,this.children[0]||null)}
 insertBefore(v,before){if(v.parentNode){const a=v.parentNode.children;a.splice(a.indexOf(v),1)};const i=before?this.children.indexOf(before):this.children.length;assert.notEqual(i,-1);this.children.splice(i,0,v);v.parentNode=this}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attrs.set(k,String(v))}
 getBoundingClientRect(){return {top:0,left:0,bottom:10,right:10,width:10,height:10}}
 matches(s){return s.split(',').some(k=>this.classList.contains(k.slice(1)))}
 click(){this.dispatchEvent(new Event('click'))}
}
test('lyrics button reparents the existing panel and waves, and restores them on setting, rotation, and special mode changes',()=>{
 const globals=['document','window','matchMedia','innerWidth','innerHeight'];const old=Object.fromEntries(globals.map(k=>[k,globalThis[k]]));
 const doc=new Element();doc.hidden=true;doc.documentElement={dataset:{}};doc.body=new Element();globalThis.document=doc;globalThis.window=new Element();globalThis.innerWidth=430;globalThis.innerHeight=932;
 const media=new EventTarget();media.matches=true;const reduced=new EventTarget();reduced.matches=true;globalThis.matchMedia=q=>q.includes('max-width')?media:reduced;
 try{
  const sheet=new Element(),stage=new Element(),meta=new Element(),art=new Element(),album=new Element(),backdrop=new Element(),toggle=new Element(),download=new Element(),share=new Element(),home=new Element(),panel=new Element(),wave=new Element(),content=new Element(),status=new Element(),source=new Element(),label=new Element(),after=new Element();
  sheet.selectors=new Map([['.now-art-space',stage],['.now-meta',meta],['#full-art',art],['.now-lyrics-album',album],['.now-lyrics-backdrop',backdrop],['[data-lyrics-share-inline]',share],['[data-lyrics-toggle]',toggle],['.now-tools [data-action="download-current"]',download]]);
  panel.selectors=new Map([['.lyrics-lines',content],['.lyrics-status',status],['.lyrics-source',source],['.lyric-waves',wave]]);
  for(const key of ['[data-wave-front]','[data-wave-back]','[data-wave-stroke]'])wave.selectors.set(key,new Element());
  album.selectors.set('strong',label);panel.closest=()=>sheet;home.append(panel,after);panel.append(content,wave,status,source);stage.append(art,album,share);
  let legacy=false,prepares=0;const player={track:{id:'1',title:'Test',album:'Album',artist:'Artist',duration:100},audio:{paused:true,ended:false},prepareVisualAudio(){prepares++}};
  const lyrics=createLyrics({panel,player,canFetch:()=>false,legacyLayout:()=>legacy,cover:()=>'/cover.jpg'});
  lyrics.update(player.track,true);
  assert.equal(toggle.hidden,false);assert.equal(download.hidden,true);assert.equal(panel.parentNode,home);
  toggle.click();
  assert.equal(prepares,1);assert.equal(sheet.classList.contains('lyrics-open'),true);assert.equal(toggle.attrs.get('aria-pressed'),'true');
  assert.equal(panel.parentNode,stage);assert.equal(wave.parentNode,meta);assert.equal(share.hidden,false);assert.equal(label.textContent,'Album');
  toggle.click();assert.equal(panel.parentNode,home);assert.equal(panel.nextSibling,after);assert.equal(wave.parentNode,panel);assert.equal(share.hidden,true);
  toggle.click();legacy=true;doc.dispatchEvent(new Event('noise:motion-preferences'));assert.equal(toggle.hidden,true);assert.equal(download.hidden,false);assert.equal(panel.parentNode,home);
  legacy=false;doc.dispatchEvent(new Event('noise:motion-preferences'));toggle.click();media.matches=false;media.dispatchEvent(new Event('change'));assert.equal(toggle.hidden,true);assert.equal(panel.parentNode,home);
  media.matches=true;media.dispatchEvent(new Event('change'));toggle.click();sheet.classList.toggle('manual-flow',true);lyrics.update(player.track,true);assert.equal(toggle.hidden,true);assert.equal(panel.parentNode,home);
  sheet.classList.toggle('manual-flow',false);lyrics.update(player.track,true);toggle.click();sheet.dispatchEvent(new Event('noise:player-close'));assert.equal(panel.parentNode,home);assert.equal(sheet.classList.contains('lyrics-open'),false);
 }finally{for(const k of globals){if(old[k]===undefined)delete globalThis[k];else globalThis[k]=old[k]}}
});
test('the share action uses the current lyric snapshot, and the original download remains accessible',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../css/player-132.css',import.meta.url),'utf8'),lyrics=readFileSync(new URL('../js/lyrics.js',import.meta.url),'utf8');
 assert.match(app,/legacyLyricsDesign:false/);assert.match(app,/Activar diseño anterior de letras/);
 assert.match(html,/data-lyrics-share-inline aria-label="Compartir letra"/);assert.match(lyrics,/inlineShare\?\.addEventListener\('click',\(\)=>sharing\?\.open\(\)\)/);
 assert.match(css,/lyrics-layout\.lyrics-open #full-art \.noise-cover-controls:not\(\.noise-cover-bookmark\)\{display:none\}/);
 assert.match(css,/lyrics-layout \.now-extras #lyrics-panel\{display:none!important\}/);
 assert.match(app,/songMenuRow\('download','quality-menu','Descargar canción'/);
});
