import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DJ_COMMANDS,parseDJIntent,localDJCommand} from '../js/noise-ai.js';
const p={Artist:[],Album:[],Genre:['Rock'],response:'Vamos con rock.'};
test('no generic search command; empty routes to nodes',()=>{assert.equal(DJ_COMMANDS.includes('search'),false);assert.equal(parseDJIntent(JSON.stringify({...p,comand:''}),true,true).comand,'');assert.equal(parseDJIntent(JSON.stringify({...p,comand:'search'}),true,true).comand,'');assert.equal(localDJCommand('Mi top musical').comand,'top_music')});
test('valid specific actions and reject unknown',()=>{for(const comand of DJ_COMMANDS)assert.equal(parseDJIntent(JSON.stringify({...p,comand}),true,true).comand,comand);assert.throws(()=>parseDJIntent(JSON.stringify({...p,comand:'other'}),true,true))});
test('server prompt excludes search and schema allows empty',()=>{const code=readFileSync(new URL('../supabase/functions/noise-ai/index.ts',import.meta.url),'utf8');const part=code.slice(code.indexOf('const DJ_LIMITS='),code.indexOf('Deno.serve('));const api=new Function(part+';return {djInitialization,djSchema,validDJPacket}')();assert.equal(api.djInitialization(true,true).includes('search'),false);assert.equal(api.djSchema(true,true).properties.comand.enum.includes(''),true);assert.equal(api.validDJPacket({...p,comand:'top_music'},true,true),true);assert.equal(api.validDJPacket({...p,comand:''},true,true),true);assert.equal(api.validDJPacket({...p,comand:'search'},true,true),false)});
