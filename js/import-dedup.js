import {artistNames,nameKey} from './music-metadata.js';

// Conservative metadata match: preserve separately tagged editions and versions.
const key=t=>{
 const title=nameKey(t.title),artists=artistNames(t).map(nameKey).sort();
 if(!title||!artists.length||artists.some(n=>!n||n==='desconocido'||n==='unknown'))return '';
 return JSON.stringify([title,artists]);
};
const album=t=>{const n=nameKey(t.album);return ['','sencillo','sencillos','unknown','desconocido'].includes(n)?'':n};
function compatible(a,b){
 const da=Number(a.duration),db=Number(b.duration),aa=album(a),ab=album(b);
 return da>0&&db>0&&Math.abs(da-db)<=2&&(!aa||!ab||aa===ab);
}
// Reusable index for the streaming store, preserving conservative matching.
export function createImportMatchIndex(rows=[]){
 const index=new Map(),ids=new Map();
 function add(t){ids.set(t.id,t);const k=key(t);if(k){if(!index.has(k))index.set(k,[]);index.get(k).push(t)}}
 for(const t of rows)add(t);
 function find(row){
  if(ids.has(row.id))return row.id;
  const matches=(index.get(key(row))||[]).filter(t=>compatible(row,t));
  matches.sort((a,b)=>Number(album(row)===album(b))-Number(album(row)===album(a))||Math.abs(row.duration-a.duration)-Math.abs(row.duration-b.duration));
  return matches[0]?.id||null;
 }
 return {add,find};
}
// Plans the whole batch before compression. A duplicate of a new file depends
// on the successful upload of that file, not merely its presence in the selection.
export function planImport(rows,catalog){
 const index=new Map(),ids=new Map();
 function add(t,entry){const k=key(t);if(k){if(!index.has(k))index.set(k,[]);index.get(k).push({t,...entry})}}
 for(const t of catalog){ids.set(t.id,t);add(t,{existing:t.id})}
 const plan=new Map();
 for(const row of rows){
  if(ids.has(row.id)){plan.set(row.id,{existing:row.id});continue}
  const k=key(row),matches=(k?index.get(k)||[]:[]).filter(e=>compatible(row,e.t));
  matches.sort((a,b)=>Number(!!b.existing)-Number(!!a.existing)||Number(album(row)===album(b.t))-Number(album(row)===album(a.t))||Math.abs(row.duration-a.t.duration)-Math.abs(row.duration-b.t.duration));
  const match=matches[0];
  if(match)plan.set(row.id,match.existing?{existing:match.existing}:{dependsOn:match.dependsOn});
  else{plan.set(row.id,{upload:true});add(row,{dependsOn:row.id})}
 }
 return plan;
}
export function playlistImportResult(rows){
 const ordered=[...rows].sort((a,b)=>a.order-b.order);
 return {ids:[...new Set(ordered.filter(r=>r.status==='completed'||r.status==='duplicate').map(r=>r.resultId||r.id))],uploaded:ordered.filter(r=>r.status==='completed').length,duplicates:ordered.filter(r=>r.status==='duplicate').length,invalid:ordered.filter(r=>r.status==='invalid').length};
}
