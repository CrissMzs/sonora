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
 for(const [genre,group] of genres){group.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));for(let i=1;i<group.length;i++){link(group[Math.floor((i-1)/6)].id,group[i].id,'genre',genre);if(i>1&&i%4===0)link(group[i-1].id,group[i].id,'genre',genre)}}
 // A single undirected connection consumes one slot at BOTH endpoints.
 // Keep strongest actual collaborations first, then the existing genre candidates.
 const candidates=[...edges.values()].sort((a,b)=>b.collaborations-a.collaborations||b.genres.size-a.genres.size);
 edges.clear();for(const n of nodes.values())n.links.clear();
 for(const e of candidates){const a=nodes.get(e.a),b=nodes.get(e.b);if(a.links.size>=7||b.links.size>=7)continue;edges.set(e.key,e);a.links.add(b.id);b.links.add(a.id)}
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
 // Expand the entire finished layout radially from the original root.
 // Both tangential and radial distances grow, without changing the graph or
 // moving the root. The bounded expansion avoids unmanageably large maps.
 for(const n of nodes.values()){const p=universeSpread(n.x,n.y);n.x=p.x;n.y=p.y}
 return {nodes:[...nodes.values()],edges:[...edges.values()],edgeByKey:edges,byId:nodes,root,components:components.length,order:components.flatMap(c=>c.nodes)};
}

// Smooth monotone radial expansion: near the origin the original spacing
// is preserved; farther away the local separation gradually increases.
export function universeSpread(x,y){
 const radius=Math.hypot(x,y);if(!radius)return {x,y};
 const scale=1800,strength=1.4,expanded=radius+strength*(radius-scale*Math.log1p(radius/scale)),factor=expanded/radius;
 return {x:x*factor,y:y*factor}
}

// Spatial buckets keep viewport lookups independent of the total rendered graph.
export const UNIVERSE_MIN_ZOOM=.4,UNIVERSE_MAX_ZOOM=2;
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

// Breadth-first, permanent map model. Each edge is unlocked once both artists exist.
export function universeBuildState(graph){
 const adjacency=new Map(),loaded=new Set(),edges=new Map();
 for(const e of graph.edges)for(const id of [e.a,e.b]){if(!adjacency.has(id))adjacency.set(id,[]);adjacency.get(id).push(e)}
 return {graph,adjacency,loaded,edges,detail:universeDetailEdges(graph),cursor:0,level:0,complete:graph.nodes.length===0}
}
export function universeBuildStep(state,budget=24){
 if(state.complete)return 0;
 const order=state.graph.order,depth=order[state.cursor]?.depth;let count=0;
 while(state.cursor<order.length&&count<budget&&order[state.cursor].depth===depth){
  const n=order[state.cursor++];state.loaded.add(n.id);state.level=n.depth;count++;
  for(const e of state.adjacency.get(n.id)||[]){if(state.edges.has(e.key)||!state.loaded.has(e.a)||!state.loaded.has(e.b))continue;
   const curve=universeLocalCurve(state.graph.byId.get(e.a),state.graph.byId.get(e.b),e.kind,true),{a,c,b}=curve;
   state.edges.set(e.key,{e,curve,left:Math.min(a.x,c.x,b.x),right:Math.max(a.x,c.x,b.x),top:Math.min(a.y,c.y,b.y),bottom:Math.max(a.y,c.y,b.y)})
  }
 }
 state.complete=state.cursor===order.length;return count
}
// Clip any quadratic to a rectangle, including links with both endpoints offscreen.
export function universeCurveParts(curve,rect){
 const {a,c,b}=curve,inside=p=>p.x>=rect.left-1e-7&&p.x<=rect.right+1e-7&&p.y>=rect.top-1e-7&&p.y<=rect.bottom+1e-7;
 const at=t=>{const u=1-t;return {x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y}};
 if(inside(a)&&inside(b)&&inside(c))return [curve];
 const cuts=[0,1],add=(axis,bound)=>{const A=a[axis]-2*c[axis]+b[axis],B=2*(c[axis]-a[axis]),C=a[axis]-bound,put=t=>{if(t>0&&t<1)cuts.push(t)};
  if(Math.abs(A)<1e-9){if(Math.abs(B)>1e-9)put(-C/B);return}const D=B*B-4*A*C;if(D>=0){const s=Math.sqrt(D);put((-B-s)/(2*A));put((-B+s)/(2*A))}
 };
 add('x',rect.left);add('x',rect.right);add('y',rect.top);add('y',rect.bottom);cuts.sort((a,b)=>a-b);
 const parts=[];for(let i=1;i<cuts.length;i++){const t=cuts[i-1],u=cuts[i];if(u-t<1e-8||!inside(at((t+u)/2)))continue;
  const p=at(t),q=at(u),mid={x:p.x+(u-t)*((1-t)*(c.x-a.x)+t*(b.x-c.x)),y:p.y+(u-t)*((1-t)*(c.y-a.y)+t*(b.y-c.y))};parts.push({a:p,c:mid,b:q})
 }return parts
}
export function universeSceneEdges(state,rect,zoom=2,focus=null){
 const detail=state.detail[universeDetailLimit(zoom)-1],out=new Map();for(const [key,r] of state.edges){if(!detail.has(key)&&!focus?.has(key))continue;if(r.right<rect.left||r.left>rect.right||r.bottom<rect.top||r.top>rect.bottom)continue;
  const parts=universeCurveParts(r.curve,rect);if(parts.length)out.set(key,{...r,parts})
 }return out
}

export function universeSelection(edge,id){return !edge||edge.a===id||edge.b===id}

 // Artist focus is the one-hop neighborhood; edge focus is exactly its endpoints.
 export function universeFocusSelection(graph,artistId,edgeKey){
  const edge=graph?.edgeByKey.get(edgeKey),artist=graph?.byId.get(artistId);
  if(edge)return {nodes:new Set([edge.a,edge.b]),edges:new Set([edge.key])};
  if(artist){const nodes=new Set([artist.id,...artist.links]),edges=new Set();for(const id of artist.links){const key=JSON.stringify([artist.id,id].sort());if(graph.edgeByKey.has(key))edges.add(key)}return {nodes,edges}}
  return null
 }

export function universeDetailLimit(zoom){return Math.max(1,Math.min(7,1+Math.floor(Math.max(0,zoom-.4)/.2+1e-8)))}
export function universeDetailEdges(graph){
 const ranked=[...graph.edges].sort((a,b)=>b.collaborations-a.collaborations||b.genres.size-a.genres.size||a.key.localeCompare(b.key)),levels=[],used=new Set(),degrees=new Map();
 for(let limit=1;limit<=7;limit++){for(const e of ranked){if(used.has(e.key)||(degrees.get(e.a)||0)>=limit||(degrees.get(e.b)||0)>=limit)continue;used.add(e.key);degrees.set(e.a,(degrees.get(e.a)||0)+1);degrees.set(e.b,(degrees.get(e.b)||0)+1)}levels.push(new Set(used))}return levels
}
