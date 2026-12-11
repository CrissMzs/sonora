// Shared UI progress. Terminal outcomes are exclusive; errors and omissions
// are processed outcomes, not successful transfers.
const clamp=n=>Math.max(0,Math.min(100,Number(n)||0));
export function importTransferSummary(rows,{reading=false,running=false,reviewing=false,selectedCount=0,readCount=0}={}){
 const total=Math.max(rows.length,selectedCount),result={total,complete:0,uploaded:0,skipped:0,failed:0,read:Math.min(total,readCount),compressed:0,active:!!(reading||running||reviewing),percent:0,reading,running,reviewing};
 let effort=0;
 for(const r of rows){
  const state=r.status,p=clamp(r.progress);
  if(state==='completed'){result.uploaded++;result.compressed++;result.complete++;effort+=100}
  else if(state==='duplicate'){result.skipped++;result.complete++;effort+=100}
  else if(state==='error'||state==='invalid'){result.failed++;result.complete++;effort+=100}
  else if(state==='uploading'){result.compressed++;effort+=55+p*.45}
  else if(state==='cover'||state==='pending'&&r.outputBytes>0){result.compressed++;effort+=55}
  else if(state==='encoding')effort+=10+p*.45;
  else if(state==='decoding'||state==='decoded')effort+=10;
  else effort+=10;
 }
 result.read=Math.max(result.read,rows.length);result.pending=Math.max(0,total-result.complete);
 result.percent=total?clamp(effort/total):0;
 return result;
}
export class DownloadTransferLedger{
 constructor(){this.entries=new Map()}
 begin(id,hasActive){if(!hasActive)this.entries.clear();this.entries.set(id,{status:'pending'})}
 finish(id,{ok=false,cancelled=false}={}){if(this.entries.has(id))this.entries.set(id,{status:ok?'uploaded':cancelled?'skipped':'failed'})}
 summary(jobs){
  const s={total:this.entries.size,complete:0,uploaded:0,skipped:0,failed:0,pending:0,active:false,percent:0,obtained:0,prepared:0};let effort=0;
  for(const [id,entry] of this.entries){const state=entry.status;
   if(state==='pending'){const j=jobs.get(id);s.pending++;s.active=true;effort+=clamp(j?.percent);if(j?.phase==='prepare'||j?.phase==='save')s.obtained++;if(j?.phase==='save')s.prepared++}
   else {s[state]++;s.complete++;effort+=100;if(state==='uploaded'){s.obtained++;s.prepared++}}
  }
  s.percent=s.total?clamp(effort/s.total):0;return s;
 }
}
const circle=(percent,icon,small=false)=>'<span class="transfer-ring'+(small?' transfer-ring-small':'')+'" style="--transfer-offset:'+String(100-clamp(percent))+'"><svg class="transfer-ring-svg" viewBox="0 0 48 48" aria-hidden="true"><circle class="transfer-ring-track" cx="24" cy="24" r="20" pathLength="100"/><circle class="transfer-ring-fill" cx="24" cy="24" r="20" pathLength="100" transform="rotate(-90 24 24)"/></svg><span class="transfer-ring-icon">'+icon+'</span></span>';
export function transferHeader(button,{percent=0,active=false,label,icon,action}){
 if(!button)return;
 const key=active?'ring:'+action:'icon:'+action;
 if(button.dataset.transferMode!==key){button.dataset.transferMode=key;button.innerHTML=active?circle(0,icon,true):icon}
 const ring=button.querySelector('.transfer-ring');if(ring)ring.style.setProperty('--transfer-offset',String(100-clamp(percent)));
 button.dataset.action=action;button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-busy',String(active));button.classList.toggle('transfer-active',active);
}
export function transferDashboard(s,{icon,mode='upload'}){
 const down=mode==='download',n=s.total||0,work=down?n:Math.max(0,n-s.skipped);
 const ratio=(x,total)=>total?Math.min(100,100*x/total):0;
 const tile=(name,key,value,total,ico)=>'<div class="transfer-phase" data-transfer-phase="'+key+'">'+circle(ratio(value,total),icon(ico))+'<strong>'+name+'</strong><small>'+value+' de '+total+' ('+Math.round(ratio(value,total))+'%)</small></div>';
 const outcome=(label,value,ico)=>'<div class="transfer-outcome">'+icon(ico)+'<span>'+label+'</span><strong>'+value+'</strong></div>';
 return '<div class="transfer-dashboard" aria-label="Estado de '+(down?'descargas':'subidas')+'"><div class="transfer-summary"><div class="transfer-total">'+circle(s.percent,icon(down?'download':'cloud'))+'<strong>Total</strong><small>'+s.complete+' de '+n+' procesadas</small><small>'+Math.round(s.percent)+'% · '+s.pending+' pendientes</small></div><div class="transfer-outcomes">'+outcome(down?'Guardadas':'Subidas',s.uploaded,'check')+outcome(down?'Canceladas':'Repetidas',s.skipped,down?'close':'copy')+outcome('Conflictos',s.failed,'info')+'</div></div>'+'<div class="transfer-phases">'+(down?tile('Audio obtenido','obtained',s.obtained||0,work,'download')+tile('Preparación','prepared',s.prepared||0,work,'library')+tile('Guardadas','uploaded',s.uploaded,work,'check'):tile('Archivos leídos','read',s.read,n,'music')+tile('Compresión','compressed',s.compressed,work,'library')+tile('Subida','uploaded',s.uploaded,work,'cloud'))+'</div>'+'</div>';
}
export function neuralTransferDashboard(s,{icon}){
 const n=s.total||0,ratio=x=>n?100*x/n:0;
 const tile=(name,k,x,ico)=>'<div class="transfer-phase" data-transfer-phase="'+k+'">'+circle(ratio(x),icon(ico))+'<strong>'+name+'</strong><small>'+x+' de '+n+' ('+Math.round(ratio(x))+'%)</small></div>';
 const outcome=(name,x,ico)=>'<div class="transfer-outcome">'+icon(ico)+'<span>'+name+'</span><strong>'+x+'</strong></div>';
 return '<div class="transfer-dashboard" aria-label="Conversiones Nøise K"><div class="transfer-summary"><div class="transfer-total">'+circle(s.percent,icon('sync'))+'<strong>Total</strong><small>'+s.complete+' de '+n+' guardadas</small><small>'+Math.round(s.percent)+'% · '+s.pending+' pendientes</small></div><div class="transfer-outcomes">'+outcome('Guardadas',s.complete,'check')+outcome('Canceladas',s.cancelled,'close')+outcome('Conflictos',s.failed,'info')+'</div></div><div class="transfer-phases">'+tile('Audio obtenido','obtained',s.obtained,'download')+tile('Separación','separated',s.separated,'music')+tile('Guardadas','saved',s.saved,'check')+'</div></div>';
}
// Preserve existing ring nodes so changing percentages animate rather than
// resetting the SVG. Update only text and CSS values.
export function patchTransferDashboard(host,markup){
 if(!host)return;
 const template=document.createElement('template');template.innerHTML=markup;
 const next=template.content.firstElementChild,old=host.querySelector('.transfer-dashboard');
 if(!old){host.replaceChildren(next);return}
 const rings=old.querySelectorAll('.transfer-ring'),newRings=next.querySelectorAll('.transfer-ring');
 if(rings.length!==newRings.length){host.replaceChildren(next);return}
 rings.forEach((r,i)=>r.style.setProperty('--transfer-offset',newRings[i].style.getPropertyValue('--transfer-offset')));
 const labels=old.querySelectorAll('strong,small'),newLabels=next.querySelectorAll('strong,small');
 labels.forEach((el,i)=>{if(newLabels[i]&&el.textContent!==newLabels[i].textContent)el.textContent=newLabels[i].textContent});
}

export function karaokeSendDashboard(s,{icon}){
 const rows=s.batchRows||s.rows||[],n=rows.length,uploaded=rows.filter(t=>['waiting','cleanup','done','unconfirmed'].includes(t.stage)).length,saved=rows.filter(t=>t.received||['cleanup','done'].includes(t.stage)).length,deleted=rows.filter(t=>t.stage==='done').length;
 const uploadRatio=n?rows.reduce((sum,t)=>sum+(t.size?Math.min(1,t.loaded/t.size):0),0)*100/n:0;
 const tile=(name,key,value,percent,ico)=>'<div class="transfer-phase" data-transfer-phase="'+key+'">'+circle(percent,icon(ico))+'<strong>'+name+'</strong><small>'+value+' de '+n+' ('+Math.round(percent)+'%)</small></div>';
 const ratio=x=>n?100*x/n:0;
 const outcome=(name,x,ico)=>'<div class="transfer-outcome">'+icon(ico)+'<span>'+name+'</span><strong>'+x+'</strong></div>';
 return '<div class="transfer-dashboard" aria-label="Envíos de Nøise K"><div class="transfer-summary"><div class="transfer-total">'+circle(s.percent,icon('cloud'))+'<strong>Total</strong><small>'+deleted+' de '+n+' confirmados</small><small>'+Math.round(s.percent)+'%</small></div><div class="transfer-outcomes">'+outcome('Confirmados',deleted,'check')+outcome('Pendientes',rows.filter(t=>['uploading','waiting','cleanup'].includes(t.stage)).length,'sync')+outcome('Sin confirmar',rows.filter(t=>['error','unconfirmed'].includes(t.stage)).length,'info')+'</div></div><div class="transfer-phases">'+tile('Subida','upload',uploaded,uploadRatio,'cloud')+tile('Recepción','receipt',saved,ratio(saved),'download')+tile('Eliminación R2','delete',deleted,ratio(deleted),'trash')+'</div></div>';
}
