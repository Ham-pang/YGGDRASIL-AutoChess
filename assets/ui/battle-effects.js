'use strict';

// The sheets have unequal gutters. Each row supplies the cuts and the pivot
// (ground level for area effects, centre of the strike for contact effects).
const battleSprites=(()=>{
 const rows={};
 function sheet(file,specs,pixelRows){
  const img=new Image();
  img.src='assets/images/sprites/'+file;
  for(const [name,...original] of specs)rows[name]={img,original,pixel:pixelRows?.[name]};
 }
 // The pixel sheet was repacked, so its frame boundaries are not a uniform scale of the original.
 const pixelCuts=[0,32,92,165,229,280];
 sheet('battle-effects.png?v=2',[
  ['hit',0,253,137,[0,244,479,754,1004,1254],[130,377,619,872,1122]],
  ['slash',258,485,380,[0,241,472,755,1006,1254],[130,372,614,876,1123]],
  ['fire',488,732,702,[0,235,454,745,1001,1254],[128,356,604,869,1123]],
  ['ice',735,976,943,[0,232,457,748,1004,1254],[128,357,607,875,1122]],
  ['heal',979,1254,1176,[0,234,468,742,1002,1254],[127,363,614,875,1124]]
 ],{
  hit:  [0,62,31,pixelCuts,[9,70,131,194,256]],
  slash:[62,120,92,pixelCuts,[9,69,130,194,256]],
  fire: [120,180,172,pixelCuts,[8,65,128,194,257]],
  ice:  [180,243,232,pixelCuts,[8,65,127,195,257]],
  heal: [243,296,291,pixelCuts,[8,67,129,195,256]]
 });
 sheet('skill-effects.png',[
  ['shot',0,223,128,[0,222,449,759,1026,1269],[110,302,507,788,1077]],
  ['poison',224,481,372,[0,221,443,759,1026,1269],[113,338,600,887,1134]],
  ['quake',482,686,643,[0,209,442,762,1032,1269],[103,334,606,889,1145]],
  ['mind',687,932,814,[0,220,449,756,1031,1269],[115,336,610,895,1145]],
  ['charge',933,1239,1087,[0,221,447,759,1031,1269],[108,336,602,897,1145]]
 ]);
 function paint(c,name,t,x,y,size,flip=false,angle=0){
  if(t<0||t>=1)return;
  const {img,original,pixel}=rows[name];
  if(!img.naturalWidth)return;
  const compact=pixel&&img.naturalWidth===280&&img.naturalHeight===296;
  const [top,bottom,base,cuts,centres]=compact?pixel:original;
  const i=Math.floor(t*5),left=cuts[i],w=cuts[i+1]-left,h=bottom-top,k=size/(compact?64:260);
  c.save();
  c.imageSmoothingEnabled=false;
  c.translate(Math.round(x),Math.round(y));
  if(angle)c.rotate(angle);
  if(flip)c.scale(-1,1);
  if(t>.85)c.globalAlpha*=Math.min(1,(1-t)/.15);
  c.drawImage(img,left,top,w,h,Math.round((left-centres[i])*k),Math.round((top-base)*k),Math.round(w*k),Math.round(h*k));
  c.restore();
 }
 return {paint};
})();

// A snapshot of the action, independent of damage rolls and subsequent movement.
function battleFlash(u,sprite,size,duration,height=36,flip=false,delay=0){
 effects.push({sprite,x:u.x,y:u.y,size,height,flip,duration,ttl:duration+delay});
}

function strikeFlash(u,t,kind,flame,mental){
 const flip=t.x<u.x;
 if(kind==='icicle'||kind==='blizzard')battleFlash(t,'ice',100,.5,0,flip,kind==='icicle'?.13:.05);
 // The point of impact flashes as the victim leaves the ground. The fan follows John's motion.
 else if(kind==='eruption')battleFlash(t,'fire',88,.46,0,flip);
 else if(flame)battleFlash(t,'fire',88,.46,0,flip,kind==='blaze'?.23:.06);
 else if(mental||kind==='mirror'||kind==='revenge')battleFlash(t,'mind',91,.44,40,flip);
 else if(['blaster','lightRush','lightBeam','metalBurst'].includes(kind))battleFlash(t,'charge',89,.36,36,flip,.06);
 else if(['blade','nightstick','baton','strike','train'].includes(kind)||kind==='normal'&&u.range<=1)
  battleFlash(t,'slash',103,.31,39,flip);
 else battleFlash(t,'hit',kind==='forcePunch'?108:74,.29,36,flip,.06);
}

// Project multiple emanations onto the battlefield, far edge first.
function drawAreaSprites(c,e){
 const name=e.frost?'ice':'fire',t=1-e.ttl/.55;
 const radius=e.frost?3:2;
 for(let i=0;i<10;i++){
  const angle=Math.PI*(i%2?1.5-(i+1)/10:1.5+i/10);
  const p=project(e.x+Math.cos(angle)*radius*.84,e.y+Math.sin(angle)*radius*.84);
  const phase=t*1.36-(i%3)*.09-.12;
  c.globalAlpha=.8;
  battleSprites.paint(c,name,phase,p.x,p.y,78*p.scale,i%2);
 }
}

function drawCombatEffect(c,e){
 const paint=battleSprites.paint;
 if(e.light){drawLight(c,e);return}
 if(e.volcano){
  const t=1-e.ttl;
  c.globalAlpha=.13*Math.sin(Math.PI*t);c.fillStyle='#ff5d24';c.fillRect(0,0,1200,600);
  c.globalAlpha=.8;
  for(let i=0;i<32;i++){
   const p=project((i%8)*1.5+(i*3%5)*.2-.35,Math.floor(i/8)*1.6+(i%3)*.26);
   paint(c,'fire',t*1.8-(i*13%17)/22,p.x,p.y,115*p.scale,i%2);
  }
  return;
 }
 if(e.frost||e.zone){drawAreaSprites(c,e);return}
 if(e.from){drawShot(c,e);return}
 const p=project(e.x,e.y),k=p.scale;
 if(e.sprite)paint(c,e.sprite,1-e.ttl/e.duration,p.x,p.y-e.height*k,e.size*k,e.flip);
 else if(e.blessing){
  paint(c,'heal',1-e.ttl,p.x,p.y,149*k);
  paint(c,e.color==='#72e6ff'?'charge':'hit',1-e.ttl*1.32,p.x,p.y-83*k,64*k);
 }else if(e.explosion){
  const t=1-e.ttl/.5;
  paint(c,'quake',t*1.25,p.x,p.y,191*k);
  paint(c,'fire',t,p.x,p.y,146*k);
 }else if(e.impact){
  const t=1-e.ttl/(e.duration||.48);
  if(e.victoria)paint(c,'quake',t,p.x,p.y,160*k);
  paint(c,'hit',t,p.x,p.y-32*k,(e.victoria?126:99)*k,e.dx<0);
 }else if(e.stomp){
  const t=1-e.ttl/.38;
  paint(c,'quake',t,p.x,p.y,139*k);
 }else if(e.hitbox){
  const t=1-e.ttl/.38;
  paint(c,'slash',t,p.x,p.y-40*k,106*k);
  if(e.large)paint(c,'slash',t*1.25-.25,p.x,p.y-40*k,143*k,true);
 }
}

function drawShot(c,e){
 const a=project(e.from.x,e.from.y),b=project(e.to.x,e.to.y),paint=battleSprites.paint;
 const t=Math.max(0,1-e.ttl/(e.flame?.38:.22)),dir=b.x>=a.x?1:-1;
 const y=b.y-38*b.scale;
 if(e.forcePunch){
  c.translate(b.x-dir*(1-t)*34,y);c.scale(dir*b.scale,b.scale);
  c.imageSmoothingEnabled=false;
  if(forceArm.naturalWidth)c.drawImage(forceArm,-83,-18,90,90*forceArm.naturalHeight/forceArm.naturalWidth);
  return;
 }
 const muzzle=e.muzzle||e.burst;
 const sx=a.x+((muzzle||0)*(e.robotShot?29*(unitScale.clap??1):26))*a.scale;
 const sy=a.y-(e.muzzleHeight??(e.blaster?55:e.burst||e.robotShot?41:e.muzzle?68:36))*a.scale;
 const dx=b.x-sx,dy=y-sy,angle=Math.atan2(dy,dx);
 if(e.icicle||e.bolt){
  const f=Math.min(1,t*1.23),x=sx+dx*f,py=sy+dy*f;
  if(e.icicle)paint(c,'ice',.44,x,py,41,false,angle+Math.PI/2);
  else paint(c,'fire',.24+t*.35,x,py+10,47);
  return;
 }
 if(e.flame){
  const phase=e.duration?1-e.ttl/e.duration:t;
  const count=Math.max(3,Math.ceil(Math.hypot(dx,dy)/29));
  for(let i=0;i<=count;i++){
   const f=i/count,size=38+38*f;
   paint(c,'fire',phase*1.55-.55*f,sx+dx*f,sy+dy*f+(muzzle?size*.32:16),size,i%2);
  }
  return;
 }
 if(muzzle){
  paint(c,e.blaster?'charge':'shot',t,sx,sy,e.blaster?46:66,false,angle);
  for(let i=0;i<(e.burst?3:1);i++){
   const f=t*1.6-i*.28;
   if(f>1||f<0)continue;
   c.save();c.translate(sx+dx*f,sy+dy*f+i*3);c.rotate(angle);
   c.fillStyle=e.blaster?'#2cbfff':'#f87a27';c.fillRect(-24,-2,25,4);
   c.fillStyle=e.blaster?'#d2ffff':'#ffe99c';c.fillRect(-16,-1,19,2);
   c.restore();
  }
 }else if(!e.contact){
  c.strokeStyle=e.color;c.globalAlpha=1-t;c.lineWidth=2;c.beginPath();c.moveTo(sx,sy);c.lineTo(b.x,y);c.stroke();
 }
}

