// One calendar for annual release and deletion, independent of the device's time zone.
export function wrappedDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(({type,value})=>[type,value]));
 return {year:Number(p.year),month:Number(p.month),day:Number(p.day),key:p.year+'-'+p.month+'-'+p.day};
}
export function showAnnualWrapped(now=new Date(),force=false){return force||wrappedDate(now).month===12}
export function annualWindow(now=new Date(),forcePreview=false){
 const d=wrappedDate(now),year=d.year+(forcePreview&&d.month===12?1:0),start=(year-1)+'-12-01',end=year+'-11-30';
 return {key:'annual-'+year,year,label:String(year),start,end,through:d.key<end?d.key:end,annual:true,preview:d.month!==12||forcePreview};
}
// The completed cycle remains intact through January 1. December belongs
// to the NEXT cycle, so it must never be deleted by that January's cleanup.
export function statsCutoff(now=new Date()){
 const d=wrappedDate(now);return (d.year-(d.month===1&&d.day===1?2:1))+'-12-01';
}
export function retainStats(rows,now=new Date()){const cutoff=statsCutoff(now);return (rows||[]).filter(r=>r?.day>=cutoff)}
