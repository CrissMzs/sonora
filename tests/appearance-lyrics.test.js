import test from 'node:test';
import assert from 'node:assert/strict';
import {paletteFor,oledPalette,oledDynamicPalette,contrast,normalizeLiquidGlass,liquidGlassTokens,createAppearance} from '../js/appearance.js';
import {selectLyrics,japaneseLyricScore} from '../js/lyrics.js';
test('OLED palette uses true black independently of the chosen accent',()=>{
 for(const palette of ['lavender','rose','dynamic']){
  const original=paletteFor(palette,true,[[80,120,160],[180,150,80]]);
  const oled=oledPalette(original);
  assert.equal(oled['--bg'],'#000000');assert.equal(oled['--panel'],'#000000');
  if(original)assert.equal(oled['--accent'],original['--accent']);
 }
});
test('Japanese original beats romanized recording without changing timestamps',()=>{
 const track={id:'1',title:'Song',artist:'Artist',album:'Album',duration:180};
 const base={trackName:'Song',artistName:'Artist',albumName:'Album',duration:180};
 const roman={...base,id:1,syncedLyrics:'[00:10.00] Kimi no koe'};
 const japanese={...base,id:2,syncedLyrics:'[00:10.00] 君の声'};
 assert.equal(selectLyrics(track,[roman,japanese],false,false).id,1);
 const row=selectLyrics(track,[roman,japanese],false,true);
 assert.equal(row.id,2);assert.equal(row.lines[0].time,10);
 assert.equal(japaneseLyricScore({plain:'中文歌詞'}),0);
 assert.equal(selectLyrics(track,[roman],false,true).id,1);
});

test('OLED dynamic palette keeps the cover hue and readable accents without a pastel tint',()=>{const parse=h=>h.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));for(const source of [[29,75,30],[180,32,39],[45,52,170],[10,10,10],[228,160,27],[240,240,240]]){const colors=[source,source],v=oledDynamicPalette(colors),accent=parse(v['--accent']);assert.equal(v['--bg'],'#000000');assert.equal(v['--panel'],'#000000');for(const key of ['--bg','--soft','--accent-soft','--raised'])assert(contrast(accent,parse(v[key]))>=4.5);assert(contrast(accent,parse(v['--on-accent']))>=4.5);if(source[1]>source[0]&&source[1]>source[2])assert(accent[1]>accent[0]&&accent[1]>accent[2]);if(source[0]>source[1]&&source[0]>source[2])assert(accent[0]>accent[1]&&accent[0]>accent[2])}const cover=[[41,125,50],[41,125,50]],v=oledDynamicPalette(cover),normal=paletteFor('dynamic',true,cover);assert.notEqual(v['--accent'],normal['--accent']);assert.equal(oledDynamicPalette(null),null)});

test('Liquid Glass defaults to zero and scales continuously',()=>{assert.equal(normalizeLiquidGlass(undefined),0);assert.equal(normalizeLiquidGlass(-10),0);assert.equal(normalizeLiquidGlass(130),100);assert.equal(liquidGlassTokens(0)['--glass-blur'],'0.00px');assert.equal(liquidGlassTokens(50,50)['--glass-blur'],'11.00px');assert.equal(liquidGlassTokens(100,0)['--glass-clear'],'65.00%')});
test('Glass disable removes all opt-in variables without changing palette',()=>{const vars=new Map(),root={dataset:{},style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)}};const app=createAppearance(root,null,()=>({theme:'dark',palette:'rose'}));app.apply();const original=new Map(vars);app.applyGlass(75);assert.equal(root.dataset.liquidGlass,'on');app.applyGlass(0);assert.equal(root.dataset.liquidGlass,undefined);assert.deepEqual(vars,original)});

test('Glass frost is independent of refraction and zero disables blur',()=>{assert.equal(liquidGlassTokens(40,0)['--glass-blur'],'0.00px');assert.equal(liquidGlassTokens(40,100)['--glass-blur'],'22.00px');assert.equal(liquidGlassTokens(0,100)['--glass-blur'],'0.00px');assert.equal(liquidGlassTokens(40,0)['--glass-clear'],'26.00%');assert.equal(liquidGlassTokens(40,100)['--glass-clear'],'10.00%')});

test('Explicit glass switch restores original palette without losing sliders',()=>{const vars=new Map(),root={dataset:{},style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)}},settings={theme:'dark',palette:'rose',liquidGlass:60,useLiquidGlass:false},app=createAppearance(root,null,()=>settings);app.apply();const original=new Map(vars);settings.useLiquidGlass=true;app.apply();assert.equal(root.dataset.liquidGlass,'on');settings.useLiquidGlass=false;app.apply();assert.deepEqual(vars,original);assert.equal(settings.liquidGlass,60)});
