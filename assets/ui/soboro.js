const soboroSlash='掠奪の一閃',soboroShare='寄生上等',soboroSneak='スニーク・アタック';
const stolenNames=['ヤリ','剣','手裏剣'];
const soboroArt=new Image(),soboroThrow=new Image(),soboroFleeArt=new Image(),stolenArt=new Image();
soboroArt.src='assets/images/sprites/soboro.png';
soboroThrow.src='assets/images/sprites/soboroThrow.png';
soboroFleeArt.src='assets/images/sprites/soboroFlee.webp';
stolenArt.src='assets/images/sprites/soboroItems.png';

function shareMagtough(owner,key){
 if(!['hp','pp','rage','revive'].includes(key))return;
 for(const u of units){
  if(u.type!=='soboro'||u===owner||u.side!==owner.side)continue;
  if(key==='revive'){
   const amount=magtoughBlackHP(u);
   if(u.hp>0)u.hp=Math.min(u.s.hp,u.hp+amount);
   else if(!u.venomPending)recoverFallen(u,amount);
  }else if(u.hp<=0)continue;
  else if(key==='rage'){
   u.rageNow=Math.min(70,u.rageNow);
   u.symptoms=u.symptoms.filter(n=>u.rageNow>=(u.symptomLevels?.[n]||90));
  }else u[key]=u.s[key];
  log(team(u)+' '+soboroShare+'：'+relicBook[key][0]);popup(u,soboroShare,'#ffe299');
 }
}

// 仲間の有無は陣営で判定する。潜行中の味方や召喚体も生存していれば数える。
function hasTonzuraAlly(u){
 return units.some(v=>v!==u&&v.side===u.side&&v.hp>0&&!v.faint&&!v.venomPending);
}
function soboroFleeing(u){
 return u.type==='soboro'&&u.hp>0&&hasRoundBuff(u,'tonzura')&&hasTonzuraAlly(u);
}
function triggerTonzura(u){
 spendPP(u,6);
 const flee=u.hp>0&&hasTonzuraAlly(u);
 if(flee){
  if(!hasRoundBuff(u,'tonzura')){
   u.escapePoint=null;u.escapeDirX=u.escapeDirY=0;
   popup(u,'とんずら','#9de6ff',120);
  }
  refreshRoundBuff(u,'tonzura');
 }
 log(team(u)+' とんずら：回避＋1D6、防御＋4'+(flee?' ／ 1R撤退':''));
}
function endTonzura(u){
 delete u.roundBuffs.tonzura;
 u.escapePoint=null;u.escapeDirX=u.escapeDirY=0;u.retreat=false;
 if(u.intent==='撤退'){u.walkUntil=time;u.intent='待機'}
}

function soboroTurn(u,t,enemies,dt){
 const d=distance(u,t),blade=d<=normalAttackRange(u)&&clearFooting(u,t)&&!attackWall(u,t);
 const grenade=d<=u.srange&&yagiGrenadeReady(u,t);
 const stock=u.stolenUsed||0;
 const reach=stock<3?u.range:normalAttackRange(u);
 if(!actionReady(u)||(!grenade&&!blade&&(stock>=3||d>u.range))){
  steer(u,t,reach,enemies,dt);return;
 }
 beginAction(u);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  if(grenade)throwGrenade(u,t);
  else if(blade)attack(u,t,false,'normal');
  else{
   u.stolenUsed=stock+1;
   u.facing=Math.sign(t.x-u.x)||u.facing;
   u.soboroThrowAt=time;u.throwUntil=time+.52;
   const from={x:u.x,y:u.y};
   u.stolenShot={target:t,from,at:time+.49};
   effects.push({stolen:stock,at:time,from,to:shotWall(u,t)||t,ttl:.65});
   log(team(u)+' '+stolenNames[stock]+'を投げる → '+t.name);
  }
 }
 burnAfterAction(u);
}
function advanceStolen(u){
 const {target,from,at}=u.stolenShot;
 if(time<at)return;
 delete u.stolenShot;
 if(u.hp>0&&onBattlefield(target))attack(u,target,false,'stolen',0,false,[],null,new Set(),from);
}
function soboroFrame(pose,t){
 if(pose==='tonzura')return F(Math.max(0,t)/.075)%8;
 if(pose==='walk')return F(t*9)%4;
 if(pose==='attack')return 4+Math.min(3,F(t*11));
 if(pose==='throw')return Math.min(3,F(Math.max(0,t)*10+1e-8));
 if(pose==='hit')return 9;
 if(pose==='down')return t<.23?10:11;
 return 8;
}
// 投擲は1コマ627px。初動の笠から靴底までの475pxを、静止時の身長に合わせる。
const soboroThrowPixel=93.4/475;
const soboroThrowFeet=[558,555,547,550];
function soboroThrowHand(a,dir,age=.2){
 // 各コマの手の位置。横はコマ中央から、縦は上端からの距離。3コマ目で手を離す。
 const i=Math.min(2,soboroFrame('throw',age));
 const [x,y]=[[-114,139],[-86,179],[222,214]][i];
 const k=a.scale*soboroThrowPixel;
 return {x:a.x+dir*x*k,y:a.y+(y-soboroThrowFeet[i])*k};
}
function drawSoboro(c,pose,index){
 if(pose==='tonzura'){
  if(!soboroFleeArt.naturalWidth)return drawSoboro(c,'walk',index%4);
  // 4列×2段。踏み切りと空中のコマは接地コマと同じ基準線で描く。
  const w=soboroFleeArt.naturalWidth/4,h=soboroFleeArt.naturalHeight/2;
  const col=index%4,row=F(index/4);
  c.drawImage(soboroFleeArt,col*w,row*h,w,h,-50,row?-93:-94,100,100);
  return;
 }
 const throwing=pose==='throw',art=throwing?soboroThrow:soboroArt;
 const cols=throwing?2:4,w=art.naturalWidth/cols,h=art.naturalHeight/(throwing?2:3);
 if(!w||!h)return;
 if(throwing){
  const k=soboroThrowPixel;
  c.drawImage(art,index%2*w,F(index/2)*h,w,h,-w*k/2,-soboroThrowFeet[index]*k,w*k,h*k);
  return;
 }
 // Blade and tail share columns but occupy different heights.
 const edges=[[0,362,724,1086,1448],[0,362,694,1090,1448],[0,350,668,1006,1448]];
 const row=F(index/4),col=index%4,center=[183,543,905,1267,175,536,854,1226,168,499,850,1220][index];
 const scale=100/362;
 function strip(top,bottom,split=edges[row][3]){
  const x=col===3?split:edges[row][col],end=col===2?split:edges[row][col+1];
  c.drawImage(art,x,top,end-x,bottom-top,(x-center)*scale,-94+(top-row*362)*scale,(end-x)*scale,(bottom-top)*scale);
 }
 if(index===6||index===7){strip(362,530,1100);strip(530,724,1086)}
 else if(index===1)strip(0,350);
 else if(index===5)strip(350,724);
 else strip(row*362,(row+1)*362);
}
function drawStolen(c,item,age,a,b){
 if(age<0||age>.49)return;
 const f=Math.max(0,(age-.2)/.29),dir=Math.sign(b.x-a.x)||1;
 const {x:sx,y:sy}=soboroThrowHand(a,dir,age);
 const dx=b.x-sx,dy=b.y-32*b.scale-sy;
 c.save();c.translate(sx+dx*f,sy+dy*f-64*f*(1-f));
 const scale=item===3?1:a.scale;
 c.scale(dir*scale,scale);
 c.rotate(age<.2?-.9:Math.atan2(dy-64*(1-2*f),Math.abs(dx))+f*[0,6.283,15,8][item]);
 drawStolenItem(c,item,f);
 c.restore();
}
function drawStolenItem(c,item,f){
 if(item===3){
  drawGrenadeIcon(c);
 }else if(stolenArt.naturalWidth){
  const w=stolenArt.naturalWidth/3,size=[64,46,28][item];
  // 握っている間は柄を手に合わせ、飛行中は中心を軸に回す。
  const grip=(item===1?14.5:item===0?5:0)*(1-f);
  c.drawImage(stolenArt,item*w,0,w,stolenArt.naturalHeight,grip-size/2,-size/2,size,size);
 }
}
