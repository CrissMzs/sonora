import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compactPlayerThreshold,compactPlayerMode} from '../js/player-compact.js';
const css=readFileSync(new URL('../css/player-132.css',import.meta.url),'utf8');
const immersive=css.slice(css.indexOf('/* Edge-to-edge artwork;'));
function rule(selector){
 const match=immersive.split('\n').find(line=>line.includes(selector+'{'));
 assert.ok(match,'Missing immersive rule '+selector);
 return match.slice(match.indexOf('{')+1,match.lastIndexOf('}'));
}
test('immersive artwork has a definite height: WebKit cannot center a zero-height absolute grid child',()=>{
 const row=rule('.now-art-space'),canvas=rule('.now-art-space #full-art');
 assert.match(row,/display:block/);
 assert.match(row,/(?:^|;)height:100%/);
 assert.match(canvas,/position:absolute;display:block/);
 assert.match(canvas,/height:calc\(100% \+ var\(--immersive-bleed-top\) \+ var\(--immersive-bleed-bottom\)\)/);
 assert.match(canvas,/min-height:1px/);
 assert.doesNotMatch(canvas,/(?:^|;)height:auto/);
});
test('image and video fill the same canvas with identical crop and a shared gradient',()=>{
 const image=rule('#full-art-image'),crop=rule('#full-art-image img'),video=rule('#full-art>.noise-animated-cover'),gradient=rule('#full-art::after');
 for(const layer of [image,video])assert.match(layer,/inset:0;[^}]*width:100%;height:100%/);
 for(const layer of [crop,video])assert.match(layer,/object-fit:cover;object-position:center 36%/);
 assert.match(gradient,/z-index:3;pointer-events:none/);
 assert.match(gradient,/var\(--immersive-bg\) 100%/);
 assert.match(rule('.now-primary'),/background:var\(--immersive-bg\)/);
 assert.match(css,/#full-art\.motion-cover-playing > #full-art-image:not\(\.cover-spinning\)\{opacity:0\}/);
});
test('legacy player and special layouts are excluded from immersive overrides',()=>{
 assert.match(immersive,/:root:not\(\[data-legacy-player-design=true\]\)/);
 assert.match(immersive,/#now-playing:not\(:is\(\.car-active,\.manual-flow,\.connections-entering,\.connections-active,\[data-moment-period\]\)\)/);
});

test('compact threshold switches once; the immersive measuring geometry is unchanged in both states',()=>{
 const t=compactPlayerThreshold(636,932,111);
 assert.equal(compactPlayerMode(t.enter-1,t,false),false);
 assert.equal(compactPlayerMode(t.enter,t,false),true);
 assert.equal(compactPlayerMode(t.enter-1,t,true),true);
 assert.equal(compactPlayerMode(t.exit,t,true),false);
 assert.match(rule('.now-primary'),/--immersive-compact-snap:1/);
 assert.doesNotMatch(immersive,/not\(:is\([^)]*\.now-compact/);
 const sheet=readFileSync(new URL('../js/player-sheet.js',import.meta.url),'utf8');
 assert.match(sheet,/const animateSwitch=animate&&!reduced\(\)&&!snap/);
 assert.match(sheet,/if\(animateSwitch\)\{animateFrom/);
 assert.match(immersive,/.now-extras\{transition:none\}/);
});
test('EQ and K share the bookmark height, with conversion details opening downward',()=>{
 const bookmark=rule('#full-art .noise-cover-bookmark'),badges=rule('#full-art .noise-cover-controls:not(.noise-cover-bookmark)');
 assert.match(bookmark,/left:var\(--immersive-pad\);right:auto;top:var\(--immersive-badge-top\)/);
 assert.match(badges,/top:var\(--immersive-badge-top\);right:var\(--immersive-pad\)/);
 assert.match(badges,/bottom:auto;min-height:30px;flex-direction:row;align-items:center/);
 assert.match(rule('#full-art .noise-cover-controls:not(.noise-cover-bookmark) .noise-k-tooltip'),/top:calc\(100% \+ 6px\);bottom:auto/);
});
test('installed iOS app extends artwork behind status icons and offsets controls separately',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const styles=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
 assert.match(html,/name="viewport"[^>]*viewport-fit=cover/);
 assert.match(html,/name="apple-mobile-web-app-capable" content="yes"/);
 assert.match(html,/name="apple-mobile-web-app-status-bar-style" content="black-translucent"/);
 assert.match(rule('.now-primary'),/--immersive-bleed-top:calc\(env\(safe-area-inset-top,0px\) \+ /);
 assert.match(css,/#now-playing \.now-primary\s*\{[^}]*padding:calc\(env\(safe-area-inset-top,0px\) \+ /);
 assert.match(styles,/@media \(display-mode:standalone\)\s*\{\s*html::after\{[^}]*pointer-events:none[^}]*env\(safe-area-inset-top,0px\)/);
});

test('iPhone instalado cubre la pantalla desde el inicio y descarta la altura vertical al girar',()=>{
 const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const setup=source.slice(source.indexOf('function installPhoneViewport'),source.indexOf('// iOS moves/resizes'));
 const invoke=new Function('navigator','document','window','screen','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout','matchMedia','size',
  'let {innerWidth,innerHeight}=size;'+setup+';return (w,h)=>{innerWidth=w;innerHeight=h;window.resize()}');
 const props={},root={dataset:{},style:{setProperty:(k,v)=>props[k]=v,removeProperty:k=>delete props[k]}};
 const window={addEventListener(k,fn){this[k]=fn}};
 const run=standalone=>invoke({standalone,userAgent:'iPhone'},{documentElement:root,addEventListener(){}},window,{width:430,height:932},fn=>fn(),()=>{},()=>{},()=>{},()=>({matches:false}),{innerWidth:430,innerHeight:873});
 run(false);
 assert.equal(props['--phone-height'],undefined);
 const resize=run(true);
 assert.equal(props['--phone-height'],'932px');
 resize(932,430);
 assert.equal(props['--phone-height'],undefined);
 resize(430,932);
 assert.equal(props['--phone-height'],'932px');
});

test('cover selector migrates the old switch and keeps explicit choices',async()=>{
 const {playerCoverStyle,createCoverStyleResolver}=await import('../js/player-compact.js');
 assert.equal(playerCoverStyle({legacyPlayerDesign:true}),'previous');
 assert.equal(playerCoverStyle({legacyPlayerDesign:false}),'new');
 assert.equal(playerCoverStyle({legacyPlayerDesign:true,playerCoverStyle:'hybrid'}),'hybrid');
 const resolve=createCoverStyleResolver();
 assert.equal(resolve({playerCoverStyle:'previous'},{trackKey:'a',playing:true}),true);
 assert.equal(resolve({playerCoverStyle:'new'},{trackKey:'a',playing:false}),false);
});
test('hybrid uses a verified playing cover and falls back on misses, rotation/compaction and disabled animation',async()=>{
 const {createCoverStyleResolver}=await import('../js/player-compact.js');
 const resolve=createCoverStyleResolver(),settings={playerCoverStyle:'hybrid'};
 assert.equal(resolve(settings,{trackKey:'a'}),true);
 assert.equal(resolve(settings,{trackKey:'a',playing:true}),false);
 assert.equal(resolve(settings,{trackKey:'a',compact:true}),false,'hold layout while decoder is suspended');
 assert.equal(resolve(settings,{trackKey:'b',compact:true}),true,'never inherit another song’s layout');
 assert.equal(resolve(settings,{trackKey:'b',playing:true}),false);
 assert.equal(resolve(settings,{trackKey:'b',enabled:false,playing:true}),true);
 assert.equal(resolve(settings,{trackKey:'b',playing:true}),false);
 assert.equal(resolve(settings,{trackKey:'b'}),true,'error or missing animation');
});
