import test from 'node:test';
import assert from 'node:assert/strict';
import {paletteFor,oledPalette,oledDynamicPalette,contrast} from '../js/appearance.js';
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
