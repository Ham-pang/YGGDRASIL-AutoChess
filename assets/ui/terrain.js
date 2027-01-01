// A floor is a union of walkable rectangles in battle coordinates. Touching
// edges create passages. Height affects drawing and picking, never weapon range.
const movementBounds={left:-.2,right:11.2,back:-.2,front:5.2};
const floorEpsilon=1e-7;
function platform(left,right,back=.8,front=4.2){
 return {left,right,back,front};
}
function containsPoint(box,p,pad=0){
 return p.x>=box.left-pad&&p.x<=box.right+pad&&p.y>=box.back-pad&&p.y<=box.front+pad;
}
function boxPoint(box,p){
 return {x:Math.max(box.left,Math.min(box.right,p.x)),y:Math.max(box.back,Math.min(box.front,p.y))};
}
// Fraction of a segment supported by continuous floor starting from a.
// Clip to each rectangle and join only intervals touching the current one.
function floorTravel(parts,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const intervals=[];
 for(const r of parts){
  if(containsPoint(r,a,floorEpsilon)&&containsPoint(r,b,floorEpsilon))return 1;
  if(!dx&&(a.x<r.left-floorEpsilon||a.x>r.right+floorEpsilon))continue;
  if(!dy&&(a.y<r.back-floorEpsilon||a.y>r.front+floorEpsilon))continue;
  const start=Math.max(0,dx?((dx>0?r.left:r.right)-a.x)/dx:0,dy?((dy>0?r.back:r.front)-a.y)/dy:0);
  const end=Math.min(1,dx?((dx>0?r.right:r.left)-a.x)/dx:1,dy?((dy>0?r.front:r.back)-a.y)/dy:1);
  if(start<=end+floorEpsilon)intervals.push([start,end]);
 }
 intervals.sort((v,w)=>v[0]-w[0]);
 let limit=0;
 for(const [start,end] of intervals){
  if(start>limit+floorEpsilon)break;
  limit=Math.max(limit,end);
 }
 return limit>1-floorEpsilon?1:limit;
}
function makeFloor(parts){
 const doors=[];
 for(let i=0;i<parts.length;i++)for(const b of parts.slice(i+1)){
  const a=parts[i],left=Math.max(a.left,b.left),right=Math.min(a.right,b.right);
  const back=Math.max(a.back,b.back),front=Math.min(a.front,b.front);
  if(left<=right&&back<=front&&(left<right||back<front))doors.push({x:(left+right)/2,y:(back+front)/2});
 }
 // Cache the shortest path between every pair of passage mouths. A unit
 // can join or leave this graph anywhere it has a clear walk to a mouth.
 const paths=doors.map(a=>doors.map(b=>floorTravel(parts,a,b)===1?
  {length:Math.hypot(a.x-b.x,a.y-b.y),via:a===b?[a]:[a,b]}:{length:Infinity}));
 for(let k=0;k<doors.length;k++)for(const row of paths)for(let j=0;j<row.length;j++){
  const first=row[k],last=paths[k][j],length=first.length+last.length;
  if(length<row[j].length)row[j]={length,via:first.via.concat(last.via.slice(1))};
 }
 return {parts,doors,paths};
}
const plantFloor=makeFloor([
 platform(-.2,2.8),platform(2.8,4.3,.8,1.10),
 platform(4.3,6.7),platform(6.7,8.2,3.80,4.18),platform(8.2,11.2)
]);
function movementFloor(){return currentTerrain()==='duchamp'?plazaFloor:activeFloor()}
function activeFloor(){return battleMaps[currentTerrain()].floor}
function inField(p,pad=0){
 const floor=movementFloor();
 return floor?floor.parts.some(r=>containsPoint(r,p,pad+floorEpsilon)):containsPoint(movementBounds,p,pad);
}
function clearFooting(a,b){
 const floor=movementFloor();
 return !floor||floorTravel(floor.parts,a,b)===1;
}
// The single-file stairs are narrower than the usual separation distance.
// Let allies pass here, but keep opponents blocking each other.
function passingOnStairs(a,b){
 if(a.side!==b.side)return false;
 const floor=movementFloor();
 return !!floor&&floor.parts.some(r=>r.front-r.back<.53&&(containsPoint(r,a,floorEpsilon)||containsPoint(r,b,floorEpsilon)));
}
// The route omits the start point, ends at b, and is shared with order previews.
function groundRoute(a,b){
 const floor=movementFloor();
 if(!floor||floorTravel(floor.parts,a,b)===1)return [b];
 const {parts,doors,paths}=floor;
 const tail=doors.map(d=>floorTravel(parts,d,b)===1?distance(d,b):Infinity);
 let best=Infinity,via=[];
 for(let i=0;i<doors.length;i++){
  if(floorTravel(parts,a,doors[i])!==1)continue;
  const first=distance(a,doors[i]);
  for(let j=0;j<doors.length;j++){
   const path=paths[i][j],cost=first+path.length+tail[j];
   if(cost<best){best=cost;via=path.via}
  }
 }
 return [...via.filter(p=>distance(a,p)>floorEpsilon),b];
}
function clampPosition(u){
 if(isDragon(u)){Object.assign(u,dragonAnchor(u));return}
 const floor=movementFloor();
 if(!floor){
  u.x=Math.max(movementBounds.left,Math.min(movementBounds.right,u.x));
  u.y=Math.max(movementBounds.back,Math.min(movementBounds.front,u.y));
  return;
 }
 if(floor.parts.some(r=>containsPoint(r,u)))return;
 let best=null,gap=Infinity;
 for(const r of floor.parts){
  const p=boxPoint(r,u),d=distance(u,p);
  if(d<gap){best=p;gap=d}
 }
 Object.assign(u,best);
}
// Walking, pushing and dashing stop at the first edge, even for a large step.
// A teleport may choose another deck, so it uses clampPosition instead.
function groundStep(u,dx,dy){
 if(isDragon(u))return;
 const floor=movementFloor();
 if(floor&&(dx||dy)){
  const f=floorTravel(floor.parts,u,{x:u.x+dx,y:u.y+dy});
  dx*=f;dy*=f;
 }
 u.x+=dx;u.y+=dy;
 clampPosition(u);
}
function positionOnDeck(side,list,shape=0,rank=0){
 const columns=[[2.55,1.75,.95,.15],[1.75,.95,2.55,.15],[.15,.95,1.75,2.55]][rank];
 const rows=[[2.5,.95,4.05],[.95,2.5,4.05],[4.05,2.5,.95]][shape];
 // Stagger the two flanks so the first three sprites don't hide each other.
 for(let i=0;i<columns.length;i++)for(const [j,y] of rows.entries()){
  const x=columns[(i+(j?1:0))%columns.length];
  const col=y===2.5?x:x-.29;
  const p={x:side?11-col:col,y};
  if(list.every(v=>distance(v,p)>.61))return p;
 }
 // A full starting area can still receive reinforcements.
 for(let x=0;x<11.2;x+=.67)for(let y=.85;y<=4.2;y+=.66){
  const p={x:side?11-x:x,y};
  if(inField(p)&&list.every(v=>distance(v,p)>.6))return p;
 }
 return {x:side?11:0,y:2};
}
function homeDeck(side){
 const {parts}=activeFloor();
 return parts[side?parts.length-1:0];
}
function inDeployment(p,side){
 if(!inField(p))return false;
 if(currentTerrain()==='eclipse')return true;
 if(activeFloor())return containsPoint(homeDeck(side),p);
 return side?p.x>=7.5:p.x<3.5;
}
function fitDeployment(){
 for(const u of roster)if(isDragon(u))Object.assign(u,dragonAnchor(u));
 // Previously saved teams and move orders may have been set on an open field.
 if(currentTerrain()==='eclipse')return;
 const placed=roster.filter(u=>isDragon(u)||inDeployment(u,u.side));
 for(const u of roster){
  if(u.order?.kind==='move')clampPosition(u.order);
  if(isDragon(u)||inDeployment(u,u.side))continue;
  if(!activeFloor()){
   Object.assign(u,openPosition(u.side,placed));placed.push(u);continue;
  }
  const p=boxPoint(homeDeck(u.side),u);
  Object.assign(u,placed.every(v=>distance(v,p)>.6)?p:positionOnDeck(u.side,placed));
  placed.push(u);
 }
}

// Side-view perspective. Each break in the floor has a back and a front
// endpoint in the 1200 x 600 artwork. Interpolate between adjacent sections.
const plantProfile=[
 // world x, back x, front x, back y, front y
 [-.2, 80, 55,322,460],[2.8,324,360,322,460],
 [4.3,488,456,265,384],[6.7,705,742,265,384],
 [8.2,870,844,322,460],[11.2,1114,1140,322,460]
];
// Flat arenas align the back row with the artwork's floor in the 1200 x 600 view.
const defaultBackY=175,flatFrontY=540;
function project(x,y){
 const map=battleMaps[currentTerrain()];
 if(map.floor){
  let i=1;
  while(i<plantProfile.length-1&&plantProfile[i][0]<x)i++;
  const a=plantProfile[i-1],b=plantProfile[i],t=(x-a[0])/(b[0]-a[0]),v=(y-.8)/3.4;
  const mix=k=>a[k]+(b[k]-a[k])*t;
  return {x:mix(1)*(1-v)+mix(2)*v,y:mix(3)*(1-v)+mix(4)*v,scale:.9+.15*Math.max(0,Math.min(1,v))};
 }
 const v=(y+.5)/6,back=map.backY??defaultBackY;
 return {x:600+(x-5.5)/12*(760+320*v),y:back+(flatFrontY-back)*v,scale:1.3*(.75+.25*v)};
}
function unproject(x,y){
 const map=battleMaps[currentTerrain()];
 if(map.floor){
  // Invert the same trapezoids at pointer height. Only needed on pointer input.
  let lo=-1,hi=12,v;
  for(let i=0;i<32;i++){
   const mid=(lo+hi)/2,a=project(mid,.8),b=project(mid,4.2);
   v=(y-a.y)/(b.y-a.y);
   if(a.x+(b.x-a.x)*v<x)lo=mid;else hi=mid;
  }
  return {x:(lo+hi)/2,y:.8+3.4*v};
 }
 const back=map.backY??defaultBackY,v=(y-back)/(flatFrontY-back);
 return {x:5.5+(x-600)/(760+320*v)*12,y:v*6-.5};
}
function floorRect(c,r,pad){
 const left=r.left-pad,right=r.right+pad,back=r.back-pad,front=r.front+pad;
 const a=project(left,back),b=project(right,back),d=project(left,front),e=project(right,front);
 c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(e.x,e.y);c.lineTo(d.x,d.y);c.closePath();
}
function groundPath(c,side){
 const floor=activeFloor();
 if(!floor){
  const left=side===1?7.5:-.5,right=side===0?3.5:11.5;
  return floorPath([[left,-.5],[right,-.5],[right,5.5],[left,5.5]]);
 }
 c.beginPath();
 if(side!==undefined)floorRect(c,homeDeck(side),.09);
 else for(const r of floor.parts)floorRect(c,r,.055);
}
