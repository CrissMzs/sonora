import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,validRelease} from '../js/update-notice.js';
import '../js/release.js';

test('semantic version comparison',()=>{assert.equal(compareVersions('3.1.0','3.0.9'),1);assert.equal(compareVersions('3.1.10','3.1.9'),1);assert.equal(compareVersions('3.1.0','3.1.0'),0);assert.equal(compareVersions('3.0.1','3.1.0'),-1);assert.equal(compareVersions('broken','3.1.0'),0)});
test('release metadata and short changelog are valid',()=>{assert.equal(validRelease(globalThis.NOISE_RELEASE),true);assert.equal(validRelease({version:'3.1',changes:[]}),false);assert.equal(validRelease({version:'3.1.0',changes:Array(5).fill('change')}),true);assert.equal(validRelease({version:'3.1.0',changes:Array(21).fill('change')}),false)});

import {UPDATE_INTERVAL,updateDue} from '../js/update-notice.js';
test('update checks and reminders use a two-hour cooldown',()=>{const last=100000;assert.equal(UPDATE_INTERVAL,7200000);assert.equal(updateDue(0,last),true);assert.equal(updateDue(last,last+UPDATE_INTERVAL-1),false);assert.equal(updateDue(last,last+UPDATE_INTERVAL),true);assert.equal(updateDue(last,last-1),true)});

import {confirmedWifi,shouldCheckUpdate,shouldShowUpdate} from '../js/update-notice.js';
test('opening without confirmed Wi-Fi still checks when the two-hour interval has elapsed',()=>{
 const now=100000,last=now-100;
 assert.equal(confirmedWifi({onLine:true,connection:{type:'wifi'}}),true);
 for(const nav of [{onLine:true},{onLine:true,connection:{type:'cellular'}},{onLine:true,connection:{effectiveType:'4g'}},{onLine:false,connection:{type:'wifi'}}])assert.equal(confirmedWifi(nav),false);
 assert.equal(shouldCheckUpdate({opening:true,wifi:true,last,now}),true);
 assert.equal(shouldCheckUpdate({opening:true,wifi:false,last:0,now}),true);assert.equal(shouldCheckUpdate({opening:true,wifi:false,last,now}),false);
 assert.equal(shouldCheckUpdate({last,now}),false);
 assert.equal(shouldCheckUpdate({last,now:last+UPDATE_INTERVAL}),true);
});
test('installed changelog ignores reminder cooldown but is shown only until acknowledged',()=>{
 const now=100000,last=now-100;
 assert.equal(shouldShowUpdate('installed','3.2.0','3.2.1',last,now),true);
 assert.equal(shouldShowUpdate('installed','3.2.1','3.2.1',last,now),false);
 assert.equal(shouldShowUpdate('restart','3.2.0','3.2.1',last,now),false);assert.equal(shouldShowUpdate('restart','3.2.0','3.2.1',last,now,true),true);
});

import {slowConnection,quickNetworkProbe} from '../js/update-notice.js';
test('slow network indicators and measured latency avoid expensive checks',async()=>{
 assert.equal(slowConnection({connection:{effectiveType:'2g'}}),true);
 assert.equal(slowConnection({connection:{downlink:5,rtt:50}}),false);
 let t=0;assert.equal(await quickNetworkProbe({now:()=>t,request:async()=>({ok:true,text:async()=>{t=2000;return ''}})}),false);
 t=0;assert.equal(await quickNetworkProbe({now:()=>t,request:async()=>({ok:true,text:async()=>{t=150;return ''}})}),true);
});

import {parsePublishedVersion,publishedVersion,bounded} from '../js/update-notice.js';
test('published version is parsed without evaluating scripts',async()=>{
 assert.equal(parsePublishedVersion("globalThis.NOISE_RELEASE=Object.freeze({version:'3.26.44',changes:[]});"),'3.26.44');
 assert.equal(parsePublishedVersion('<html>not a release</html>'),null);
 assert.equal(await publishedVersion({request:async(url,options)=>{assert.match(url,/noise-network-probe=/);assert.equal(options.cache,'no-store');return {ok:true,text:async()=> "globalThis.NOISE_RELEASE=Object.freeze({version:'3.26.44',changes:[]});"}}}),'3.26.44');
 await assert.rejects(bounded(()=>new Promise(()=>{}),10),/update-timeout/);
});
