// Local, finite graph: one vertex per artist, no all-pairs genre comparisons.
export function universeGraph(tracks,{artistNames,nameKey,trackGenres,current}){
 const nodes=new Map(),edges=new Map(),genres=new Map();
 const link=(a,b,kind)=>{if(a===b)return;const key=JSON.stringify([a,b].sort());if(edges.has(key))return;edges.set(key,{a,b,kind});nodes.get(a).links.add(b);nodes.get(b).links.add(a)};
 const names=t=>{const value=artistNames(t);return Array.isArray(value)?value:[]};
 for(const t of tracks){
  const ids=[];
  for(const label of names(t)){const id=nameKey(label);if(!id)continue;if(!nodes.has(id))nodes.set(id,{id,label,links:new Set(),count:0,genres:new Set(),depth:0,x:0,y:0});const n=nodes.get(id);if(!ids.includes(id)){ids.push(id);n.count++;for(const g of trackGenres(t)||[])if(g)n.genres.add(String(g).toLowerCase())}}
  for(let i=1;i<ids.length;i++)link(ids[0],ids[i],'collaboration');
 }
 for(const n of nodes.values())for(const g of n.genres){if(!genres.has(g))genres.set(g,[]);genres.get(g).push(n)}
 // Sparse bridges between artists sharing a genre; collaboration edges have priority.
 for(const group of genres.values()){group.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));for(let i=1;i<group.length;i++)link(group[Math.floor((i-1)/4)].id,group[i].id,'genre')}
 const root=names(current||{}).map(nameKey).find(id=>nodes.has(id))||nodes.keys().next().value;
 const seen=new Set(),components=[],ordered=[root,...nodes.keys()].filter(Boolean);
 for(const id of ordered){if(seen.has(id))continue;const queue=[nodes.get(id)],levels=[];seen.add(id);queue[0].depth=0;
  for(let i=0;i<queue.length;i++){const n=queue[i];(levels[n.depth]??=[]).push(n);for(const next of n.links){if(seen.has(next))continue;seen.add(next);const v=nodes.get(next);v.depth=n.depth+1;queue.push(v)}}
  let radius=0;for(let d=1;d<levels.length;d++){const group=levels[d];radius=Math.max(radius+100,group.length*52/(Math.PI*2));group.forEach((n,i)=>{const a=i*Math.PI*2/group.length-d*.42;n.x=Math.cos(a)*radius;n.y=Math.sin(a)*radius})}
  components.push({nodes:queue,radius:Math.max(75,radius+50)});
 }
 // Pack disconnected constellations into separate rows around the central one.
 const main=components[0],span=Math.max(500,Math.sqrt(nodes.size)*135,2*(main?.radius||0));let x=-(main?.radius||0),y=(main?.radius||0)+150,row=0;
 for(const c of components.slice(1)){const d=c.radius*2+70;if(x+d>span&&row){x=-(main?.radius||0);y+=row;row=0}for(const n of c.nodes){n.x+=x+c.radius;n.y+=y+c.radius}x+=d;row=Math.max(row,d)}
 return {nodes:[...nodes.values()],edges:[...edges.values()],byId:nodes,root,components:components.length};
}
export function openUniverse(options){
 if(document.querySelector('[data-noise-universe]'))return;
 const dialog=document.createElement('dialog');dialog.dataset.noiseUniverse='';dialog.setAttribute('aria-label','Nøise Universe');
 dialog.style.cssText='position:fixed;inset:0;margin:auto;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#080b18;color:#fff;overflow:hidden;box-sizing:border-box';
 dialog.innerHTML='<div style="position:absolute;inset:0;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)"><header style="display:flex;align-items:center;gap:10px;padding:16px"><div style="flex:1"><strong style="font-size:22px">Nøise Universe</strong><div data-summary style="font-size:12px;color:#aab4ce">Construyendo mapa…</div></div><button data-close style="padding:10px;color:white;background:#252b40;border:0;border-radius:12px">Cerrar</button></header><canvas tabindex="0" aria-label="Mapa de artistas: arrastra para moverte, pellizca para ampliar" style="display:block;flex:1;min-height:0;width:100%;touch-action:none;overscroll-behavior:none"></canvas><div style="display:flex;align-items:center;padding:8px 16px;gap:8px"><div data-detail style="flex:1;min-height:32px;color:#c7cce3;font-size:13px">Pellizca para ampliar · Arrastra para explorar</div><button data-artist hidden>Ver artista</button></div><footer style="display:flex;gap:8px;align-items:center;padding:8px 16px 16px"><input data-search placeholder="Buscar artista" aria-label="Buscar artista" style="flex:1;min-width:0;background:#171d30;color:white;border:1px solid #39425e;border-radius:10px;padding:10px"><button data-minus aria-label="Alejar">−</button><button data-plus aria-label="Acercar">+</button><button data-reset>Ver todo</button></footer></div>';
 document.body.append(dialog);dialog.showModal();
 const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),detail=dialog.querySelector('[data-detail]'),search=dialog.querySelector('[data-search]'),controller=new AbortController(),signal=controller.signal;
 let graph=null,frame=0,buildFrame=0,w=1,h=1,dpr=1,scale=1,cx=0,cy=0,selected=null,dragged=false,down=null,observer;
 const portraits=new Map(),artistButton=dialog.querySelector('[data-artist]');
 const pointers=new Map(),clamp=v=>Math.min(8,Math.max(.003,v));
 const listen=(el,type,fn,extra={})=>el.addEventListener(type,fn,{...extra,signal});
 const screen=n=>({x:(n.x-cx)*scale+w/2,y:(n.y-cy)*scale+h/2});
 const wake=()=>{if(!frame&&dialog.open)frame=requestAnimationFrame(draw)};
 function resize(){const r=canvas.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);wake()}
 function fit(){if(!graph?.nodes.length)return;let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const n of graph.nodes){l=Math.min(l,n.x);r=Math.max(r,n.x);t=Math.min(t,n.y);b=Math.max(b,n.y)}cx=(l+r)/2;cy=(t+b)/2;scale=clamp(Math.min(w/(r-l+160),h/(b-t+160)));wake()}
 function zoom(next,x=w/2,y=h/2){const old=scale;scale=clamp(next);cx+=(x-w/2)*(1/old-1/scale);cy+=(y-h/2)*(1/old-1/scale);wake()}
 function select(n,center=false){selected=n;artistButton.hidden=false;if(center){cx=n.x;cy=n.y;scale=Math.max(scale,.85)}detail.textContent=n.label+' · '+n.count+' canciones · '+n.links.size+' conexiones · nivel '+n.depth;wake()}
 function portrait(n){if(!options.artistImage)return null;const url=options.artistImage(n.label);if(!url)return null;let item=portraits.get(n.id);if(item?.url===url)return item.image.complete&&item.image.naturalWidth?item.image:null;if(portraits.size>=128){const key=portraits.keys().next().value;const old=portraits.get(key);old.image.onload=null;portraits.delete(key)}const image=new Image();item={url,image};portraits.set(n.id,item);image.onload=wake;image.src=url;return null}
 function draw(){frame=0;if(!ctx||!dialog.open)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const bg=ctx.createRadialGradient(w*.35,h*.35,0,w*.45,h*.5,Math.max(w,h));bg.addColorStop(0,'#202440');bg.addColorStop(.55,'#10172c');bg.addColorStop(1,'#060913');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  for(let i=0;i<85;i++){ctx.fillStyle=i%5===0?'#8c9bcc77':'#d1dbff33';ctx.fillRect((i*137.37)%w,(i*97.13)%h,i%5===0?2:1,i%5===0?2:1)}
  if(!graph)return;const visible=p=>p.x>=-50&&p.x<=w+50&&p.y>=-50&&p.y<=h+50;
  ctx.lineWidth=.65;for(const kind of ['genre','collaboration']){ctx.strokeStyle=kind==='genre'?'#7988c62c':'#bacaff66';ctx.beginPath();for(const e of graph.edges){if(e.kind!==kind)continue;const a=screen(graph.byId.get(e.a)),b=screen(graph.byId.get(e.b));if(Math.max(a.x,b.x)<0||Math.min(a.x,b.x)>w||Math.max(a.y,b.y)<0||Math.min(a.y,b.y)>h)continue;ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo((a.x+b.x)/2-(b.y-a.y)*.12,(a.y+b.y)/2+(b.x-a.x)*.12,b.x,b.y)}ctx.stroke()}
  let portraitBudget=64;for(const n of graph.nodes){const p=screen(n);if(!visible(p))continue;const active=n===selected||n.id===graph.root,r=Math.max(2,Math.min(24,(active?19:6+Math.log2(n.count+1)*1.5)*scale));const hue=[...n.id].reduce((s,c)=>(s*31+c.charCodeAt(0))%360,0);ctx.fillStyle=active?'#f5e4ff':'hsl('+hue+' 68% 70%)';if(scale>.35||active){ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=active?15:6}ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;const img=r>=9&&portraitBudget-->0?portrait(n):null;if(img){ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.clip();const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,p.x-r,p.y-r,r*2,r*2);ctx.restore()}if(active||scale>.65){ctx.font=(active?'600 ':'')+'11px system-ui';ctx.fillStyle='#eef0ff';ctx.textAlign='center';ctx.fillText(n.label,p.x,p.y+r+13,150)}}
 }
 function point(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function pair(){const [a,b]=[...pointers.values()];return a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null}
 listen(canvas,'pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;canvas.setPointerCapture(e.pointerId);const p=point(e);pointers.set(e.pointerId,p);if(pointers.size===1){down=p;dragged=false}else dragged=true});
 listen(canvas,'pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),before=pair(),p=point(e);pointers.set(e.pointerId,p);const after=pair();if(before&&after&&before.d>0){dragged=true;cx-=(after.x-before.x)/scale;cy-=(after.y-before.y)/scale;zoom(scale*after.d/before.d,after.x,after.y)}else if(pointers.size===1){if(down&&Math.hypot(p.x-down.x,p.y-down.y)>5)dragged=true;if(dragged){cx-=(p.x-old.x)/scale;cy-=(p.y-old.y)/scale;wake()}}});
 function end(e){if(!pointers.has(e.pointerId))return;const p=point(e),tap=e.type==='pointerup'&&pointers.size===1&&!dragged;pointers.delete(e.pointerId);if(tap&&graph){let best=null,d=30;for(const n of graph.nodes){const q=screen(n),v=Math.hypot(q.x-p.x,q.y-p.y);if(v<d){best=n;d=v}}if(best)select(best);else{selected=null;artistButton.hidden=true;detail.textContent='Pellizca para ampliar · Arrastra para explorar';wake()}}}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,end);
 listen(canvas,'wheel',e=>{e.preventDefault();const p=point(e);zoom(scale*Math.exp(-e.deltaY*.0015),p.x,p.y)},{passive:false});
 listen(dialog.querySelector('[data-plus]'),'click',()=>zoom(scale*1.35));listen(dialog.querySelector('[data-minus]'),'click',()=>zoom(scale/1.35));listen(dialog.querySelector('[data-reset]'),'click',fit);
 listen(search,'input',()=>{const q=options.nameKey(search.value.trim());if(!q||!graph)return;const n=graph.byId.get(q)||graph.nodes.find(n=>n.id.includes(q));if(n)select(n,true)});
 listen(artistButton,'click',()=>{if(!selected)return;const name=selected.label;dialog.close();options.onArtist?.(name)});
 listen(dialog.querySelector('[data-close]'),'click',()=>dialog.close());
 listen(dialog,'close',()=>{controller.abort();observer?.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(buildFrame);pointers.clear();for(const {image} of portraits.values())image.onload=null;portraits.clear();dialog.remove()});
 observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 buildFrame=requestAnimationFrame(()=>{if(!dialog.open)return;graph=universeGraph(options.tracks,options);dialog.querySelector('[data-summary]').textContent=graph.nodes.length+' artistas · '+graph.edges.length+' conexiones · '+graph.components+' constelaciones';if(!graph.nodes.length)detail.textContent='No hay artistas disponibles';fit()});
}
