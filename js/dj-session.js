// Durable DJ conversation only. Jobs, graphs, timers and credentials are never serialized.
import {normalizeDJTuning} from './music-discovery.js';
export const DJ_HISTORY_LIMIT=10;
const str=(v,n=2000)=>typeof v==='string'?v.slice(0,n):'';
const ids=(v,max=50000)=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.length<=256).slice(0,max):[];
const rows=v=>ids(Array.isArray(v)?v.map(t=>typeof t==='string'?t:t?.id):[],13);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
const intent=v=>{if(!object(v))return null;return {Artist:ids(v.Artist,12),Album:ids(v.Album,12),Genre:ids(v.Genre,12),...(typeof v.year==='string'?{year:v.year}:{}),...(typeof v.comand==='string'?{comand:str(v.comand,64)}:{}),...(typeof v.response==='string'?{response:str(v.response)}:{})}};
const context=v=>object(v)?{prompt:str(v.prompt,2000),intent:intent(v.intent)}:null;
const diagnostic=v=>{try{return object(v)&&JSON.stringify(v).length<=24000?v:null}catch{return null}};
const notes=v=>(Array.isArray(v)?v:[]).filter(x=>typeof x==='string').slice(-3).map(x=>str(x,350));
const turn=v=>({notes:notes(v?.notes),prompt:str(v?.prompt,1000),message:str(v?.message),rowIds:rows(v?.rowIds),part:Math.max(0,Number(v?.part)||0),expanded:v?.expanded===true,debug:diagnostic(v?.debug)});
export function trimDJHistory(history,current=true){return (Array.isArray(history)?history:[]).slice(-(DJ_HISTORY_LIMIT-(current?1:0))).map(turn)}
export function snapshotDJ(d){
 const interrupted=!!d.job&&!d.job.committing,continuing=interrupted&&d.job.continuation;
 return {schema:1,tuning:normalizeDJTuning(d.tuning),proactive:d.proactive!==false,notes:notes(d.notes),proactiveLastAt:Number(d.proactiveLastAt)||0,proactiveEntry:str(d.proactiveEntry,256),sessionPrompt:str(d.sessionPrompt,1000),prompt:str(d.prompt,1000),history:trimDJHistory(d.history,!!d.sessionPrompt),message:str(d.message),status:str(d.status),rowIds:rows(d.restoredRowIds||d.rows),part:Math.max(0,Number(d.part)||0),expanded:d.expanded!==false,continuationTurn:d.continuationTurn===true,perpetual:d.perpetual===true,active:!!(d.active||d.resumeActive)&&(!interrupted||continuing),interrupted,continuing:!!continuing,localOnly:d.localOnly===true,intent:intent(d.intent),intentResolved:d.intentResolved===true,conversationContext:context(d.conversationContext),requestContext:context(d.requestContext),commandSeed:object(d.commandSeed)?{id:str(d.commandSeed.id,256),artist:str(d.commandSeed.artist),artists:ids(d.commandSeed.artists,20),genres:ids(d.commandSeed.genres,20),genre:str(d.commandSeed.genre),album:str(d.commandSeed.album),title:str(d.commandSeed.title)}:null,seen:ids(d.seen),lastRequestEntry:str(d.lastRequestEntry,256),startedAt:Number(d.startedAt)||0,failed:d.failed===true,exhausted:d.exhausted===true,debug:diagnostic(d.debug)};
}
export function restoreDJ(value){
 if(!object(value)||value.schema!==1)return null;
 const v=snapshotDJ({...value,rows:value.rowIds,job:null,resumeActive:false});
 const interrupted=value.interrupted===true,continuing=interrupted&&value.continuing===true;
 return {...v,active:false,resumeActive:!!v.active&&!!v.sessionPrompt&&v.intentResolved,failed:interrupted&&!continuing||v.failed,exhausted:continuing?false:v.exhausted,lastRequestEntry:continuing?'':v.lastRequestEntry,status:interrupted&&!continuing?'Petición interrumpida · puedes reintentar':v.active?'Sesión recuperada · En pausa':v.status,phase:'',job:null};
}
