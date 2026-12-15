// Shared Connections primitives. DNA uses exactly the same path, timing and reveal.
export function connectionCurve(a,b,k){const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,dx=b.x-a.x,dy=b.y-a.y;return 'M'+a.x+' '+a.y+'Q'+(mx-dy*.25*k)+' '+(my+dx*.25*k)+' '+b.x+' '+b.y}
export function revealConnectionPath(p,dur,delay=0,motion=true){const L=p.getTotalLength();p.style.strokeDasharray=String(L);p.style.strokeDashoffset=String(L);if(!motion||!p.animate){p.style.strokeDashoffset='0';return {p,L,done:Promise.resolve()}}const animation=p.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:dur,delay,fill:'forwards',easing:'ease-in-out'});return {p,L,animation,done:animation.finished.catch(()=>{})}}
export function drawConnectionPath(svg,a,b,k,delay,op,motion=true){const p=svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',connectionCurve(a,b,k));p.setAttribute('class','lab-space-line');p.style.setProperty('--edge-opacity',String(op));svg.appendChild(p);return revealConnectionPath(p,400+Math.random()*500,delay,motion)}
// Keep generation ordered: one trunk, heading, then each row's branches and
// labels. The next level never starts before the previous text has faded in.
export async function buildVerticalConnections(levels,{valid,root,heading,trunk,branch,person,empty,rowStart=()=>{}}){
 if(!valid())return;await root();
 for(const level of levels){if(!valid())return;await trunk(level);if(!valid())return;await heading(level);if(!valid())return;if(!level.rows.length){await empty(level);continue}
  for(const row of level.rows){if(!valid())return;await rowStart(level,row);if(!valid())return;await Promise.all(row.map(async(node,i)=>{await branch(level,row,node,i);if(valid())await person(node)}))}
 }
}
