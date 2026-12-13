// Local, finite graph: one vertex per artist, no all-pairs genre comparisons.
export function universeGraph(tracks,{artistNames,nameKey,trackGenres,current}){
 const nodes=new Map(),edges=new Map(),genres=new Map();
 const link=(a,b,kind)=>{if(a===b)return;const key=JSON.stringify([a,b].sort());if(edges.has(key))return;edges.set(key,{a,b,kind});nodes.get(a).links.add(b);nodes.get(b).links.add(a)};
 const names=t=>{const value=artistNames(t);return Array.isArray(value)?value:[]};
 for(const t of tracks){
  const ids=[];
  for(const label of names(t)){const id=nameKey(label);if(!id)continue;if(!nodes.has(id))nodes.set(id,{id,label,links:new Set(),count:0,genres:new Set(),depth:0,x:0,y:0});const n=nodes.get(id);if(!ids.includes(id)){ids.push(id);n.count++;for(const g of trackGenres(t)||[])if(g)n.genres.add(String(g).toLowerCase())}}
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)link(ids[i],ids[j],'collaboration');
 }
 for(const n of nodes.values())for(const g of n.genres){if(!genres.has(g))genres.set(g,[]);genres.get(g).push(n)}
 // Sparse bridges between artists sharing a genre; collaboration edges have priority.
 for(const group of genres.values()){group.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));for(let i=1;i<group.length;i++){link(group[Math.floor((i-1)/12)].id,group[i].id,'genre');if(i>1&&i%4===0)link(group[i-1].id,group[i].id,'genre')}}
 const root=names(current||{}).map(nameKey).find(id=>nodes.has(id))||nodes.keys().next().value;
 const seen=new Set(),components=[],ordered=[root,...nodes.keys()].filter(Boolean);
 for(const id of ordered){if(seen.has(id))continue;const queue=[nodes.get(id)],levels=[];seen.add(id);queue[0].depth=0;queue[0].parent=null;
  for(let i=0;i<queue.length;i++){const n=queue[i];(levels[n.depth]??=[]).push(n);for(const next of n.links){if(seen.has(next))continue;seen.add(next);const v=nodes.get(next);v.depth=n.depth+1;v.parent=n.id;queue.push(v)}}
  let radius=0;for(let d=1;d<levels.length;d++){const group=levels[d];radius=Math.max(radius+320,group.length>1?320/(2*Math.sin(Math.PI/group.length)):320);group.forEach((n,i)=>{const a=i*Math.PI*2/group.length-Math.PI/2-d*.18;n.x=Math.cos(a)*radius;n.y=Math.sin(a)*radius})}
  components.push({nodes:queue,radius:Math.max(160,radius+160)});
 }
 // Pack disconnected constellations into separate rows around the central one.
 const main=components[0],span=Math.max(500,Math.sqrt(nodes.size)*380,2*(main?.radius||0));let x=-(main?.radius||0),y=(main?.radius||0)+320,row=0;
 for(const c of components.slice(1)){const d=c.radius*2+320;if(x+d>span&&row){x=-(main?.radius||0);y+=row;row=0}for(const n of c.nodes){n.x+=x+c.radius;n.y+=y+c.radius}x+=d;row=Math.max(row,d)}
 return {nodes:[...nodes.values()],edges:[...edges.values()],byId:nodes,root,components:components.length,order:components.flatMap(c=>c.nodes)};
}

// Spatial buckets keep viewport lookups independent of the total rendered graph.
export const UNIVERSE_MIN_ZOOM=.8,UNIVERSE_MAX_ZOOM=2;
export const universeZoomClamp=value=>Math.max(UNIVERSE_MIN_ZOOM,Math.min(UNIVERSE_MAX_ZOOM,Number.isFinite(value)?value:1));
export function universeSpatialIndex(nodes,cell=512){
 const cells=new Map();for(const n of nodes){const key=Math.floor(n.x/cell)+','+Math.floor(n.y/cell);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(n)}
 return {cells,cell};
}
export function universeViewport(nodes,{x,y,zoom,width,height,index,padding=75}){
 const left=(-x-padding)/zoom,right=(width-x+padding)/zoom,top=(-y-padding)/zoom,bottom=(height-y+padding)/zoom;
 const inside=n=>n.x>=left&&n.x<=right&&n.y>=top&&n.y<=bottom;
 if(!index)return nodes.filter(inside);
 const out=[],{cell,cells}=index;for(let ix=Math.floor(left/cell);ix<=Math.floor(right/cell);ix++)for(let iy=Math.floor(top/cell);iy<=Math.floor(bottom/cell);iy++)for(const n of cells.get(ix+','+iy)||[])if(inside(n))out.push(n);return out;
}
// Clip outgoing connections to a short local portion of their original quadratic curve.
// The far endpoint never becomes an enormous SVG compositing surface on iOS.
export function universeLocalCurve(a,b,kind,both,maxReach=280,reverse=false){
 const k=(kind==='genre'?-1:1)*(reverse?-1:1),dx=b.x-a.x,dy=b.y-a.y,c={x:(a.x+b.x)/2-dy*.25*k,y:(a.y+b.y)/2+dx*.25*k};
 const t=both?1:Math.min(1,maxReach/Math.max(1,Math.hypot(dx,dy))*0.8);
 const u={x:a.x+(c.x-a.x)*t,y:a.y+(c.y-a.y)*t},v={x:c.x+(b.x-c.x)*t,y:c.y+(b.y-c.y)*t};
 return {a,c:u,b:{x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t}};
}
