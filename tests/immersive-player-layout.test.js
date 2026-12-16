import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
 assert.match(immersive,/#now-playing:not\(:is\(\.car-active,\.now-compact,\.manual-flow,\.connections-entering,\.connections-active,\[data-moment-period\]\)\)/);
});
