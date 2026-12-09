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
test('five distinct slides, escaped names and no fabricated ranks',()=>{
 const s=monthlySummary([{id:'x',title:'<script>',artist:'A',day:'2026-12-01',seconds:60,plays:1}],new Date(2026,11,8));
 assert.equal(STORY_DURATIONS.length,5);const pages=STORY_DURATIONS.map((_,i)=>storyMarkup(s,i));
 assert.equal(new Set(pages).size,5);assert.ok(pages[2].includes('&lt;script&gt;'));assert.ok(!pages[2].includes('<script>'));assert.ok(!pages[3].includes('>02<'));
});

test('all calendar months expose their own index',()=>{for(let i=0;i<12;i++)assert.equal(monthWindow(new Date(2026,i,1)).month,i+1)});
test('random recap playback starts strictly before the midpoint and never repeats its last slot',()=>{
 for(const duration of [.1,1,2,30,241.5]){let previous=null;for(const r of [0,0,.999999,1,.5,.5,.7]){const next=recapStartPosition(duration,previous,()=>r);assert.ok(next>=0&&next<duration/2);if(previous!==null)assert.ok(next!==previous);previous=next}}
 assert.equal(recapStartPosition(0,null,()=>.5),0);assert.equal(recapStartPosition(undefined,null,()=>.5),0);
});

test('production recap defaults to the last seven days only',()=>{assert.equal(WRAPPED_DEMO,false);assert.equal(showMonthlyWrapped(new Date(2026,11,8)),false);assert.equal(showMonthlyWrapped(new Date(2026,11,24)),false);assert.equal(showMonthlyWrapped(new Date(2026,11,25)),true);assert.equal(showMonthlyWrapped(new Date(2027,0,1)),false);assert.equal(showMonthlyWrapped(new Date(2027,1,22)),true)});
