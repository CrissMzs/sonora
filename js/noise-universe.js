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
  let radius=0;for(let d=1;d<levels.length;d++){const group=levels[d];radius=Math.max(radius+150,group.length*96/(Math.PI*2));group.forEach((n,i)=>{const a=i*Math.PI*2/group.length-Math.PI/2-d*.18;n.x=Math.cos(a)*radius;n.y=Math.sin(a)*radius})}
  components.push({nodes:queue,radius:Math.max(75,radius+50)});
 }
 // Pack disconnected constellations into separate rows around the central one.
 const main=components[0],span=Math.max(500,Math.sqrt(nodes.size)*135,2*(main?.radius||0));let x=-(main?.radius||0),y=(main?.radius||0)+150,row=0;
 for(const c of components.slice(1)){const d=c.radius*2+70;if(x+d>span&&row){x=-(main?.radius||0);y+=row;row=0}for(const n of c.nodes){n.x+=x+c.radius;n.y+=y+c.radius}x+=d;row=Math.max(row,d)}
 return {nodes:[...nodes.values()],edges:[...edges.values()],byId:nodes,root,components:components.length,order:components.flatMap(c=>c.nodes)};
}

// The graph remains complete; only nearby portraits become animated DOM nodes.
export function universeViewport(nodes,{x,y,zoom,width,height,root,pinned,limit=96}){
 const result=[],priority=new Set([root,pinned].filter(Boolean)),extra=[];
 for(const n of nodes){
  if(priority.has(n.id)){result.push(n);continue}
  if(zoom<.28)continue;
  const px=n.x*zoom+x,py=n.y*zoom+y;
  if(px< -100||px>width+100||py< -100||py>height+100)continue;
  extra.push({n,d:(px-width/2)**2+(py-height/2)**2});
 }
 if(extra.length>limit)extra.sort((a,b)=>a.d-b.d);
 return result.concat(extra.slice(0,Math.max(0,limit-result.length)).map(x=>x.n));
}
