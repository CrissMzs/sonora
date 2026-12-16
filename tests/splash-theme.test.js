import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const code=html.match(/<script id="noise-splash-bootstrap">([\s\S]*?)<\/script>/)[1];
function boot(saved,systemDark=false){
 const props={},root={dataset:{},style:{setProperty(k,v){props[k]=v}}};
 const meta={setAttribute(){}};
 runInNewContext(code,{document:{documentElement:root,querySelector:()=>meta},localStorage:{getItem:k=>k.endsWith('.theme')?JSON.stringify(saved):'#abc123'},matchMedia:()=>({matches:systemDark})});
 return {props,mode:root.dataset.theme};
}
test('splash restores mode and accent before CSS loads',()=>{
 assert.equal(boot({mode:'oled',dark:true,background:'#161620'}).props['--splash-bg'],'#000000');
 assert.equal(boot({mode:'dark',dark:true,background:'#202030'}).props['--splash-bg'],'#202030');
 assert.equal(boot({mode:'light',dark:false}).props['--splash-bg'],'#ffffff');
 assert.equal(boot({mode:'system',dark:false},true).props['--splash-bg'],'#171520');
 assert.equal(boot({mode:'system',dark:true},false).props['--splash-bg'],'#ffffff');
 assert.equal(boot({mode:'oled',dark:true}).props['--splash-accent'],'#abc123');
});

test('La pantalla de carga aplica el fondo y el acento del tema a las ondas',()=>{
 const splash=html.match(/#noise-splash\{([^}]+)\}/)[1];
 assert.match(splash,/background:var\(--splash-bg,/);
 assert.match(splash,/color:var\(--splash-accent,/);
 assert.match(html,/#noise-splash i\{[^}]*background:currentColor/);
});
