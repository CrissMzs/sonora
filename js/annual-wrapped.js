import {annualWindow,showAnnualWrapped} from './wrapped-calendar.js';
import {summarizeRecap,capsuleGraphic} from './monthly-wrapped.js';
import {canonicalArtists,canonicalNames,nameKey} from './music-metadata.js';
export {annualWindow,showAnnualWrapped};
export const ANNUAL_DURATIONS=[8500,11000,10500,10000,12000,11000,12500,12000,11500,12500,11000,12000,10500,12500,11500,12500,12000,12000,14500,16000];
const fmt=n=>Math.round(n||0).toLocaleString('es-MX');
const min=n=>fmt(n/60);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateLabel=d=>d?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long'}).format(new Date(d+'T12:00:00')):'Sin registro';
const months=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
export function annualSummary(rows,now=new Date(),forcePreview=false){
 const w=annualWindow(now,forcePreview),selected=(rows||[]).filter(r=>r.day>=w.start&&r.day<=w.through&&Number(r.seconds)>0),s=summarizeRecap(selected,w);
 const bins=Array.from({length:12},(_,i)=>{const m=(i+11)%12;return {key:(m===11?w.year-1:w.year)+'-'+String(m+1).padStart(2,'0'),name:months[m],seconds:0,plays:0,artists:new Map(),songs:new Map()}});
 const byMonth=new Map(bins.map(b=>[b.key,b])),labels=canonicalNames(selected),first=new Map();let local=0,completed=0;
 for(const r of selected){const b=byMonth.get(r.day.slice(0,7)),seconds=Number(r.seconds)||0;if(!b)continue;local+=Math.min(seconds,Math.max(0,Number(r.local)||0));completed+=Number(r.completed)||0;b.seconds+=seconds;b.plays+=Number(r.plays)||0;
  if(!first.has(r.id)||r.day<first.get(r.id))first.set(r.id,r.day);
  for(const name of canonicalArtists(r,labels)){const k=nameKey(name),a=b.artists.get(k)||{name,seconds:0};a.seconds+=seconds;b.artists.set(k,a)}
  b.songs.set(r.id,(b.songs.get(r.id)||0)+seconds);
 }
 const timeline=bins.map(b=>({key:b.key,name:b.name,seconds:b.seconds,plays:b.plays,leader:[...b.artists.values()].sort((a,b)=>b.seconds-a.seconds)[0]?.name||'',songCount:b.songs.size,newSongs:[...first.values()].filter(d=>d.startsWith(b.key)).length}));
 const bestMonth=[...timeline].sort((a,b)=>b.seconds-a.seconds)[0];const peakDiscovery=[...timeline].sort((a,b)=>b.newSongs-a.newSongs)[0];
 const days=s.records.activeDays;const firstDay=s.records.days[0]?.day||null,lastDay=s.records.days.at(-1)?.day||null;
 return {...s,timeline,bestMonth:bestMonth?.seconds?bestMonth:null,peakDiscovery:peakDiscovery?.newSongs?peakDiscovery:null,firstDay,lastDay,activeDays:days,local,completed,offlineShare:s.seconds?Math.round(local/s.seconds*100):0,average:days?s.seconds/days:0,repeatShare:s.seconds?Math.round((s.songs[0]?.seconds||0)/s.seconds*100):0,
  personality:{...s.personality,detail:s.personality.detail.replace('Tu mes','Tu año')},dayCount:Math.round((Date.parse(w.end)-Date.parse(w.start))/86400000)+1};
}
export function annualHero(now=new Date(),force=false){
 if(!showAnnualWrapped(now,force))return '';
 const w=annualWindow(now,force);
 return '<section class="annual-home" data-annual-wrapped><button type="button" data-action="annual-wrapped" aria-label="Abrir Wrapped anual '+w.year+'"><span class="annual-home-art" aria-hidden="true"><i></i><i></i><i></i><b>'+w.year+'</b></span><span class="annual-home-copy"><small>NØISE / WRAPPED ANUAL</small><strong>Un año.<br>Tu universo.</strong><span>'+w.year+' · '+(w.preview?'Vista previa':'Tu historia en música')+' <b>→</b></span></span></button></section>';
}
const image=(url,kind='music')=>url?'<img src="'+esc(url)+'" alt="" decoding="async" data-artwork-fallback="'+(kind==='user'?'user':'cover')+'">':'<span class="annual-art-fallback"><svg><use href="#i-'+kind+'"/></svg></span>';
const head=(k,t)=>'<span class="annual-kicker">'+esc(k)+'</span><h2>'+esc(t)+'</h2>';
const rings=(content='')=>'<div class="annual-rings" aria-hidden="true"><i></i><i></i><i></i><i></i><b>'+content+'</b></div>';
const page=(type,body)=>'<article class="annual-page annual-'+type+'">'+body+'</article>';
const metric=(k,value,detail,shape='orbit')=>page(shape,head(k,value)+rings('<span>✦</span>')+'<p>'+esc(detail)+'</p>');
function rank(items,art,unit,artist=false){return '<div class="annual-rank">'+items.map((a,i)=>'<div style="--i:'+i+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+image(art(a),artist?'user':'music')+'<span><strong>'+esc(a.name)+'</strong>'+(!artist?'<small>'+esc(a.artist)+'</small>':'')+'</span><em>'+esc(unit(a))+'</em></div>').join('')+'</div>'}
function bars(s,key){const max=Math.max(1,...s.timeline.map(b=>b[key]));return '<div class="annual-chart">'+s.timeline.map((b,i)=>'<div style="--i:'+i+';--v:'+Math.max(0,b[key]/max*100)+'%"><span>'+esc(b.name)+'</span><i><b></b></i><strong>'+fmt(key==='seconds'?b.seconds/60:b[key])+'</strong></div>').join('')+'</div>'}
export function annualStoryMarkup(s,index,{artistImage=()=>'',songImage=()=>''}={}){
 const top=s.songs[0],artist=s.artists[0],count=s.capsule.length,heard=new Set(s.records.days.map(d=>d.day)),range='1 dic. '+(s.year-1)+' — '+(s.preview?dateLabel(s.through):'30 nov. '+s.year);
 if(index===0)return page('intro','<span class="annual-kicker">NØISE / WRAPPED ANUAL</span>'+rings(String(s.year))+'<h2>Un año en tu universo.</h2><p>'+esc(range)+'</p>'+(s.preview?'<p>Vista previa · escuchas acumuladas hasta hoy</p>':s.firstDay?'<p>Escuchas registradas desde '+esc((s.firstDay))+'</p>':''));
 if(!s.seconds)return page('empty',head('Tu año '+s.year,'Aún no hay escuchas registradas')+'<p>No podemos reconstruir música que no se registró. '+esc(range)+'</p>');
 if(index===1)return page('time',head('El tiempo que fue tuyo',min(s.seconds)+' minutos')+'<div class="annual-timeglass"><i></i><i></i><i></i><strong>'+fmt(s.seconds/3600)+' h</strong></div><p>'+fmt(s.plays)+' reproducciones registradas en este ciclo.</p>');
 if(index===2)return page('calendar',head('Cada día cuenta',fmt(s.activeDays)+' días con música')+'<div class="annual-calendar">'+Array.from({length:s.dayCount},(_,i)=>{const d=new Date(Date.parse(s.start)+i*86400000).toISOString().slice(0,10);return '<i class="'+(heard.has(d)?'heard':'')+'" style="--i:'+i+'"></i>'}).join('')+'</div><p>De '+s.dayCount+' días del ciclo · '+min(s.average)+' min por día activo.</p>');
 if(index===3)return page('timeline',head('Tu año en movimiento','Mes a mes')+bars(s,'seconds')+'<p>Minutos registrados · diciembre a noviembre</p>');
 if(index===4)return page('peak',head('El mes más musical',s.bestMonth?.name||'Sin datos')+rings(min(s.bestMonth?.seconds||0))+'<p>Minutos en tu mes de mayor escucha.</p>');
 if(index===5)return page('cover',head('Tu artista del año',artist?.name||'Sin artista')+'<div class="annual-portrait">'+image(artistImage(artist),'user')+'<i>01</i></div><p>'+min(artist.seconds)+' minutos de escucha · '+fmt(artist.plays)+' reproducciones.</p>');
 if(index===6)return page('ranking',head('Las voces de tu año','Tus 5 artistas')+rank(s.artists,artistImage,a=>min(a.seconds)+' min',true));
 if(index===7)return page('leaders',head('Tus distintas eras','Un artista por mes')+'<div class="annual-leaders">'+s.timeline.map((b,i)=>'<div style="--i:'+i+'"><b>'+esc(b.name)+'</b><strong>'+esc(b.leader||'—')+'</strong></div>').join('')+'</div>');
 if(index===8)return page('record',head('La canción del año',top.name)+'<div class="annual-vinyl"><i></i>'+image(songImage(top))+'</div><p>'+esc(top.artist)+' · '+fmt(top.plays)+' reproducciones</p>');
 if(index===9)return page('ranking songs',head('Tu banda sonora','Tus 5 canciones')+rank(s.songs,songImage,a=>fmt(a.plays)+' plays'));
 if(index===10)return page('split',head('Tu universo sonoro',fmt(s.songCount)+' canciones')+'<div class="annual-duo"><div><b>'+fmt(s.artistCount)+'</b><span>artistas</span></div><div><b>'+fmt(s.plays)+'</b><span>reproducciones</span></div></div><p>Distintos mundos en una sola historia.</p>');
 if(index===11)return page('chart',head('El sonido que te acompañó',s.genres[0]?.name||'Géneros por descubrir')+'<div class="annual-genre">'+s.genres.map((g,i)=>'<div style="--i:'+i+';--v:'+Math.min(100,g.seconds/s.genres[0].seconds*100)+'%"><strong>'+esc(g.name)+'</strong><b>'+min(g.seconds)+' min</b><i></i></div>').join('')+'</div><p>Géneros identificados en tus escuchas.</p>');
 if(index===12)return page('discovery',head('Ampliando tu universo','Primeras escuchas')+bars(s,'newSongs')+'<p>Canciones distintas que aparecieron por primera vez en tu historial del ciclo.</p>');
 if(index===13)return metric('Tu día más musical',dateLabel(s.records.bestDay?.day),min(s.records.bestDay?.seconds||0)+' minutos en un solo día.','burst');
 if(index===14)return metric('Música sin interrupción',fmt(s.records.longest)+' días','Tu racha más larga de días consecutivos con escucha.','streak');
 if(index===15){const o=s.obsession||top;return page('obsession',head('Tu obsesión del año',o.name)+'<div class="annual-portrait">'+image(songImage(o))+'</div><p>'+fmt(o.days)+' días diferentes · '+fmt(o.plays)+' reproducciones.</p>')}
 if(index===16)return page('offline',head('Música donde sea',fmt(s.offlineShare)+'% local')+'<div class="annual-donut" style="--share:'+s.offlineShare+'%"><b>'+min(s.local)+'</b><small>minutos</small></div><p>Tiempo escuchado desde archivos locales, incluso sin conexión.</p>');
 if(index===17)return page('personality',head('Tu identidad musical',s.personality.name)+rings('<span>✦</span>')+'<p>'+esc(s.personality.detail)+'</p>'+(s.records.loop?'<p>Tu bucle récord: '+esc(s.records.loop.name)+' · '+fmt(s.records.loop.count)+' veces.</p>':''));
 if(index===18)return page('finale',head('Tu año, en una imagen',String(s.year))+'<div class="annual-summary"><div>'+image(artistImage(artist),'user')+'<strong>'+esc(artist.name)+'</strong><small>Artista #1</small></div><div>'+image(songImage(top))+'<strong>'+esc(top.name)+'</strong><small>Canción #1</small></div></div><div class="annual-duo"><div><b>'+min(s.seconds)+'</b><span>minutos</span></div><div><b>'+fmt(s.activeDays)+'</b><span>días</span></div></div>');
 return page('capsule',head('NØISE CAPSULE / '+s.year,'Tu año, en '+count+' canciones.')+capsuleGraphic()+'<p>'+count+' '+(count===1?'canción que definió':'canciones que definieron')+' tu ciclo, ordenadas por reproducciones.</p>'+(count?'<button type="button" data-recap-capsule>Ver playlist <span>→</span></button>':''));
}
