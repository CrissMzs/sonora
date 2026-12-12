import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('startup recovery functions are imported from the actual database module',()=>{const app=read('js/app.js'),db=read('js/database.js');assert.match(app,/import\s*\{[^}]*getRecovery[^}]*putRecovery[^}]*readStartupLocal[^}]*\}\s*from '\.\/database\.js'/);assert.doesNotMatch(app,/import\s*\{[^}]*getRecovery[^}]*\}\s*from '\.\/playback-origin\.js'/);for(const name of ['getRecovery','putRecovery','readStartupLocal'])assert.match(db,new RegExp('export (?:const|function) '+name+'\\b'))});
test('startup deadlines reject pending local reads and allow immediate reads',async()=>{const db=read('js/database.js'),code=db.slice(db.indexOf('export function readStartupLocal')).replace('export function','function');const readLocal=new Function(code+';return readStartupLocal')();assert.equal(await readLocal(Promise.resolve(7),100),7);await assert.rejects(readLocal(new Promise(()=>{}),10),/ocupado/)});

test('player controls iterate a collection, never a single DOM element',()=>{const app=read('js/app.js');const block=app.slice(app.indexOf('function updatePlayer('),app.indexOf('function updateUpcoming('));assert.ok(block.length>0);assert.ok(block.includes("for(const b of $$('[data-action=\"toggle\"]'))"));assert.ok(!block.includes("for(const b of $('[data-action=\"toggle\"]'))"));});
