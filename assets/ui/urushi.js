const urushiArt=new Image();
urushiArt.src='assets/images/sprites/urushi.png';
const urushiStride=new Image(),urushiDrop=new Image();
urushiStride.src='assets/images/sprites/urushi-stride.png?v=3';
urushiDrop.src='assets/images/sprites/urushi-drop.png';
const urushiWalk=[0,1,'stride',3];
const urushiKickAt=.34;
const urushiPaper=new Image();
urushiPaper.src='assets/images/sprites/urushi-paper.png';
function drawUrushiPaper(c,width=70){
 if(urushiPaper.naturalWidth)c.drawImage(urushiPaper,-width/2,-width/4,width,width/2);
}
const urushiNames={urushiScratch:'ウルシスクラッチ',urushiClaw:'ウルシクロウ',urushiSpike:'ウルシスパイク'};
function urushiSheet(u,section,add,live){
 add('ウルシスクラッチ','PP5（熟練・ウルシイッチ込み）／ 遠距離単体。折り紙の手毬を蹴り、精神攻撃。ブレイクで実HPダメージの1/3分のPPを削り、PP不足でも同量の暴走率を加算');
 add('ウルシクロウ','PP2（熟練・ウルシイッチ込み）／ PP不足時、紙飛行機で遠距離単体に精神攻撃');
 section('パッシブ能力');
 add('ウルシスパイク','PP6（熟練・ウルシイッチ込み）／ 開戦時に魔法陣付きの紙を地面に設置。精神攻撃4D6＋5と継続4ダメージを1D6回');
 add('ウルシイッチ','PP2（熟練で1）／ 各技に必ず併用。命中と回避で対抗し、精神抵抗で軽減');
 add('ライズ','回避＋5（泥酔で＋10）／ 残り'+(live?u.riseLeft??3:3)+'回');
 add('足鉤','行動値＋3（反映済み）');
 add('惑わしのタリスマン','自分を狙う攻撃の命中−2');
 section('SPE／カルマ');
 add('熟練','消費PPを1軽減');
 add('泥酔','ライズの効果を2倍にする。3回');
 section('汎用AE');
 add('防御コンセLv5','PP5（熟練で4）／ 貫通以外の物理被弾時、防御＋5');
}
// spendPP applies 熟練 to the main skill. Discount the mandatory switch separately.
function urushiCost(u,base){return base+ppCost(u,2)}
function startUrushi(u){
 u.riseLeft=3;
 const cost=urushiCost(u,6);
 const foe=nearest(u,units.filter(v=>v.side!==u.side&&!v.monument&&v.hp>0));
 if(!foe||!activationReady(u,cost))return;
 spendPP(u,cost);
 const trap={owner:u,kind:'urushiSpike',x:(foe.x+u.x)/2,y:(foe.y+u.y)/2};
 clampPosition(trap);
 bombTraps.push(trap);
 log(team(u)+' ウルシスパイク設置');
}
function triggerUrushi(trap,victim){
 effects.push({origami:trap.kind,from:trap,to:trap,dir:1,at:time,ttl:.65});
 attack(trap.owner,victim,true,trap.kind,0,false,[],null,new Set(),trap,trap);
}
function urushiTurn(u,t,enemies,dt,replyTo){
 if(!actionReady(u)||distance(u,t)>u.range){steer(u,t,u.range,enemies,dt);return}
 const chain=beginAction(u,replyTo);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  const kick=u.pp>=ppCost(u,urushiCost(u,5));
  const cost=urushiCost(u,kick?5:2);
  if(activationReady(u,cost)){
   spendPP(u,cost);
   if(u.hp>0)attack(u,t,true,kick?'urushiScratch':'urushiClaw',0,false,[],null,chain);
  }
 }
 burnAfterAction(u);
}
function urushiCast(u,t,kind){
 u.weaponPose=kind;
 u.urushiAt=time;
 u.swingUntil=time+.55;
 u.facing=Math.sign(t.x-u.x)||u.facing||1;
 effects.push({origami:kind,from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},dir:u.facing,at:time,ttl:.65});
}
function urushiHit(u,t,kind,damage){
 if(kind==='urushiScratch'&&damage>=3){
  const loss=F(damage/3);
  t.pp=Math.max(0,t.pp-loss);
  rage(t,loss,true);
  checkKuonPP(t);
  checkFavor(t);
  popup(t,'PP−'+loss,'#ff90d5');
  log(team(t)+' ブレイク：PP−'+loss+'、暴走率＋'+loss+'％');
 }
 if(kind==='urushiSpike'&&t.hp>0&&!guardStatus(t,'ウルシスパイク')){
  t.spikeTicks=die();t.spikeAt=time+dotInterval;t.spikeSource=u.id;
  log(team(t)+' ウルシスパイク：継続4ダメージ×'+t.spikeTicks+'回');
 }
}
function urushiFrame(pose,kind,age){
 if(pose==='walk')return urushiWalk[F(Math.max(0,age)*8)%urushiWalk.length];
 if(pose==='hit')return 9;
 if(pose==='down')return age<.12?9:age<.32?10:11;
 if(pose!=='attack'||age>.55)return 4;
 if(kind==='urushiScratch')return age<.19?'drop':age<urushiKickAt?5:6;
 if(kind==='urushiClaw')return age<.16?8:7;
 return 4;
}
function drawUrushi(c,i,w=100,h=w){
 if(!urushiArt.naturalWidth)return;
 if(i==='stride'){
  if(urushiStride.naturalWidth)return c.drawImage(urushiStride,-w*.48,-h*.94,w*.98,h*.98);
  i=4;
 }
 if(i==='drop'){
  if(urushiDrop.naturalWidth)return c.drawImage(urushiDrop,-w*.46,-h*.935,w*.96,h*.96);
  i=4;
 }
 const x=urushiArt.width/4,y=urushiArt.height/4,row=F(i/4);
 c.drawImage(urushiArt,Math.round(i%4*x),Math.round(row*y),F(x),F(y),-w/2,i>=12?-h/2:-h*(row===2?.94:.96),w,h);
}
function drawOrigami(c,kind,a,b,age,dir=1){
 if(age<0||age>.65)return;
 const trap=kind==='urushiSpike',kick=kind==='urushiScratch',s=a.scale||1;
 c.save();
 if(trap){
  c.translate(b.x,b.y);c.globalAlpha*=Math.min(1,(.65-age)*4);
  drawUrushiPaper(c);
 }else if(kick&&age<urushiKickAt){
  const fall=Math.max(0,(age-.07)/(urushiKickAt-.07));
  c.translate(a.x+dir*s*(30+15*fall),a.y-s*(82-21*fall*fall));
  drawUrushi(c,12,18*s);
 }else{
  const p=(age-(kick?urushiKickAt:.16))/(kick?.19:.3);
  if(p>=0&&p<1){
   const x=a.x+dir*(kick?45:44)*s,y=a.y-(kick?61:64)*s;
   c.translate(x+(b.x-x)*p,y+(b.y-40-y)*p);
   c.scale(dir*s,s);
   if(kick)c.rotate(p*9);
   drawUrushi(c,kick?12:13,kick?18:24);
  }
 }
 c.restore();
}
function drawUrushiGuide(c,pose,kind,progress,ms){
 const age=pose==='walk'?ms/1000:progress*.72;
 c.save();c.translate(166,304);c.scale(2.6,2.6);
 drawUrushi(c,urushiFrame(pose,kind,age));c.restore();
 if(pose!=='attack')return;
 if(kind==='urushiSpike'){
  c.save();c.translate(304,304);drawUrushiPaper(c,148);c.restore();
 }else drawOrigami(c,kind,{x:166,y:304,scale:2.6},{x:362,y:177},age);
}
