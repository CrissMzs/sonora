import test from 'node:test';
import assert from 'node:assert/strict';
import {shareableLines,toggleLine,wrapText,fitLyrics,cardColors} from '../js/lyrics-share.js';
test('share uses loaded lyrics and ignores silent gaps',()=>{assert.deepEqual(shareableLines({lines:[{text:'Primera\nSegunda'},{text:''},{text:'Tercera'}]}),['Primera','Segunda','Tercera']);assert.deepEqual(shareableLines({plain:'\nUna\n\nDos'}),['Una','Dos'])});
test('one to three lines, original order and deselection',()=>{let s=[];for(const i of [4,1,3,2])s=toggleLine(s,i,5);assert.deepEqual(s,[1,3,4]);assert.deepEqual(toggleLine(s,3,5),[1,4]);assert.deepEqual(toggleLine(s,99,5),s)});
test('adaptive typography and wrapping long words',()=>{const measure=(t,size)=>Array.from(t).length*size*.5;const a=fitLyrics(['Una frase'],measure),b=fitLyrics(Array(3).fill('Una frase de ejemplo bastante más extensa '.repeat(5)),measure);assert.ok(a.size>b.size);assert.ok(b.groups.flat().every(x=>measure(x,b.size)<=888));assert.deepEqual(wrapText('abcdefgh',t=>t.length,3),['abc','def','gh'])});
test('foreground contrast',()=>{assert.equal(cardColors([5,5,5]).foreground,'#ffffff');assert.equal(cardColors([245,245,245]).foreground,'#080808')});
