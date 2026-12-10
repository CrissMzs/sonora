import test from 'node:test';
import assert from 'node:assert/strict';
import {WRAPPED_DEMO,monthWindow,showMonthlyWrapped,monthlySummary,storyGesture,storyMarkup,STORY_DURATIONS,recapStartPosition} from '../js/monthly-wrapped.js';
test('calendar month and last seven days, including leap years',()=>{
 assert.equal(monthWindow(new Date(2024,1,23)).lastWeek,true);
 assert.equal(showMonthlyWrapped(new Date(2024,1,22),false),false);
 assert.equal(showMonthlyWrapped(new Date(2026,11,1),true),true);
 assert.equal(showMonthlyWrapped(new Date(2026,11,25),false),true);
});
test('actual month excludes past and future dates; artists by seconds and songs by plays',()=>{
 const row=(id,day,artist,seconds,plays)=>({id,day,artist,title:id,seconds,plays});
 const s=monthlySummary([row('old','2026-11-30','Old',10000,100),row('a','2026-12-01','A',600,2),row('b','2026-12-02','B',240,6),row('c','2026-12-20','C',9000,90)],new Date(2026,11,8));
 assert.equal(s.seconds,840);assert.equal(s.artists[0].name,'A');assert.equal(s.songs[0].id,'b');assert.equal(s.songs.length,2);
 assert.equal(monthlySummary([],new Date(2026,11,8)).songs.length,0);
});
test('edge taps navigate, hold freezes, downward swipe closes',()=>{
 assert.equal(storyGesture(0,0,100,30,400),'previous');assert.equal(storyGesture(0,0,100,370,400),'next');assert.equal(storyGesture(0,0,500,370,400),'hold');assert.equal(storyGesture(5,110,300,200,400),'close');assert.equal(storyGesture(100,5,100,350,400),'hold');
});
test('ten distinct slides, escaped names and no fabricated ranks',()=>{
 const s=monthlySummary([{id:'x',title:'<script>',artist:'A',day:'2026-12-01',seconds:60,plays:1}],new Date(2026,11,8));
 assert.equal(STORY_DURATIONS.length,10);const pages=STORY_DURATIONS.map((_,i)=>storyMarkup(s,i));
 assert.equal(new Set(pages).size,10);assert.ok(pages[2].includes('&lt;script&gt;'));assert.ok(!pages[2].includes('<script>'));assert.ok(!pages[3].includes('>02<'));
});

test('all calendar months expose their own index',()=>{for(let i=0;i<12;i++)assert.equal(monthWindow(new Date(2026,i,1)).month,i+1)});
test('random recap playback starts strictly before the midpoint and never repeats its last slot',()=>{
 for(const duration of [.1,1,2,30,241.5]){let previous=null;for(const r of [0,0,.999999,1,.5,.5,.7]){const next=recapStartPosition(duration,previous,()=>r);assert.ok(next>=0&&next<duration/2);if(previous!==null)assert.ok(next!==previous);previous=next}}
 assert.equal(recapStartPosition(0,null,()=>.5),0);assert.equal(recapStartPosition(undefined,null,()=>.5),0);
});

test('production recap defaults to the last seven days only',()=>{assert.equal(WRAPPED_DEMO,false);assert.equal(showMonthlyWrapped(new Date(2026,11,8)),false);assert.equal(showMonthlyWrapped(new Date(2026,11,24)),false);assert.equal(showMonthlyWrapped(new Date(2026,11,25)),true);assert.equal(showMonthlyWrapped(new Date(2027,0,1)),false);assert.equal(showMonthlyWrapped(new Date(2027,1,22)),true)});

import {listeningRecords,heatmapDays,streakTier,forgottenTrack} from '../js/listening-insights.js';
test('global streak crosses month boundaries; monthly streak and loop count are isolated',()=>{
 const rows=[{id:'a',day:'2026-11-30',artist:'A',title:'A',seconds:60,plays:1},{id:'a',day:'2026-12-01',artist:'A',title:'A',seconds:60,plays:2,loopMax:2},{id:'b',day:'2026-12-02',artist:'B',title:'B',seconds:600,plays:6,loopMax:4},{id:'a',day:'2026-12-02',artist:'A',title:'A',seconds:60,plays:1}];
 const global=listeningRecords(rows,'2026-12-03'),month=monthlySummary(rows,new Date(2026,11,3));assert.equal(global.current,3);assert.equal(month.records.longest,2);assert.equal(month.records.loop.count,4);assert.equal(month.obsession.id,'a');assert.equal(month.songs[0].id,'b');assert.equal(global.bestDay.seconds,660);assert.equal(heatmapDays(rows,'2026-12-03').length,84);assert.equal(listeningRecords(rows,'2026-12-04').current,0);assert.deepEqual([0,2,3,10,11,50,51].map(streakTier),['off','off','lit','lit','strong','strong','purple']);assert.equal(forgottenTrack([{id:'a'},{id:'c'}],rows,'2027-01-05',{random:()=>0}).id,'a');
});
