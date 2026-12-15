import {load,JSON_SCHEMA} from '../vendor/js-yaml.mjs';
const maxLines=4000,maxWords=30000,maxText=65000;
const time=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=7200000?v/1000:null;
const clean=s=>typeof s==='string'?s.replace(/\r/g,''):'';
// Optional role extensions, not mandatory fields in Lyricsfile 1.0.
const roleOf=v=>{const r=String(v||'').toLowerCase().trim();return /^(background|backing|bg|x-bg|ad[-_ ]?lib)$/.test(r)?'background':/^(lead|main|primary)$/.test(r)?'lead':/^(duet|parallel|secondary)$/.test(r)?'parallel':/^(chorus|refrain)$/.test(r)?'chorus':null};
function roles(raw,line){const role=roleOf(raw?.role);if(role)line.role=role;const v=raw?.vocalist;if(typeof v==='string'&&v.length<=100)line.vocalist=v;else if(Array.isArray(v))line.vocalist=v.filter(x=>typeof x==='string'&&x.length<=100).slice(0,8);if(!role&&raw?.isBackground===true)line.role='background';return line}
export const LYRIC_PROVIDERS=[{id:'lrclib',label:'LRCLIB'},{id:'karalyr',label:'Karalyr'}];
export const lyricProvider=v=>LYRIC_PROVIDERS.some(p=>p.id===v)?v:'auto';
export function providerPlan(wordSync,preference){const selected=wordSync?lyricProvider(preference):'lrclib';return {selected,standard:selected!=='karalyr',karaoke:!!wordSync&&selected!=='lrclib'}}
export const lyricCacheKey=(key,wordSync,preference)=>key+'|'+!!wordSync+'|'+providerPlan(wordSync,preference).selected;

export const hasWords=lines=>Array.isArray(lines)&&lines.some(l=>l.words?.length);
export function progressAt(word,position){
 if(position<word.start)return 0;
 if(!(word.end>word.start))return 1;
 return Math.max(0,Math.min(1,(position-word.start)/(word.end-word.start)));
}
// Actual provider timestamps only; when an end is absent the next known start
// or containing line end bounds the fill. Never allocate durations by text length.
export function normalizeWordLines(input){
 if(!Array.isArray(input)||input.length>maxLines)return [];
 let words=0,chars=0;const result=[];
 for(const l of input){
  const start=time(l?.start_ms),end=time(l?.end_ms),text=clean(l?.text);
  if(start===null||typeof l?.text!=='string'||text.length>2000||(chars+=text.length)>maxText)return [];
  const line=roles(l,{time:start,text});if(end!==null&&end>=start)line.end=end;
  if(Array.isArray(l.words)&&l.words.length&&l.words.length<=200){
   const raw=l.words,parts=[];let valid=true,last=start-.25;
   for(let i=0;i<raw.length;i++){
    const w=raw[i],s=time(w?.start_ms),explicit=time(w?.end_ms),next=time(raw[i+1]?.start_ms),t=clean(w?.text);
    if(++words>maxWords||s===null||typeof w?.text!=='string'||!t||t.length>500||s<last||(line.end!==undefined&&s>line.end+.25)){valid=false;break}
    const e=explicit??next??line.end??s;if(e<s||e>7200){valid=false;break}
    parts.push(roles(w,{text:t,start:s,end:e}));last=s;
   }
   if(valid&&parts.map(w=>w.text).join('')===text)line.words=parts;
  }
  result.push(line);
 }
 return result.sort((a,b)=>a.time-b.time);
}
export function parseLyricsfile(raw){
 try{
  if(typeof raw!=='string'||raw.length>400000)return [];
  // This format needs no tags, anchors, aliases or deeply nested structures.
  if(/(?:^|[\s\[{,:])(?:[&*][\w-]+|!![\w:.-]+)(?=$|[\s\]},])/m.test(raw)||raw.split('\n').some(l=>/^ {48,}\S/.test(l)))return [];
  const doc=load(raw,{schema:JSON_SCHEMA,json:false});
  if(!['1.0','1.1'].includes(doc?.version))return [];
  return normalizeWordLines(doc.lines);
 }catch{return []}
}
const stamp=(m,s,f)=>Number(s)<60?(Number(m)*60+Number(s)+Number('0.'+(f||'0'))):null;
export function parseEnhancedLRC(raw){
 if(typeof raw!=='string'||raw.length>250000)return [];
 const offset=Number(raw.match(/^\[offset:\s*([+-]?\d+)\]/im)?.[1]||0)/1000,lines=[];
 for(const line of raw.split(/\r?\n/)){
  const prefix=line.match(/^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/);if(!prefix)continue;
  const base=stamp(...prefix.slice(1));if(base===null)continue;
  const body=line.slice(prefix[0].length),tags=[...body.matchAll(/<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g)];
  if(!tags.length){lines.push({text:body.trim(),start_ms:Math.max(0,Math.round((base+offset)*1000))});continue}
  const words=[];let valid=!body.slice(0,tags[0].index).trim();
  for(let j=0;j<tags.length;j++){
   const tag=tags[j],s=stamp(...tag.slice(1)),next=tags[j+1],e=next?stamp(...next.slice(1)):null,t=body.slice(tag.index+tag[0].length,next?.index??body.length);
   if(s===null||next&&e===null){valid=false;break}
   if(!t)continue;
   const w={text:t,start_ms:Math.max(0,Math.round((s+offset)*1000))};if(e!==null)w.end_ms=Math.max(0,Math.round((e+offset)*1000));words.push(w);
  }
  const text=body.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g,'');
  const row={text,start_ms:Math.max(0,Math.round((base+offset)*1000))};if(valid&&words.length){row.words=words;const last=words.at(-1);if(Number.isFinite(last.end_ms))row.end_ms=last.end_ms}lines.push(row);
 }
 return normalizeWordLines(lines);
}
export function richLines(row){
 const native=parseLyricsfile(row?.lyricsfile);if(hasWords(native))return native;
 // Karalyr's extra payload may contain structured millisecond lines; accept only validated shape.
 const structured=normalizeWordLines(row?.karalyr?.payload?.lines);if(hasWords(structured))return structured;
 const enhanced=parseEnhancedLRC(row?.syncedLyrics);return hasWords(enhanced)?enhanced:[];
}
export function copyLine(line){return {time:line.time,text:line.text,...(line.role?{role:line.role}:{}),...(line.vocalist?{vocalist:line.vocalist}:{}),...(Number.isFinite(line.end)?{end:line.end}:{}),...(line.words?.length?{words:line.words.map(w=>({text:w.text,start:w.start,end:w.end,...(w.role?{role:w.role}:{}),...(w.vocalist?{vocalist:w.vocalist}:{})}))}:{})}}
export async function wordRequest(url,parent,timeout=3500){
 if(parent.aborted)return null;
 const c=new AbortController(),abort=()=>c.abort();parent.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,timeout);
 try{const r=await fetch(url,{signal:c.signal,credentials:'omit',headers:{Accept:'application/json'}});if(!r.ok)return null;const body=await r.text();if(body.length>900000)return null;return JSON.parse(body)}catch{return null}finally{clearTimeout(timer);parent.removeEventListener('abort',abort)}
}

// A chorus/refrain is a song section, not a backing voice. Unknown overlapping
// vocals remain parallel, not silently relabeled as background.
const EPS=.001;
const endOf=l=>Number.isFinite(l.end)&&l.end>l.time?l.end:Math.max(l.time,...(l.words||[]).map(w=>Number.isFinite(w.end)?w.end:l.time));
const marked=l=>l.role==='background'||(!l.role&&/^\s*\([^()]+\)\s*$/u.test(l.text)&&endOf(l)>l.time);
function splitInline(line){
 if(!line.words?.length||marked(line))return line;
 const main=[],backing=[];let group=[],paren=false;
 function flush(){if(!group.length)return;const text=group.map(w=>w.text).join(''),time=group[0].start,end=Math.max(...group.map(w=>w.end));if(end>time)backing.push({text,time,end,words:group,role:'background'});else main.push(...group);group=[]}
 for(const word of line.words){
  const t=word.text.trim(),opens=t.startsWith('('),closes=t.endsWith(')');
  if(word.role==='background'){flush();group.push(word);flush();continue}
  if(opens&&!paren){flush();paren=true}
  if(paren){group.push(word);if(closes){paren=false;flush()}}
  else main.push(word)
 }
 if(paren)main.push(...group);else flush();
 if(!main.length||!backing.length)return line;
 return {...line,words:main,backing};
}
export function groupOverlappingVocals(lines){
 if(!Array.isArray(lines))return [];
 const ordered=lines.map((line,index)=>({...copyLine(line),_order:index})).sort((a,b)=>a.time-b.time||a._order-b._order);
 const out=[],secondary=[];
 for(const raw of ordered){
  const {_order,...line}=raw;const end=endOf(line),voice={...line,...(end>line.time?{end}: {})};
  if(marked(voice)){secondary.push({...voice,role:'background'});continue}
  if(voice.role==='parallel'&&end>voice.time){secondary.push(voice);continue}
  // A same-onset voice is a parallel part unless the source explicitly says otherwise.
  const last=out.at(-1);
  if(last&&last.text&&voice.text&&Math.abs(last.time-voice.time)<EPS&&end>voice.time&&endOf(last)>last.time){
   if(last.text===voice.text&&endOf(last)===end&&last.role===voice.role&&JSON.stringify(last.vocalist||null)===JSON.stringify(voice.vocalist||null))continue;
   if(voice.role==='lead'&&last.role!=='lead'){out.pop();secondary.push({...last,role:'parallel'});out.push(splitInline(voice))}
   else secondary.push({...voice,role:'parallel'});
  }else if(last&&last.text&&voice.text&&!voice.role&&end>voice.time&&voice.time>last.time&&end<=endOf(last)&&voice.text!==last.text){secondary.push({...voice,role:'parallel'})}
  else out.push(splitInline(voice));
 }
 // Attach background voices to every primary display interval they intersect.
 // A backing that begins before any lead or without overlap remains a readable row.
 for(const voice of secondary){
  const anchors=out.filter(l=>l.text&&l.role!=='background'&&l.time<voice.end&&endOf(l)>voice.time);
  if(!anchors.length||voice.time<anchors[0].time-EPS)out.push({...voice});
 }
 out.sort((a,b)=>a.time-b.time||Number(a.role==='background')-Number(b.role==='background'));
 const unique=(arr,v)=>!arr.some(x=>x.time===v.time&&endOf(x)===endOf(v)&&x.text===v.text&&x.role===v.role&&JSON.stringify(x.vocalist||null)===JSON.stringify(v.vocalist||null));
 return out.map((line,i)=>{
  const next=out[i+1]?.time??Infinity,windowEnd=next===Infinity?endOf(line):next,backing=[...(line.backing||[])];
  // Other lead lines that are still sounding are displayed as parallel, never as chorus.
  for(let j=i-1;j>=0;j--){const old=out[j];if(old.text&&old.role!=='background'&&endOf(old)>line.time){const {backing:_,...voice}=old;const parallel={...voice,role:'parallel'};if(unique(backing,parallel))backing.push(parallel)}}
  for(const voice of secondary)if(!(voice.time===line.time&&voice.text===line.text&&voice.end===line.end)&&voice.time<windowEnd&&voice.end>line.time&&unique(backing,voice))backing.push(voice);
  return {...line,...(backing.length?{backing}: {})}
 });
}
export function vocalVisible(line,position){return Number.isFinite(position)&&position>=line.time&&position<endOf(line)}

// Independent backing timeline. Copies attached to several lead rows represent
// one vocal, not several. Index by actual provider timing and singer identity.
export const backingIdentity=v=>JSON.stringify([v.time,endOf(v),v.text,v.vocalist||null,(v.words||[]).map(w=>[w.text,w.start,w.end])]);
export function alignVocalRoles(lines){
 const ids=new Map();let next=1;
 const identity=v=>{const raw=Array.isArray(v?.vocalist)?v.vocalist[0]:v?.vocalist;return String(raw??'').trim().toLowerCase()};
 const explicit=v=>{const m=identity(v).match(/^(?:v|singer[-_ ]?|vocalist[-_ ]?|role[-_ ]?)?(\d+)$/i);return m&&Number(m[1])>0?Number(m[1]):0};
 const used=new Set();for(const line of lines||[])for(const v of [line,...(line.backing||[])]){const n=explicit(v);if(n&&v.role!=='background')used.add(n)}
 const side=(v,fallback=false)=>{const key=identity(v),n=explicit(v);if(n)return n%2===0;if(!key)return fallback;if(!ids.has(key)){while(used.has(next))next++;ids.set(key,next);used.add(next++)}return ids.get(key)%2===0};
 return (lines||[]).map(line=>{const right=side(line,false);return {...line,vocalRight:right,...(line.backing?.length?{backing:line.backing.map(v=>({...v,vocalRight:v.role==='background'?right:side(v,right)}))}:{})}});
}
export function createBackingTimeline(lines){
 const rows=alignVocalRoles(Array.isArray(lines)?lines:[]),voices=new Map();
 for(const [i,line] of rows.entries()){
  for(const voice of [...(line.backing||[]),...(line.role==='background'?[line]:[])]){
   if(voice.role!=='background'||endOf(voice)<=voice.time)continue;
   const key=backingIdentity(voice);
   if(!voices.has(key))voices.set(key,{key,voice,anchor:i,end:endOf(voice)});
  }
 }
 const entries=[...voices.values()].sort((a,b)=>a.voice.time-b.voice.time),prefix=[];let max=-Infinity;
 for(const e of entries){max=Math.max(max,e.end);prefix.push(max)}
 return {entries,at(position,index){
  if(!Number.isFinite(position)||index<0)return [];
  let lo=0,hi=entries.length;while(lo<hi){const m=(lo+hi)>>1;if(entries[m].voice.time<=position)lo=m+1;else hi=m}
  const result=[];
  for(let j=lo-1;j>=0&&prefix[j]>position;j--){
   const e=entries[j];if(e.end<=position)continue;
   const row=rows[index];if(row?.role==='background'&&backingIdentity(row)===e.key)continue;
   result.push({...e,right:!!rows[e.anchor]?.vocalRight});
  }
  return result.reverse()
 }};
}
