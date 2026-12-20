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
   battleFlash(t,key==='eggFire'?'fire':'ice',115,.5,0,flip,.04);break;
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
function drawDuoFan(c,e){
 const t=1-e.ttl/.54,fire=e.duoFan==='eggFire',flurry=e.duoFan==='birdFlurry';
 const p=project(e.x,e.y);
 // A 60 degree sector in board space, then projected with the same perspective as the units.
 c.save();
 for(let j=-2;j<=2;j++){
  const a=e.angle+j*Math.PI/12;
  for(let i=0;i<3;i++){
   const phase=(t-i*.11-Math.abs(j)*.025)*1.5;
   if(phase<0||phase>=1)continue;
   const d=.55+phase*2.45,q=project(e.x+d*Math.cos(a),e.y+d*Math.sin(a));
   const y=q.y-q.scale*(flurry?37:55*(1-phase)+8);
   if(flurry){
    c.save();c.translate(q.x,y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
    c.globalAlpha=1-phase*.7;c.scale(q.scale,q.scale);
    c.fillStyle='#ffbc50';c.fillRect(-29,-2,25,4);
    c.fillStyle='#fff8cf';c.fillRect(-42,-1,37,2);c.restore();
    battleSprites.paint(c,'hit',phase,q.x,y,55*q.scale,false);
   }else{
    const direction=Math.atan2(q.y-p.y+50*phase*q.scale,q.x-p.x);
    battleSprites.paint(c,fire?'fire':'ice',.08+phase*.89,q.x,y,(58+38*phase)*q.scale,j<0,direction+Math.PI/2);
   }
  }
 }
 c.restore();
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
function drawDuo(c,u,pose,index,now,preview){
 const egg=u.type==='eggra',img=duoAtlases[u.type],size=egg?124:136;
 const cast=preview?null:u.duoCast,key=preview?u.weaponPose:cast?.key;
 const active=pose==='attack'&&duoMoves[key];
 const t=active?Math.min(1,Math.max(0,preview?u.previewPhase:(now-cast.at)/active.duration)):0;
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
 const cell=img.naturalWidth/4;
 c.save();c.imageSmoothingEnabled=false;
 if(!preview&&u.hitUntil>now&&pose!=='down')c.filter='brightness(1.48)';
 c.drawImage(img,frame%4*cell,Math.floor(frame/4)*cell,cell,cell,Math.round(dx-size/2),Math.round(dy-size*326/352),size,size);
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
 else if(key==='eggFire'||key==='eggIce'){
  for(let j=0;j<3;j++){
   const phase=(t-.44-j*.08)*2.6;
   battleSprites.paint(c,key==='eggFire'?'fire':'ice',phase,27+10*j+18*phase,-41+3*j,61+9*j,false,Math.PI*.526);
  }
 }
}
