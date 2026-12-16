import {createADN} from './music-discovery.js';
import {artistNames,nameKey} from './music-metadata.js';

// Local, consent-scoped shortlist. Ranked IDs only; no counters, genres,
// favorites, dates or per-track scores go to the other account.
export function blendCandidates(catalog,stats,favorites,limit=80){
 const pool=[...new Map(catalog.filter(t=>t?.id&&t.visible!==false).map(t=>[t.id,t])).values()];
 const model=createADN(pool,stats,favorites),historical=new Map();
 for(const r of stats){if(!r?.id||['completed','partial','skipped','removedLikes'].some(k=>Number(r[k])>0))continue;
  historical.set(r.id,(historical.get(r.id)||0)+Math.max(0,Number(r.seconds)||0)/60+2*Math.max(0,Number(r.plays)||0));
 }
 const ranked=pool.map(t=>({t,score:model.score(t)+((!model.tracks.has(t.id)||model.tracks.get(t.id).score===0) ? .08*Math.tanh(Math.log1p(historical.get(t.id)||0)/4) : 0)}))
  .filter(x=>Number.isFinite(x.score)&&x.score>0).sort((a,b)=>b.score-a.score||a.t.id.localeCompare(b.t.id));
 const out=[],counts=new Map();
 for(const {t} of ranked){const key=nameKey(artistNames(t)[0]||t.id);if((counts.get(key)||0)>=5)continue;counts.set(key,(counts.get(key)||0)+1);out.push(t.id);if(out.length>=limit)break}
 return out
}
