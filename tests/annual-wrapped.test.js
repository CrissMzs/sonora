import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {annualWindow,annualSummary,annualHero,annualStoryMarkup,ANNUAL_DURATIONS,showAnnualWrapped} from '../js/annual-wrapped.js';
import {statsCutoff,retainStats,annualPreviewAllowed} from '../js/wrapped-calendar.js';
import {capsuleName,monthlySummary} from '../js/monthly-wrapped.js';
const at=s=>new Date(s+'T12:00:00-06:00');
const row=(id,day,plays=1,seconds=60,artist='Artist')=>({id,day,plays,seconds,artist,title:id,local:seconds/2,genres:['Rock']});
test('no annual 2026; private preview only Dec 25–31; normal launch every December starting 2027',()=>{
 assert.equal(showAnnualWrapped(at('2026-12-01')),false);
 assert.equal(showAnnualWrapped(at('2026-12-31')),false);
 assert.equal(annualPreviewAllowed(new Date('2026-12-25T05:59:59Z')),false);
 assert.equal(annualPreviewAllowed(new Date('2026-12-25T06:00:00Z')),true);
 assert.equal(showAnnualWrapped(at('2026-12-25'),true),true);
 assert.equal(showAnnualWrapped(new Date('2027-01-01T05:59:59Z'),true),true);
 assert.equal(showAnnualWrapped(new Date('2027-01-01T06:00:00Z'),true),false);
 assert.equal(showAnnualWrapped(at('2027-06-01'),true),false);
 assert.equal(showAnnualWrapped(new Date('2027-12-01T05:59:59Z')),false);
 assert.equal(showAnnualWrapped(new Date('2027-12-01T06:00:00Z')),true);
 assert.equal(showAnnualWrapped(new Date('2028-01-01T05:59:59Z')),true);
 assert.equal(showAnnualWrapped(new Date('2028-01-01T06:00:00Z')),false);
 assert.equal(showAnnualWrapped(at('2028-12-01')),true);
 assert.deepEqual(annualWindow(at('2026-12-24')),{key:'annual-2026',year:2026,label:'2026',start:'2025-12-01',end:'2026-11-30',through:'2026-11-30',annual:true,preview:false});
 const demo=annualWindow(at('2026-12-25'),true);assert.equal(demo.key,'annual-preview-2027');assert.equal(demo.year,2027);assert.equal(demo.through,'2026-12-25');assert.equal(demo.preview,true);
 assert.equal(annualWindow(at('2027-12-01'),true).key,'annual-2027');
});
test('January 2 cleanup retains December of next cycle and rejects stale statistics',()=>{
 const rows=[row('old','2025-11-30'),row('a','2025-12-01'),row('b','2026-11-30'),row('c','2026-12-01'),row('d','2027-01-01')];
 assert.equal(statsCutoff(at('2027-01-01')),'2025-12-01');
 assert.equal(statsCutoff(new Date('2027-01-02T05:59:59Z')),'2025-12-01');
 assert.equal(statsCutoff(new Date('2027-01-02T06:00:00Z')),'2026-12-01');
 assert.deepEqual(retainStats(rows,at('2027-01-02')).map(r=>r.id),['c','d']);
 const worker=readFileSync(new URL('../cloud/worker.js',import.meta.url),'utf8');
 const fn=worker.match(/function statsCutoff\(now=new Date\(\)\)\{[\s\S]*?\n\}/)[0];
 for(const day of ['2026-12-01','2027-01-01','2027-01-02','2027-06-01'])assert.equal(runInNewContext(fn+';statsCutoff(now)',{now:at(day),Intl,Date}),statsCutoff(at(day)));
});
test('same December listens appear in monthly and next annual, not current annual',()=>{
 const rows=[row('a','2025-12-01'),row('b','2026-11-30'),row('c','2026-12-01',9,600),row('d','2026-12-25')];
 const s=annualSummary(rows,at('2026-12-24'));assert.equal(s.seconds,120);assert.equal(s.timeline.length,12);assert.equal(s.timeline[0].name,'Dic');assert.equal(s.timeline[11].name,'Nov');assert.equal(s.activeDays,2);assert.equal(s.firstDay,'2025-12-01');assert.equal(s.offlineShare,50);
 assert.equal(monthlySummary(rows,at('2026-12-24')).seconds,600);
 assert.equal(annualSummary(rows,at('2026-12-25'),true).seconds,660);
 assert.equal(annualSummary(rows,at('2027-12-01')).seconds,660);
});
test('annual and monthly Capsules rank up to 50 distinct actual songs by plays',()=>{
 const rows=Array.from({length:75},(_,i)=>row('track '+i,'2026-12-12',i+1,10000-i));
 rows.push(row('track 74','2027-01-03',10));rows.push(row('excluded','2027-12-01',900));
 const annual=annualSummary(rows,at('2027-12-01')),monthly=monthlySummary(rows,at('2026-12-24'));
 for(const s of [annual,monthly]){assert.equal(s.capsule.length,50);assert.equal(s.capsule[0].id,'track 74');assert.equal(new Set(s.capsule.map(r=>r.id)).size,50);assert.ok(!s.capsule.some(r=>r.id==='excluded'))}
 assert.equal(capsuleName(annual),'Nøise Capsule 2027');
});
test('20 distinct annual stories; valid escaping, actual ranks and capsule button',()=>{
 const rows=[row('<script>','2026-12-01',8,500,'<Artist>'),row('Two','2027-01-01'),row('Three','2027-02-13')],s=annualSummary(rows,at('2027-12-12'));
 const pages=ANNUAL_DURATIONS.map((_,i)=>annualStoryMarkup(s,i));
 assert.equal(pages.length,20);assert.equal(new Set(pages).size,20);
 assert.ok(pages.every(p=>!p.includes('<script>')&&!p.includes('<Artist>')));
 assert.ok(pages[19].includes('data-recap-capsule'));assert.match(pages[19],/3 canciones/);
 assert.match(annualHero(at('2027-12-12')),/data-action="annual-wrapped"/);
 assert.equal(annualHero(at('2027-11-01')),'');
 assert.equal(annualHero(at('2027-11-01'),true),'');
 assert.equal(annualHero(at('2026-12-25')),'');
 const hero=annualHero(at('2026-12-25'),true);assert.match(hero,/2027 · Vista previa/);assert.match(hero,/data-action="annual-wrapped"/);
});
test('annual uses an independent Home entry, admin-only trigger and cached offline modules',()=>{
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 assert.match(app,/\+annualHomeHero\(\)\+\(monthly/);assert.match(app,/return isOwner\(\)&&annualPreviewAllowed\(\)&&state.settings.forceAnnualWrapped===true/);
 assert.match(app,/case 'annual-wrapped-force':if\(isOwner\(\)&&route==='tests'&&annualPreviewAllowed\(\)\)/);
 const sw=readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
 for(const f of ['js/annual-wrapped.js','js/wrapped-calendar.js','css/annual-wrapped.css'])assert.ok(sw.includes(f));
});

test('preview includes all actual accrued data, excludes old cycle and future days, and has separate temporary capsule',()=>{
 const rows=[row('old','2026-11-30',100),row('first','2026-12-08',2,120),row('today','2026-12-25',4,240),row('future','2026-12-26',40,2400)];
 const preview=annualSummary(rows,at('2026-12-25'),true);
 assert.equal(preview.seconds,360);assert.equal(preview.plays,6);assert.equal(preview.capsule[0].id,'today');
 assert.equal(preview.key,'annual-preview-2027');assert.equal(capsuleName(preview),'Nøise Capsule 2027 · Vista previa');
 const official=annualSummary(rows,at('2027-12-01'),true);
 assert.equal(official.key,'annual-2027');assert.equal(official.preview,false);assert.equal(official.seconds,2760);
});
