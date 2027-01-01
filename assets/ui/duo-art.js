'use strict';

const duoAtlases={};
for(const key of ['eggra','chikira']){
 const atlas=new Image();atlas.src='assets/images/sprites/'+key+'.webp?v=duo9';duoAtlases[key]=atlas;
}
function duoGuide(u){
 return [...guideStart,...duoMoveKeys(u).map(key=>['attack',({eggThrow:'武器攻撃（投擲）',eggSlash:'武器攻撃（二連斬り）'})[key]||duoMoves[key].name,key]),...guideEnd];
}
function duoImpact(u,t,key){
 const flip=t.x<u.x;
 switch(key){
  case 'eggFire':case 'eggIce':
   effects.push({breathHit:key,x:t.x,y:t.y,ttl:.22+.075*distance(u,t)});break;
  case 'eggSlash':
   battleFlash(t,'slash',76,.14,31,flip);
   battleFlash(t,'slash',90,.16,51,!flip,.13);break;
  case 'eggSlam':case 'eggThrow':
   battleFlash(t,'slash',145,.38,44,flip);break;
  case 'birdFlurry':
   for(let i=0;i<4;i++)battleFlash(t,'hit',82,.18,25+((i*17)%36),i%2===1,i*.072);
   break;
  default:battleFlash(t,'hit',100,.32,39,flip);
 }
}
// Tiny textures shared by the battle and the unit guide. Only their trajectories
// depend on the board projection. Drawing them never rolls the combat RNG.
let breathTextures;
function makeBreathTextures(){
 function tile(paint){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=32;
  const g=canvas.getContext('2d');
  paint(g);return canvas;
 }
 function mist(inside,mid,edge){
  return tile(g=>{
   const glow=g.createRadialGradient(16,16,0,16,16,16);
   glow.addColorStop(0,inside);glow.addColorStop(.47,mid);glow.addColorStop(1,edge);
   g.fillStyle=glow;g.fillRect(0,0,32,32);
  });
 }
 function shapes(...layers){
  return tile(g=>{for(const [color,d] of layers){g.fillStyle=color;g.fill(new Path2D(d))}});
 }
 return {
  fire:{
   cloud:mist('#ffbe28','#ff6316de','#c31b0500'),
   core:mist('#ffffe1','#ffda45ee','#ff6c1300'),
   puff:shapes(
    ['#ef3710','M1 21 Q9 20 11 14 L5 15 Q12 12 12 6 Q14 10 21 8 Q31 8 30 17 Q27 29 12 24 L15 21 Q9 24 1 21'],
    ['#ff9c13','M6 20 Q16 17 15 10 L20 13 Q24 8 28 15 Q30 26 17 23 L19 20 Z'],
    ['#fff075','M14 19 Q20 18 21 14 Q30 16 24 21 Q21 23 14 19']),
   speck:shapes(['#ff9d27','M0 17 L22 10 31 15 24 20Z'],['#fffdb6','M11 16 L24 13 28 16 24 18Z'])
  },
  frost:{
   cloud:mist('#c7faff','#62c2ffdf','#3a55f500'),
   core:mist('#fcffff','#ccffffef','#71bbff00'),
   puff:shapes(
    ['#9bdfff9c','M1 18 Q7 17 9 12 Q12 7 17 10 Q25 4 30 14 Q32 23 22 24 Q13 24 11 20 Z'],
    ['#eaffffe3','M1 17 Q13 16 13 11 Q16 13 19 10 Q29 8 29 17 Q25 12 20 17 Q16 21 1 17'],
    ['#d5fbffa8','M7 21 Q18 23 19 18 Q24 13 29 19 Q22 18 20 22 Q16 26 7 21']),
   speck:shapes(['#49acee','M0 16 L20 6 32 16 20 26Z'],['#e3ffff','M0 16 L20 6 32 16 19 14 20 26Z']),
   star:shapes(['#efffff','M16 0 L19 12 30 6 22 16 30 26 19 20 16 32 13 20 2 26 10 16 2 6 13 12Z'])
  }
 };
}
function breathPalette(key){
 breathTextures??=makeBreathTextures();
 return key==='eggFire'?breathTextures.fire:breathTextures.frost;
}
function breathParticle(c,img,x,y,size,angle,opacity){
 if(opacity<=0)return;
 c.save();c.globalAlpha*=Math.min(1,opacity);
 c.translate(x,y);c.rotate(angle);
 c.drawImage(img,-size/2,-size/2,size,size);c.restore();
}
// Stable seeds: at any playback speed a mote has the same birth time, path and lifetime.
const breathMotes=(()=>{
 let seed=823;
 const sample=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 return Array.from({length:350},(_,i)=>({
  layer:i<110?0:i<250?1:2,
  start:.287*sample(),life:.22+.158*sample(),
  ray:2*sample()-1,phase:sample()*Math.PI*2,size:.68+.62*sample()
 }));
})();
function drawBreathStream(c,key,age,mouth,endpoint){
 const palette=breathPalette(key),fire=key==='eggFire';
 const half=duoMoves[key].arc/2;
 for(const m of breathMotes){
  const f=(age-m.start)/m.life;
  if(f<0||f>=1)continue;
  // Fan out from a single mouth, then let the leading edge roll and dissipate.
  const end=endpoint(m.ray*half);
  const scale=mouth.scale*(1-f)+end.scale*f;
  const progress=1-(1-f)**1.25;
  const curl=scale*f*(m.layer===2?22:11);
  const x=mouth.x+(end.x-mouth.x)*progress+curl*Math.sin(m.phase+f*7);
  const y=mouth.y+(end.y-mouth.y)*progress+curl*Math.cos(m.phase+f*8)-(fire?13:-6)*scale*f*f;
  const angle=Math.atan2(end.y-mouth.y,end.x-mouth.x);
  const fade=Math.min(1,(1-f)*3,age*18);
  const size=scale*m.size;
  if(!m.layer){
   breathParticle(c,palette.cloud,x,y,size*(19+61*f),0,fade*.64);
  }else if(m.layer===1){
   const core=Math.abs(m.ray)<.55&&Math.sin(m.phase)<.2;
   const spin=fire ? .48*Math.sin(m.phase+f*9):.26*Math.cos(m.phase+f*6);
   breathParticle(c,core?palette.core:palette.puff,x,y,size*(11+24*f)*(fire?1:1.2),angle+spin,fade*(core ? .93:.88));
  }else{
   const snow=!fire&&Math.sin(m.phase)>.38;
   breathParticle(c,snow?palette.star:palette.speck,x,y,size*(fire?8:snow?12:15),snow?m.phase+f*5:angle,Math.min(f*3,fade));
  }
 }
 // Keep the jet continuous at the lips as each group of particles is emitted.
 const strength=Math.min(1,age*22,(.31-age)*20);
 breathParticle(c,palette.core,mouth.x,mouth.y,mouth.scale*19,0,strength);
}
function drawEggBreath(c,e){
 const p=project(e.x,e.y),move=duoMoves[e.breath];
 const s=p.scale*unitScale.eggra;
 const mouth={x:p.x+32*s*e.facing,y:p.y-39*s,scale:s};
 drawBreathStream(c,e.breath,breathLifetime-e.ttl,mouth,offset=>{
  const a=e.angle+offset;
  const range=e.range??move.range;
  const q=project(e.x+range*Math.cos(a),e.y+range*Math.sin(a));
  return {x:q.x,y:q.y-32*q.scale,scale:q.scale};
 });
}
function breathWindup(c,key,frame,age){
 const palette=breathPalette(key),y=frame===10?-47:-39;
 const p=Math.max(0,1+age/.22);
 breathParticle(c,palette.cloud,32,y,8+p*24,0,p);
 for(let i=0;i<12;i++){
  const a=i*2.4,r=5+(1-(i*.31+p)%1)*20;
  breathParticle(c,palette.speck,32+r*Math.cos(a),y+r*Math.sin(a),4+p*4,a,p);
 }
}
function breathImpact(c,e){
 const p=project(e.x,e.y),f=1-e.ttl/.22;
 if(f<0)return;
 const palette=breathPalette(e.breathHit);
 for(let i=0;i<15;i++){
  const a=i*2.4,r=(11+f*(20+i%4*5))*p.scale;
  breathParticle(c,i%3===0?palette.puff:palette.speck,p.x+r*Math.cos(a),p.y-34*p.scale+r*Math.sin(a),
   (i%3===0?25:12)*p.scale,a,1-f);
 }
}
function drawDuoFan(c,e){
 const t=1-e.ttl/.54,p=project(e.x,e.y);
 for(let j=-2;j<=2;j++){
  const a=e.angle+j*Math.PI/12;
  for(let i=0;i<3;i++){
   const phase=(t-i*.11-Math.abs(j)*.025)*1.5;
   if(phase<0||phase>=1)continue;
   const d=.55+phase*2.45,q=project(e.x+d*Math.cos(a),e.y+d*Math.sin(a));
   const y=q.y-37*q.scale;
   c.save();c.translate(q.x,y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
   c.globalAlpha=1-phase*.7;c.scale(q.scale,q.scale);
   c.fillStyle='#ffbc50';c.fillRect(-29,-2,25,4);
   c.fillStyle='#fff8cf';c.fillRect(-42,-1,37,2);c.restore();
   battleSprites.paint(c,'hit',phase,q.x,y,55*q.scale,false);
  }
 }
}
function duoBlade(c,x,y,angle,flip){
 c.save();c.translate(Math.round(x),Math.round(y));c.rotate(angle);if(flip)c.scale(1,-1);
 c.scale(1.4,1.4);
 c.fillStyle='#20142b';c.fillRect(-15,-2,10,5);c.fillRect(-10,-6,4,12);
 c.fillStyle='#c78735';c.fillRect(-14,0,7,2);c.fillRect(-9,-5,2,10);
 const edge=new Path2D('M-7 -2 L-2 -2 2 -3 6 -3 6 -4 10 -4 14 -6 12 -2 9 1 6 1 6 2 2 2 2 3 -6 3 Z');
 c.lineWidth=2;c.strokeStyle='#211b2f';c.stroke(edge);c.fillStyle='#dddff4';c.fill(edge);
 c.fillStyle='#828da1';c.fillRect(-6,0,9,2);c.fillRect(3,-1,5,2);
 c.fillStyle='#ffffef';c.fillRect(-5,-2,9,1);c.fillRect(4,-3,5,1);
 c.restore();
}
function duoRock(c,x,y,t,scale){
 c.save();c.translate(x,y);c.rotate(t*4);c.scale(scale,scale);
 c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#231d2b';
 const edge=new Path2D('M-26 -8 L-17 -22 -3 -27 14 -24 26 -12 29 5 16 23 0 27 -20 18 -29 5 Z');
 c.stroke(edge);c.fillStyle='#69584e';c.fill(edge);
 c.fillStyle='#9a846b';c.fill(new Path2D('M-25 -8 L-15 -21 -2 -25 13 -23 17 -16 9 -9 3 1 -10 7 -20 3 Z'));
 c.fillStyle='#ceb391';c.fill(new Path2D('M-22 -9 L-15 -20 -2 -23 7 -21 -4 -17 -11 -10 Z'));
 c.fillStyle='#453641';c.fill(new Path2D('M-17 14 L1 10 9 -6 22 -10 26 5 15 21 0 24 Z'));
 c.fillStyle='#342e36';c.fillRect(-15,-6,8,3);c.fillRect(-8,-10,3,6);c.fillRect(12,3,8,3);
 c.restore();
}
function duoFeathers(c,t){
 c.save();
 for(let i=0;i<14;i++){
  const a=i*2.4,r=18+t*(39+i%4*7);
  c.save();c.translate(Math.cos(a)*r,-42+Math.sin(a)*r-t*10);
  c.globalAlpha=Math.max(0,Math.sin(t*Math.PI));c.rotate(a+4*t);
  c.fillStyle=i%2?'#483954':'#97839c';c.fillRect(-2,-7,5,12);
  c.fillStyle='#ddd5e6';c.fillRect(0,-9,1,18);c.fillRect(1,-6,3,2);c.fillRect(-3,-2,3,2);
  c.restore();
 }
 c.restore();
}
// Both atlases use 4 columns. Row 0 is movement and row 8 is idle + 3 down poses.
// Chikira's six attacks occupy one full row each. Cuts are fractions of the
// existing cast duration, so art and contact timing never change the turn order.
const birdAttacks={
 birdChop:  [4, .21,.46,.71],
 birdPunch: [8, .23,.51,.78],
 birdSpin:  [12,.22,.44,.74],
 birdFlurry:[16,.25,.50,.75],
 birdRush:  [20,.22,.41,.73],
 birdRock:  [24,.14,.29,.45]
};
const duoClips={
 eggThrow:[4,4,5,7,7,7,6,32],
 eggSlash:[16,17,18,19,20,21,22,23],
 eggFire:[8,9,9,10,10,11,11,11,8],
 eggIce:[8,9,9,10,10,11,11,11,8],
 birdPlumes:[28,30,31,31,32],
 birdCharge:[29,28,30,30,32],
 birdGuard:[28,29,29,29]
};
const danceClip=[12,13,14,15,13,14,15,12,32];
function duoFrame(key,t){
 const row=birdAttacks[key];
 if(row)return row[0]+Number(t>=row[1])+Number(t>=row[2])+Number(t>=row[3]);
 if(key==='eggSlam'){
  // Crouch, take off, hold both blades back at the apex, dive, land, recover.
  if(t<.13)return 24;
  if(t<.30)return 25;
  if(t<.55)return 26;
  if(t<.68)return 27;
  if(t<.78)return 28;
  if(t<.90)return 29;
  return 30;
 }
 const seq=duoClips[key]||danceClip;
 return seq[Math.min(seq.length-1,Math.floor(t*seq.length))];
}
function duoPose(u,pose,index,preview){
 if(pose==='walk')return index%4;
 if(pose==='down'){
  const step=Math.max(0,Math.min(2,index-9));
  if(step===2&&u.type==='eggra'&&u.faint)return 31;
  return 33+step;
 }
 if(pose==='hit')return u.type==='eggra'?30:33;
 if(!preview&&hasRoundBuff(u,'birdGuard'))return 29;
 return 32;
}
// Layer the trails behind the weapons and hands to keep each silhouette readable.
function duoTrails(c,key,t,dx,dy){
 const move=duoMoves[key];
 if(key==='birdFlurry'){
  const i=Math.min(3,Math.floor(t*4));
  battleSprites.paint(c,'hit',t*4-i,dx+[57,53,55,36][i],[-55,-31,-43,-78][i],48,false);
 }else if(key==='birdPunch'||key==='birdChop'||key==='birdSpin'){
  const high=key==='birdSpin',height=high?-61:key==='birdChop'?-46:-40;
  battleSprites.paint(c,'hit',(t-move.impact/move.duration+.045)*4,dx+(high?59:54),height,57,false);
 }else if(key==='eggSlam'){
  battleSprites.paint(c,'slash',(t-.57)*3.1,dx+42,dy-34,96,false,Math.PI*.40);
 }else if(key==='eggSlash'){
  const rising=t>=.5,phase=(t-(rising ? .65 : .15))/.34;
  const y=rising?-23-49*phase:-63+68*phase;
  battleSprites.paint(c,'slash',phase,dx+54,y,62,rising,rising?-.45:.48);
 }else if(key==='eggDance'||key==='eggArmor'){
  battleSprites.paint(c,key==='eggDance'?'mind':'charge',(t-.25)/.75,0,-47,116,false);
 }
}
function duoCell(c,type,frame,size,dx=0,dy=0){
 const img=duoAtlases[type],cell=img.naturalWidth/4;
 if(!cell)return;
 c.imageSmoothingEnabled=false;
 c.drawImage(img,frame%4*cell,Math.floor(frame/4)*cell,cell,cell,Math.round(dx-size/2),Math.round(dy-size*326/352),size,size);
}
function tsukkomiBlink(c,opacity){
 if(opacity<=0)return;
 if(opacity<1){
  c.save();c.globalAlpha*=Math.sin(Math.PI*opacity);
  for(let i=-4;i<=4;i++){
   c.fillStyle=i%2?'#ffdb69':'#fffde6';
   c.fillRect(i*8,-115+((i+4)*23)%43,2,64+((i+4)*17)%40);
  }
  c.restore();
 }
 c.globalAlpha*=opacity;
 c.scale(.4+.6*opacity,1.35-.35*opacity);
}
function drawHarisen(c){
 c.strokeStyle='#392439';c.lineWidth=2.5;
 const fan=new Path2D('M-11 3 L-9 -3 L10 -4 L61 -17 L66 -13 L67 13 L61 17 L10 4 Z');
 c.fillStyle='#fffcef';c.fill(fan);c.stroke(fan);
 for(let i=-3;i<3;i++){
  c.fillStyle=i%2?'#c0c3db':'#fffcf1';
  c.beginPath();c.moveTo(10,i);c.lineTo(65,5*i);c.lineTo(65,5*i+5);c.fill();
 }
 c.fillStyle='#b43131';c.fillRect(5,-5,7,10);
 c.fillStyle='#ffe675';c.fillRect(7,-5,2,10);
}
// Coordinates here are pixels relative to the partner's feet, never board positions.
function drawTsukkomiVisit(c,type,t,headX){
 if(t<=.11||t>=.87)return;
 const egg=type==='eggra',strike=duoMoves.tsukkomi.impact/duoMoves.tsukkomi.duration;
 const swing=Math.min(1,Math.max(0,(t-strike+.145)/.145))**2;
 const recoil=Math.sin(Math.PI*Math.min(1,Math.max(0,(t-strike)/.25)));
 const frame=egg?(t<.26||t>.68?13:t<.46?14:15):(t<.27||t>.68?4:t<.45?5:6);
 // Grip offsets for the raised hand in each frame.
 const [x,y]=({13:[26,-73],14:[18,-81],15:[26,-73],4:[38,-79],5:[5,-115],6:[53,-66]})[frame];
 const headY=egg?-98:-68,reach=egg?87:116;
 c.save();c.translate(headX-reach,0);
 tsukkomiBlink(c,Math.min(1,(t-.11)/.095,(.87-t)/.10));
 duoCell(c,type,frame,(egg?124:136)*unitScale[type]);
 c.save();c.translate(x,y);
 const end=Math.atan2(headY-y,reach-x);
 c.rotate(-1.92+(end+1.92)*swing-.68*recoil);
 const pop=Math.min(1,Math.max(0,(t-.19)/.09),Math.max(0,(.75-t)/.08));
 c.scale(pop,pop);
 if(swing>0&&t<strike+.035){
  c.lineWidth=3;c.strokeStyle='#fff3ad';
  for(const r of [51,61,71]){c.beginPath();c.arc(0,0,r,-1.15,-.08);c.stroke()}
 }
 drawHarisen(c);c.restore();
 if(t>=strike&&t<strike+.17){
  const p=(t-strike)/.17;
  c.translate(reach,headY);c.globalAlpha*=1-p;
  c.beginPath();
  for(let j=0;j<18;j++){
   const r=(j%2?11:30)*(1+p),a=j*Math.PI/9;
   c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.closePath();c.fillStyle='#fffabe';c.strokeStyle='#ff7b29';c.lineWidth=3;c.fill();c.stroke();
 }
 c.restore();
}
function drawTsukkomi(c,u,t,preview){
 if(preview){
  c.scale(.76,.76);
  const other=u.type==='eggra'?'chikira':'eggra';
  c.save();c.translate(57,0);c.scale(-1,1);
  if(t>=.5&&t<.62)c.scale(1.06,.94);
  duoCell(c,other,32,(other==='eggra'?124:136)*unitScale[other]);c.restore();
  drawTsukkomiVisit(c,u.type,t,42);
  c.translate(-80,0);c.scale(unitScale[u.type],unitScale[u.type]);
 }
 const home=Math.min(1,Math.max(0,1-t/.115,(t-.85)/.115));
 if(!home)return;
 tsukkomiBlink(c,home);
 duoCell(c,u.type,32,u.type==='eggra'?124:136);
}
function drawTsukkomiOverlay(c,u){
 const v=partnerOf(u),cast=u.duoCast;
 const p=projectUnit(v?.hp>0?v:cast),dir=project(cast.x,cast.y).x<230?-1:1;
 const t=(time-cast.at+(state==='done'?finishElapsed:0))/duoMoves.tsukkomi.duration;
 c.save();c.translate(p.x,p.y);c.scale(p.scale*dir,p.scale);
 drawTsukkomiVisit(c,u.type,t,15*dir*(v?.facing||(u.side?-1:1)));c.restore();
}
function drawDuo(c,u,pose,index,now,preview){
 const size=u.type==='eggra'?124:136;
 const cast=preview?null:u.duoCast,key=preview?u.weaponPose:cast?.key;
 const active=(pose==='attack'||key==='tsukkomi'&&pose!=='down')&&duoMoves[key];
 const breath=key==='eggFire'||key==='eggIce';
 const age=active?(preview?u.previewPhase*(breath?active.impact+breathLifetime:active.duration):now-cast.at):0;
 const t=active?Math.min(1,Math.max(0,age/active.duration)):0;
 if(active&&key==='tsukkomi')return drawTsukkomi(c,u,t,preview);
 const frame=active?duoFrame(key,t):duoPose(u,pose,index,preview);
 let dx=0,dy=0;
 if(active){
  if(key==='eggSlam'){
   const flight=Math.min(1,Math.max(0,(t-.12)/(active.impact/active.duration-.12)));
   dy=-Math.round(50*4*flight*(1-flight));
   dx=9*Math.sin(Math.PI*Math.pow(t,1.8));
  }else if(key==='eggSlash'){
   // Two steps transfer the weight between the leading and trailing shoulder.
   dx=4*Math.sin(t*Math.PI)+8*Math.sin(t*2*Math.PI)**2;
  }else if(key==='birdFlurry'){
   dx=6*Math.sin((t*4%1)*Math.PI);
  }else if(key==='birdChop'||key==='birdPunch'||key==='birdSpin'){
   dx=10*Math.sin(Math.PI*Math.pow(t,1.28))**2;
  }else if(key==='birdRush'){
   const leap=Math.min(1,Math.max(0,(t-.22)/(.73-.22)));
   dy=-15*Math.sin(leap*Math.PI);
   if(preview)dx=37*Math.sin(leap*Math.PI);
   else if(!cast.done){
    // Follow the same landing point as the charge, including a diagonal approach.
    const dest=units.find(v=>v.id===cast.target&&v.hp>0)||cast;
    const gap=distance(u,dest);
    const f=Math.max(0,1-.68/(gap||1))*Math.min(1,leap*.51/(active.impact/active.duration-.22));
    const p=project(u.x,u.y),q=project(u.x+(dest.x-u.x)*f,u.y+(dest.y-u.y)*f);
    const scale=p.scale*unitScale[u.type];
    dx=(q.x-p.x)*(u.facing||1)/scale;
    dy+=(q.y-p.y)/scale;
   }
  }
 }
 if(active)duoTrails(c,key,t,dx,dy);
 c.save();
 if(!preview&&u.hitUntil>now&&pose!=='down')c.filter='brightness(1.48)';
 duoCell(c,u.type,frame,size,dx,dy);
 c.restore();
 if(!preview&&pose!=='down'){
  if(hasRoundBuff(u,'birdPlumes'))duoFeathers(c,(now*.65)%1);
  if(hasRoundBuff(u,'eggArmor')||hasRoundBuff(u,'birdGuard')){
   c.save();c.strokeStyle=hasRoundBuff(u,'birdGuard')?'#ffbd59':'#71dfff';c.lineWidth=2;
   c.globalAlpha=.6+.21*Math.cos(now*7);c.beginPath();c.ellipse(0,-4,39,10,0,0,2*Math.PI);c.stroke();c.restore();
  }
  if(u.birdCharged)battleSprites.paint(c,'charge',.16+(now*1.5)%.65,0,-40,90,false);
 }
 if(!active)return;
 let targetX=68,targetY=-35;
 if(cast){
  const p=project(u.x,u.y),q=project(cast.x,cast.y),scale=p.scale*(unitScale[u.type]||1);
  targetX=(q.x-p.x)*(u.facing||1)/scale;targetY=(q.y-p.y-36*q.scale)/scale;
 }
 if(key==='eggThrow'&&t>.32&&t<.88){
  const f=(t-.32)/.56,reach=Math.sin(Math.PI*f);
  for(const s of [-1,1])duoBlade(c,24+(targetX-24)*reach,-40+(targetY+40)*reach+s*17*Math.sin(f*Math.PI*2),s*15*f,s<0);
 }else if(['eggArmor','eggDance','eggRevive','eggHeal'].includes(key)){
  if(t>=1/9&&t<7/9){
   const f=(t-1/9)*1.5;
   for(const s of [-1,1])duoBlade(c,s*(18+16*Math.sin(Math.PI*f)),-76-48*4*f*(1-f),s*4*Math.PI*f,s<0);
  }
  if(key==='eggHeal'||key==='eggRevive')battleSprites.paint(c,'heal',(t-.25)/.75,0,0,110,false);
 }else if(key==='birdRock'&&t<.84){
  const f=Math.min(1,Math.max(0,(t-.44)/.40)),lift=Math.min(1,t/.31);
  duoRock(c,8+f*(targetX-8),-17-94*lift+f*(targetY+111)-51*4*f*(1-f),f,.7+.3*lift);
 }else if(key==='birdPlumes')duoFeathers(c,t);
 else if(key==='birdCharge'||key==='birdGuard')battleSprites.paint(c,'charge',t,0,-42,120,false);
 else if(breath){
  const elapsed=age-active.impact;
  if(elapsed<0&&frame>=10)breathWindup(c,key,frame,elapsed);
  if(preview&&elapsed>=0){
   drawBreathStream(c,key,elapsed,{x:32,y:-39,scale:1},a=>({
    x:180*Math.cos(a),y:-36+98*Math.sin(a),scale:1
   }));
  }
 }
}
