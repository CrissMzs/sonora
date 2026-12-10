import {load,JSON_SCHEMA} from '../vendor/js-yaml.mjs';
const maxLines=4000,maxWords=30000,maxText=65000;
const time=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=7200000?v/1000:null;
const clean=s=>typeof s==='string'?s.replace(/\r/g,''):'';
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
  const line={time:start,text};if(end!==null&&end>=start)line.end=end;
  if(Array.isArray(l.words)&&l.words.length&&l.words.length<=200){
   const raw=l.words,parts=[];let valid=true,last=start-.25;
   for(let i=0;i<raw.length;i++){
    const w=raw[i],s=time(w?.start_ms),explicit=time(w?.end_ms),next=time(raw[i+1]?.start_ms),t=clean(w?.text);
    if(++words>maxWords||s===null||typeof w?.text!=='string'||!t||t.length>500||s<last||(line.end!==undefined&&s>line.end+.25)){valid=false;break}
    const e=explicit??next??line.end??s;if(e<s||e>7200){valid=false;break}
    parts.push({text:t,start:s,end:e});last=s;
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
  if(doc?.version!=='1.0')return [];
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
  const row={text,start_ms:Math.max(0,Math.round((base+offset)*1000))};if(valid&&words.length)row.words=words;lines.push(row);
 }
 return normalizeWordLines(lines);
}
export function richLines(row){
 const native=parseLyricsfile(row?.lyricsfile);if(hasWords(native))return native;
 const enhanced=parseEnhancedLRC(row?.syncedLyrics);return hasWords(enhanced)?enhanced:[];
}
export function copyLine(line){return {time:line.time,text:line.text,...(Number.isFinite(line.end)?{end:line.end}:{}),...(line.words?.length?{words:line.words.map(w=>({text:w.text,start:w.start,end:w.end}))}:{})}}
export async function wordRequest(url,parent,timeout=3500){
 if(parent.aborted)return null;
 const c=new AbortController(),abort=()=>c.abort();parent.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,timeout);
 try{const r=await fetch(url,{signal:c.signal,credentials:'omit',headers:{Accept:'application/json'}});if(!r.ok)return null;const body=await r.text();if(body.length>900000)return null;return JSON.parse(body)}catch{return null}finally{clearTimeout(timer);parent.removeEventListener('abort',abort)}
}

// Lyricsfile has no lead/backing role. Only independently timed, fully nested
// vocal lines qualify for the secondary display. Preserve all other lines.
export function groupOverlappingVocals(lines){
 if(!Array.isArray(lines))return [];
 const timed=x=>!!(x?.text?.trim()&&Number.isFinite(x.time)&&Number.isFinite(x.end)&&x.end>x.time&&x.words?.length&&x.words.every(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>=w.start));
 const ordered=lines.map((line,index)=>({line,index})).sort((a,b)=>a.line.time-b.line.time||(timed(a.line)&&timed(b.line)?b.line.end-a.line.end:0)||a.index-b.index);
 const out=[];
 for(const {line} of ordered){
  const last=out.at(-1);
  if(timed(last)&&timed(line)&&line.time>=last.time&&line.end<=last.end&&line.text!==last.text&&(line.time>last.time||line.end<last.end)&&!(last.backing||[]).some(x=>x.text===line.text&&x.time===line.time&&x.end===line.end)){
   if(!last.backing)last.backing=[];
   last.backing.push(line);
  }else out.push({...line});
 }
 return out;
}
export function vocalVisible(line,position){return Number.isFinite(position)&&position>=line.time&&position<line.end}
