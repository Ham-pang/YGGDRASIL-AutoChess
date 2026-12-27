const meikaArt=new Image(),puddleArt=new Image();
const puddleRadius=1;
meikaArt.src='assets/images/sprites/meika.png';
puddleArt.src='assets/images/sprites/meikaPuddle.png';
function meikaSheet(u,section,addAction){
 addAction('炎劇上映','PP4 ／ 炎属性・中距離・貫通攻撃 4D6＋1');
 addAction('＋炎上包囲','PP3 ／ 炎劇上映の命中時に炎上。炎属性の3ダメージ×1D6回');
 addAction('炎泳','PP1 ／ 炎劇上映のPP不足時、炎属性・中距離攻撃 4D6＋1');
 section('パッシブ能力');
 addAction('炎幕','PP2 ／ 炎属性。開戦時に半径'+puddleRadius+'の水たまりを2か所設置。踏んだ敵にSS対抗で4D6＋1。以後1R、炎に入った敵味方に3ダメージ。');
 addAction('メイド奥義','激励を自身を含む味方全体に拡大');
 section('SPE／カルマ');
 addAction('激励','味方のHPかPPが半分以下なら、残り割合の低い項目を全員2D6回復。残り'+(u.cheers??3)+'回');
 addAction('演技派','自身を含む味方のHPかPPが半分以下なら全員のHP・PPを2D6回復。残り'+(u.actingUsed?0:1)+'回');
 section('汎用AE');
 for(const k of ['命中','回避'])addAction(k+'ブーストLv1・Lv2','PP3で＋1D6、PP6で＋2D6。各50％で独立に発動。同時発動でLv3。');
}
function meikaSupport(u){
 if(u.hp<=0)return;
 const acting=!u.actingUsed;
 if(!acting&&(u.type!=='meika'||!u.cheers))return;
 const allies=units.filter(v=>v.side===u.side&&v.hp>0);
 let low=.5,key;
 for(const v of allies)for(const k of ['hp','pp']){
  if(v[k]>=v.s[k])continue;
  const ratio=v[k]/v.s[k];
  if(ratio<=low){low=ratio;key=k}
 }
 if(!key)return;
 if(acting)u.actingUsed=true;else u.cheers--;
 const label=acting?'演技派':'メイド奥義・激励';
 const amount=die()+die();
 for(const v of allies){
  for(const k of acting?['hp','pp']:[key]){
   // PPが無限のボスも満タン扱いにし、Infinity同士の減算を避ける。
   if(v[k]>=v.s[k])continue;
   const gain=Math.min(amount,v.s[k]-v[k]);
   v[k]+=gain;
   if(k==='hp')u.healed+=gain;
  }
  battleFlash(v,acting||key==='hp'?'heal':'charge',91,.61);
 }
 popup(u,label,'#a8efac');log(team(u)+' '+label+' 味方全員 '+(acting?'HP・PP':key.toUpperCase())+'＋'+amount);
}
function placePuddles(owner){
 if(owner.hp<=0||!activationReady(owner,2))return;
 spendPP(owner,2);
 for(const y of [1,4]){
  const trap={owner,kind:'puddle',x:4.5+2*rng(),y};
  clampPosition(trap);bombTraps.push(trap);
 }
 log(team(owner)+' 炎幕：水たまりを2か所に設置');
}
function tickPuddle(trap){
 if(time>=trap.until){trap.used=true;return}
 const inside=units.filter(v=>v.hp>0&&!v.ambush&&distance(v,trap)<=puddleRadius&&clearFooting(v,trap));
 if(!trap.inside){
  const target=inside.find(v=>v.side!==trap.owner.side);
  if(!target)return;
  trap.until=time+roundSeconds;
  attack(trap.owner,target,true,'puddle',0,false,[],null,new Set(),trap);
 }else for(const v of inside){
  if(trap.inside.has(v.id))continue;
  const amount=resolveFireDamage(v,3);
  if(amount!==null)hurt(v,amount,{source:trap.owner,selfDamage:v===trap.owner});
 }
 trap.inside=new Set(inside.map(v=>v.id));
}
function meikaTurn(u,t,enemies,dt){
 if(!actionReady(u)||distance(u,t)>3){steer(u,t,3,enemies,dt);return}
 beginAction(u);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  if(!activationReady(u,1))passForPP(u);
  else{
   const cost=u.pp>=7?7:u.pp>=4?4:1;
   spendPP(u,cost);
   const kind=cost===1?'fireSwim':'fireShow';
   beginAttackPose(u,t,kind);
   effects.push({waterJet:true,from:{x:u.x,y:u.y},to:attackWall(u,t)||t,ttl:.65});
   attack(u,t,true,kind,0,false,cost===7?['fireRing']:[]);
  }
 }
 burnAfterAction(u);
}
function drawPuddle(c,trap,p){
 const rx=Math.abs(project(trap.x+puddleRadius,trap.y).x-p.x)/p.scale;
 const ry=Math.abs(project(trap.x,trap.y+puddleRadius).y-p.y)/p.scale;
 if(!trap.inside){
  c.globalAlpha*=.58;
  if(puddleArt.naturalWidth)c.drawImage(puddleArt,-rx,-ry*1.72,rx*2,ry*3.44);
  return;
 }
 const age=roundSeconds-(trap.until-time);
 c.globalAlpha*=Math.min(1,(trap.until-time)*4);
 c.save();c.scale(rx,ry);
 const glow=c.createRadialGradient(0,0,0,0,0,1);
 glow.addColorStop(0,'#ffe96599');glow.addColorStop(.78,'#ff6419c0');glow.addColorStop(1,'#ff360050');
 c.fillStyle=glow;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();
 c.restore();
 // Stagger the flame frames without consuming combat RNG.
 for(const [count,radius] of [[18,.82],[9,.44],[1,0]]){
  for(let i=0;i<count;i++){
   const angle=i*2*Math.PI/count;
   const phase=(age*1.65+i*.382+radius)%1;
   const size=rx*(.82-radius*.38+.12*Math.sin(age*9+i*4));
   battleSprites.paint(c,'fire',.18+.58*phase,rx*radius*Math.cos(angle),ry*radius*Math.sin(angle),size,i%2===0);
  }
 }
}
function drawWaterJet(c,a,b,age){
 if(age<.1||age>.65)return;
 const x=a.x+Math.sign(b.x-a.x)*39*a.scale,y=a.y-67*a.scale;
 const dx=b.x-x,dy=b.y-36*b.scale-y;
 c.save();
 if(age<.34){
  for(const width of [6,2]){
   c.strokeStyle=width===6?'#199fee':'#dbffff';c.lineWidth=width;c.beginPath();
   for(let j=0;j<=12;j++){
    const f=Math.min(1,Math.max(0,(age-.1)*7-j/14));
    c.lineTo(x+dx*f,y+dy*f-34*f*(1-f));
   }
   c.stroke();
  }
 }
 if(age>.24)battleSprites.paint(c,'fire',(age-.24)/.41,b.x,b.y,80*b.scale,false);
 c.restore();
}
function drawMeika(c,i){
 if(!meikaArt.naturalWidth)return;
 const row=F(i/4),col=i%4;
 const edges=[[0,350,710,1070,1448],[0,350,694,1070,1448],[0,330,685,1010,1448]][row];
 const left=edges[col],top=[0,356,720][row],bottom=[356,720,1086][row];
 const center=[180,535,896,1262,178,520,876,1234,179,504,857,1254][i];
 const scale=.26;
 c.drawImage(meikaArt,left,top,edges[col+1]-left,bottom-top,(left-center)*scale,(top-[346,712,1068][row])*scale,(edges[col+1]-left)*scale,(bottom-top)*scale);
}
