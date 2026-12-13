// Local, finite graph: one vertex per artist, no all-pairs genre comparisons.
export function universeGraph(tracks,{artistNames,nameKey,trackGenres,current}){
 const nodes=new Map(),edges=new Map(),genres=new Map();
 const link=(a,b,kind,evidence)=>{if(a===b)return;const key=JSON.stringify([a,b].sort());let edge=edges.get(key);if(!edge){edge={key,a,b,kind,collaborations:0,examples:[],genres:new Set()};edges.set(key,edge);nodes.get(a).links.add(b);nodes.get(b).links.add(a)}if(kind==='collaboration'){edge.kind=kind;edge.collaborations++;if(evidence?.title&&edge.examples.length<5)edge.examples.push(evidence.title)}else if(evidence)edge.genres.add(evidence)};
 const names=t=>{const value=artistNames(t);return Array.isArray(value)?value:[]};
 for(const t of tracks){
  const ids=[];
  for(const label of names(t)){const id=nameKey(label);if(!id)continue;if(!nodes.has(id))nodes.set(id,{id,label,links:new Set(),count:0,genres:new Set(),depth:0,x:0,y:0});const n=nodes.get(id);if(!ids.includes(id)){ids.push(id);n.count++;for(const g of trackGenres(t)||[])if(g)n.genres.add(String(g).toLowerCase())}}
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)link(ids[i],ids[j],'collaboration',t);
 }
 for(const n of nodes.values())for(const g of n.genres){if(!genres.has(g))genres.set(g,[]);genres.get(g).push(n)}
 // Sparse bridges between artists sharing a genre; collaboration edges have priority.
 for(const [genre,group] of genres){group.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));for(let i=1;i<group.length;i++){link(group[Math.floor((i-1)/12)].id,group[i].id,'genre',genre);if(i>1&&i%4===0)link(group[i-1].id,group[i].id,'genre',genre)}}
 const root=names(current||{}).map(nameKey).find(id=>nodes.has(id))||nodes.keys().next().value;
 const seen=new Set(),components=[],ordered=[root,...nodes.keys()].filter(Boolean);
 // Grow each constellation from its actual parent on a collision-free hexagonal lattice.
 // The first six children are immediately next to their parent, even for very high-degree artists.
 const spacing=205,vertical=spacing*Math.sqrt(3)/2,gridKey=(q,r)=>q+','+r;
 const distance=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
 const ringCache=new Map();
 function ring(radius){
  if(ringCache.has(radius))return ringCache.get(radius);
  const cells=[];for(let q=-radius;q<=radius;q++)for(let r=Math.max(-radius,-q-radius);r<=Math.min(radius,-q+radius);r++)if(distance(q,r)===radius)cells.push({q,r});
  cells.sort((a,b)=>Math.atan2(a.r*vertical,(a.q+a.r/2)*spacing)-Math.atan2(b.r*vertical,(b.q+b.r/2)*spacing));ringCache.set(radius,cells);return cells
 }
 const position=(n,q,r)=>{n.q=q;n.r=r;n.x=(q+r/2)*spacing;n.y=r*vertical};
 for(const id of ordered){
  if(seen.has(id))continue;
  const first=nodes.get(id),queue=[first],occupied=new Set([gridKey(0,0)]);seen.add(id);first.depth=0;first.parent=null;position(first,0,0);
  for(let i=0;i<queue.length;i++){
   const n=queue[i],children=[...n.links].filter(key=>!seen.has(key));
   // Preserve collaboration priority and put later children in the nearest free rings.
   let radius=1,slot=0,offsets=ring(radius);
   for(const next of children){
    if(seen.has(next))continue;
    let q,r;
    do{if(slot===offsets.length){offsets=ring(++radius);slot=0}const cell=offsets[slot++];q=n.q+cell.q;r=n.r+cell.r}while(occupied.has(gridKey(q,r)));
    const v=nodes.get(next);seen.add(next);occupied.add(gridKey(q,r));v.depth=n.depth+1;v.parent=n.id;position(v,q,r);queue.push(v)
   }
  }
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const n of queue){l=Math.min(l,n.x);r=Math.max(r,n.x);t=Math.min(t,n.y);b=Math.max(b,n.y)}components.push({nodes:queue,l,r,t,b});
 }
 // Keep separate constellations browsable, with a gap but no artificial inter-artist links.
 const main=components[0],left=main?.l||0,span=Math.max(1200,Math.sqrt(nodes.size)*spacing, (main?.r||0)-left);
 let x=left,y=(main?.b||0)+spacing*2,row=0;
 for(const c of components.slice(1)){
  const w=c.r-c.l+spacing*2,h=c.b-c.t+spacing*2;
  if(x+w>left+span&&row){x=left;y+=row;row=0}
  for(const n of c.nodes){n.x+=x-c.l;n.y+=y-c.t}x+=w;row=Math.max(row,h)
 }
 return {nodes:[...nodes.values()],edges:[...edges.values()],edgeByKey:edges,byId:nodes,root,components:components.length,order:components.flatMap(c=>c.nodes)};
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

export function universeEvidence(edge,graph){
 const a=graph.byId.get(edge.a),b=graph.byId.get(edge.b);
 const genres=[...a.genres].filter(g=>b.genres.has(g)).sort();
 return {a:a.label,b:b.label,kind:edge.kind,collaborations:edge.collaborations,examples:edge.examples,genres};
}
export function universeEase(progress){const t=Math.max(0,Math.min(1,progress));return 1-(1-t)**3}

// The central artist owns every one of its connections, even off screen.
export function universeFocus(nodes,{x,y,zoom,width,height}){
 let best=null,distance=Infinity;for(const n of nodes){const px=n.x*zoom+x,py=n.y*zoom+y;if(px<0||px>width||py<0||py>height)continue;const d=(px-width/2)**2+(py-height/2)**2;if(d<distance){distance=d;best=n}}return best
}
export function universeWantedEdges(nodes,adjacency,focus){
 const ids=new Set(nodes.map(n=>n.id)),wanted=new Map();
 if(focus)for(const e of adjacency.get(focus.id)||[])wanted.set(e.key,e);
 for(const n of nodes)for(const e of adjacency.get(n.id)||[])if(ids.has(e.a)&&ids.has(e.b))wanted.set(e.key,e);
 return wanted
}
// Clip the actual quadratic at the first viewport exit, without a giant SVG.
export function universeClipCurve(curve,rect){
 const {a,c,b}=curve,inside=p=>p.x>=rect.left&&p.x<=rect.right&&p.y>=rect.top&&p.y<=rect.bottom;
 if(!inside(a))return null;
 if(inside(c)&&inside(b))return curve;
 const at=t=>{const u=1-t;return {x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y}};
 let lo=0,hi=1,found=false;
 for(let i=1;i<=24;i++){const t=i/24;if(!inside(at(t))){hi=t;lo=(i-1)/24;found=true;break}}
 if(!found)return curve;
 for(let i=0;i<16;i++){const m=(lo+hi)/2;if(inside(at(m)))lo=m;else hi=m}
 return {a,c:{x:a.x+(c.x-a.x)*lo,y:a.y+(c.y-a.y)*lo},b:at(lo)}
}
