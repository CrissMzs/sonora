import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {capsuleName,WRAPPED_DEMO,monthWindow,showMonthlyWrapped,monthlySummary,storyGesture,storyMarkup,STORY_DURATIONS,recapStartPosition} from '../js/monthly-wrapped.js';
test('calendar month and last seven days, including leap years',()=>{
 assert.equal(monthWindow(new Date(2024,1,23)).lastWeek,true);
 assert.equal(showMonthlyWrapped(new Date(2024,1,21),false),false);
 assert.equal(showMonthlyWrapped(new Date(2024,1,22),false),true);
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
test('twelve distinct slides, escaped names and no fabricated ranks',()=>{
 const s=monthlySummary([{id:'x',title:'<script>',artist:'A',day:'2026-12-01',seconds:60,plays:1}],new Date(2026,11,8));
 assert.equal(STORY_DURATIONS.length,12);const pages=STORY_DURATIONS.map((_,i)=>storyMarkup(s,i));
 assert.equal(new Set(pages).size,12);assert.ok(pages[2].includes('&lt;script&gt;'));assert.ok(!pages[2].includes('<script>'));assert.ok(!pages[3].includes('>02<'));
});

test('all calendar months expose their own index',()=>{for(let i=0;i<12;i++)assert.equal(monthWindow(new Date(2026,i,1)).month,i+1)});
test('random recap playback starts strictly before the midpoint and never repeats its last slot',()=>{
 for(const duration of [.1,1,2,30,241.5]){let previous=null;for(const r of [0,0,.999999,1,.5,.5,.7]){const next=recapStartPosition(duration,previous,()=>r);assert.ok(next>=0&&next<duration/2);if(previous!==null)assert.ok(next!==previous);previous=next}}
 assert.equal(recapStartPosition(0,null,()=>.5),0);assert.equal(recapStartPosition(undefined,null,()=>.5),0);
});

test('production recap opens seven days before each month end, including leap years',()=>{
 assert.equal(WRAPPED_DEMO,false);
 for(const year of [2024,2026,2027])for(let month=0;month<12;month++){
  const end=new Date(year,month+1,0).getDate();
  assert.equal(showMonthlyWrapped(new Date(year,month,end-8,23,59)),false);
  for(let day=end-7;day<=end;day++)assert.equal(showMonthlyWrapped(new Date(year,month,day)),true);
  assert.equal(showMonthlyWrapped(new Date(year,month+1,1)),false);
 }
 assert.equal(showMonthlyWrapped(new Date(2026,11,24)),true);
});
test('both Home layouts render exactly one wrapped entry, even without a catalogue or with recommendations hidden',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const home=app.match(/^function home\(\)\{[\s\S]*?^\}/m)[0],hero=app.match(/^function monthlyHero\(\)\{.*\}$/m)[0];
 const state={settings:{newHome:false},playlists:[]};
 for(const newHome of [false,true])for(const hidden of [false,true])for(const offline of [false,true])for(const day of [23,24,31]){
  state.settings.newHome=newHome;
  const date=new Date(2026,11,day);
  const html=runInNewContext(hero+'\n'+home+'\nhome()',{
   state,available:()=>[],homeRecentItems:()=>[],homeChoices:()=>({}),player:{track:null},track:()=>null,
   heroCard:()=>'<article></article>',currentHeroTrack:()=>null,friendHeroChoice:()=>null,homeFriendKey:'',
   showMonthlyWrapped:()=>showMonthlyWrapped(date),monthWindow:()=>monthWindow(date),esc:String,
   homeModules:()=>({order:['recommendations'],hidden:hidden?['recommendations']:[]}),
   offlineSearch:()=>offline,localModeLabel:()=>'',icon:()=>'',hasPermission:()=>false,secondary:()=>''
  });
  assert.equal((html.match(/data-action="monthly-wrapped"/g)||[]).length,day>=24?1:0);
  assert.equal(html.includes('home-v4-navigation'),newHome);
  if(day>=24){
   assert.match(html,/data-recap-month="12"/);
   assert.equal(html.includes('home-module-wrapped'),hidden);
   assert.equal(html.includes('home-carousel'),!hidden);
  }
 }
});
test('Home refresh checks calendar changes on resume and during periodic refresh',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const refresh=app.match(/^function refreshHomeWrapped\(\)\{[\s\S]*?^\}/m)[0];
 let renders=0,visible=false,eligible=false;
 const ctx={initialized:true,route:'home',document:{hidden:false},showMonthlyWrapped:()=>eligible,$:()=>visible?{}:null,render:()=>{renders++}};
 runInNewContext(refresh,ctx);
 ctx.refreshHomeWrapped();assert.equal(renders,0);
 eligible=true;ctx.refreshHomeWrapped();assert.equal(renders,1);
 visible=true;ctx.refreshHomeWrapped();assert.equal(renders,1);
 eligible=false;ctx.refreshHomeWrapped();assert.equal(renders,2);
 ctx.document.hidden=true;ctx.refreshHomeWrapped();assert.equal(renders,2);
 assert.match(app,/addEventListener\('visibilitychange',refreshHomeWrapped\)/);
 assert.match(app,/refreshDailySessions\(\);refreshMomentCard\(\);refreshHomeWrapped\(\)/);
});

import {listeningRecords,heatmapDays,heatmapCalendar,streakTier,forgottenTrack} from '../js/listening-insights.js';
test('global streak crosses month boundaries; monthly streak and loop count are isolated',()=>{
 const rows=[{id:'a',day:'2026-11-30',artist:'A',title:'A',seconds:60,plays:1},{id:'a',day:'2026-12-01',artist:'A',title:'A',seconds:60,plays:2,loopMax:2},{id:'b',day:'2026-12-02',artist:'B',title:'B',seconds:600,plays:6,loopMax:4},{id:'a',day:'2026-12-02',artist:'A',title:'A',seconds:60,plays:1}];
 const global=listeningRecords(rows,'2026-12-03'),month=monthlySummary(rows,new Date(2026,11,3));assert.equal(global.current,3);assert.equal(month.records.longest,2);assert.equal(month.records.loop.count,4);assert.equal(month.obsession.id,'a');assert.equal(month.songs[0].id,'b');assert.equal(global.bestDay.seconds,660);assert.equal(heatmapDays(rows,'2026-12-03').length,84);assert.equal(listeningRecords(rows,'2026-12-04').current,0);assert.deepEqual([0,2,3,10,11,50,51].map(streakTier),['off','off','lit','lit','strong','strong','purple']);assert.equal(forgottenTrack([{id:'a'},{id:'c'}],rows,'2027-01-05',{random:()=>0}).id,'a');
});

test('monthly heatmap normalizes actual listening totals independently per month and user',()=>{
 const rows=[{id:'a',day:'2026-11-29',seconds:3600},{id:'b',day:'2026-11-30',seconds:7200},{id:'a',day:'2026-12-01',seconds:7200},{id:'b',day:'2026-12-02',seconds:36000},{id:'c',day:'2026-12-02',seconds:36000},{id:'x',day:'2026-12-20',seconds:999999}];
 const days=heatmapDays(rows,'2026-12-03',6),by=day=>days.find(x=>x.day===day);
 assert.equal(by('2026-11-29').ratio,.5);assert.equal(by('2026-11-30').level,4);assert.equal(by('2026-12-01').ratio,.1);assert.equal(by('2026-12-02').peak,72000);assert.equal(by('2026-12-02').level,4);assert.equal(by('2026-12-03').level,0);
 assert.equal(heatmapDays([{id:'a',day:'2026-12-03',seconds:60}],'2026-12-03',1)[0].level,4);
 assert.equal(heatmapCalendar(rows,'2026-12-03').peak,72000);
 assert.equal(heatmapCalendar([], '2026-12-03').peak,0);
});
test('heatmap keeps calendar padding and uses peaks outside the visible window',()=>{
 const rows=[{id:'a',day:'2026-12-01',seconds:10000},{id:'b',day:'2026-12-14',seconds:1000}];
 const calendar=heatmapCalendar(rows,'2026-12-14',2);
 assert.equal(calendar.weeks,2);assert.equal(calendar.cells.length,14);assert.equal(calendar.cells.filter(Boolean).length,2);
 assert.equal(calendar.cells.find(x=>x?.day==='2026-12-14').ratio,.1);
});
test('monthly recap distinguishes missing artist portraits from song artwork',()=>{
 const s=monthlySummary([{id:'a',day:'2026-12-01',title:'A song',artist:'A',seconds:60,plays:1}],new Date(2026,11,8));
 assert.ok(storyMarkup(s,0).includes('#i-user'));
 assert.ok(storyMarkup(s,2).includes('#i-music'));
});

test('Time Capsule is the last story and contains at most 25 actual songs of the selected month',()=>{
 const rows=Array.from({length:32},(_,i)=>({id:'t'+i,day:'2026-12-02',artist:'Artist',title:'Song '+i,seconds:(i+1)*60,plays:i+1}));
 rows.push({id:'old',day:'2026-11-30',artist:'Other',title:'Old',seconds:99999,plays:999});
 rows.push({id:'future',day:'2026-12-30',artist:'Other',title:'Future',seconds:99999,plays:999});
 rows.push({...rows[31],seconds:100,plays:1});
 const s=monthlySummary(rows,new Date(2026,11,14));
 assert.equal(capsuleName(s),'Nøise Capsule Dic. 2026');
 assert.equal(s.capsule.length,25);assert.equal(s.capsule[0].id,'t31');assert.equal(new Set(s.capsule.map(x=>x.id)).size,25);
 assert.ok(!s.capsule.some(x=>['old','future'].includes(x.id)));
 const html=storyMarkup(s,STORY_DURATIONS.length-1);
 assert.ok(html.includes('Time Capsule')&&html.includes('data-recap-capsule')&&html.includes('25 canciones'));
 assert.ok(!storyMarkup(monthlySummary([],new Date(2026,11,14)),STORY_DURATIONS.length-1).includes('data-recap-capsule'));
});
