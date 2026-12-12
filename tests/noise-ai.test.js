import test from 'node:test';
import assert from 'node:assert/strict';
import {readAI,parseDJIntent,resolveDJIntent,shouldRefillDJ,DJ_BATCH_MIN,DJ_BATCH_MAX} from '../js/noise-ai.js';
test('DJ opt-in defaults to false',()=>{globalThis.localStorage={getItem:()=>JSON.stringify({provider:'gemini',credentials:{gemini:'sealed'}})};assert.equal(readAI('test').useDJ,false);globalThis.localStorage={getItem:()=>JSON.stringify({useDJ:true})};assert.equal(readAI('test').useDJ,true)});
test('strict JSON only',()=>{assert.deepEqual(parseDJIntent('{"Artist":["Yeyo","YEYO"],"Genre":["Reggaetón"]}'),{Artist:['Yeyo'],Album:[],Genre:['Reggaetón']});assert.throws(()=>parseDJIntent('hola {"Artist":[]}'));assert.throws(()=>parseDJIntent('{"Tracks":[1]}'));assert.throws(()=>parseDJIntent('{"Artist":[1]}'))});
test('remote only receives original prompt and stops after success',async()=>{let calls=0;const result=await resolveDJIntent('Música de antro',{signal:new AbortController().signal,generate:async(kind,context)=>{calls++;assert.equal(kind,'dj_intent_v2');assert.equal(context,'Música de antro');return {text:'{"Artist":["Yeyo"],"Album":[],"Genre":[],"response":"Vamos con Yeyo."}'}}});assert.equal(calls,1);assert.deepEqual(result.Artist,['Yeyo'])});
test('retries beyond two until valid; disabled means zero attempts',async()=>{let calls=0;const options={signal:new AbortController().signal,generate:async()=>{if(++calls<4)throw Error('Unavailable');return {text:'{"Artist":["Yeyo"],"Album":[],"Genre":[],"response":"Vamos con Yeyo."}'}},wait:async()=>{}};assert.deepEqual((await resolveDJIntent('antro',options)).Artist,['Yeyo']);assert.equal(calls,4);assert.equal(await resolveDJIntent('antro',{...options,available:()=>false}),null);assert.equal(calls,4)});
test('invalid JSON retries once',async()=>{let calls=0;const r=await resolveDJIntent('jazz',{signal:new AbortController().signal,wait:async()=>{},generate:async()=>({text:++calls===1?'invalid':'{"Artist":[],"Album":[],"Genre":["Jazz"],"response":"Vamos con jazz."}'})});assert.equal(calls,2);assert.deepEqual(r.Genre,['Jazz'])});
test('perpetual threshold and collection bounds',()=>{assert.equal(shouldRefillDJ({upcoming:2}),true);assert.equal(shouldRefillDJ({upcoming:3}),false);assert.equal(DJ_BATCH_MIN,6);assert.equal(DJ_BATCH_MAX,13)});

test('permanent credential errors stop and are surfaced',async()=>{let calls=0;await assert.rejects(resolveDJIntent('jazz',{signal:new AbortController().signal,generate:async()=>{calls++;throw Object.assign(Error('API key rechazada'),{status:401})},wait:async()=>{}}),/API key/);assert.equal(calls,1)});
test('rate limits respect backoff and retry-after',async()=>{let calls=0,delays=[];await resolveDJIntent('jazz',{signal:new AbortController().signal,generate:async()=>{if(++calls<3)throw Object.assign(Error('quota'),{status:429,retryAfter:90000});return {text:'{"Artist":[],"Album":[],"Genre":["Jazz"],"response":"Vamos con jazz."}'}},wait:async ms=>delays.push(ms)});assert.deepEqual(delays,[90000,120000])});

test('v2 response is natural text, required and validated; legacy remains supported',()=>{assert.equal(parseDJIntent('{"Artist":[],"Album":[],"Genre":["Jazz"],"response":"Algo de jazz para hoy."}',true).response,'Algo de jazz para hoy.');assert.throws(()=>parseDJIntent('{"Genre":["Jazz"]}',true));assert.throws(()=>parseDJIntent('{"Genre":["Jazz"],"response":[]}',true));assert.throws(()=>parseDJIntent('{"response":"hola"}',true));assert.deepEqual(parseDJIntent('{"Genre":["Jazz"]}').Genre,['Jazz'])});

test('developer tooltips opt-in defaults off independently of hybrid mode',()=>{globalThis.localStorage={getItem:()=>JSON.stringify({useDJ:true})};assert.equal(readAI('test').devDJ,false);globalThis.localStorage={getItem:()=>JSON.stringify({useDJ:true,devDJ:true})};assert.equal(readAI('test').devDJ,true)});

test('strict hybrid packet rejects missing, excessive, or mistyped fields',()=>{
 const good={Artist:[],Album:[],Genre:[],response:'¿Qué quieres escuchar?'};
 assert.equal(parseDJIntent(JSON.stringify(good),true).response,good.response);
 for(const bad of [{...good,Album:null},{...good,Genre:'Jazz'},{...good,extra:true},{...good,Artist:Array(13).fill('A')},{...good,Genre:[' ']},{...good,response:'palabra '.repeat(46)},{Artist:[],Genre:[],response:'Hola'}])assert.throws(()=>parseDJIntent(JSON.stringify(bad),true));
});
