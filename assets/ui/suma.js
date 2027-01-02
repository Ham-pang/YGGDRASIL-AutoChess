const sumaArt=new Image();
sumaArt.src='assets/images/sprites/suma.png?v=artisan9';
const sumMoves={
 tremor:['直震',4,'触れた部位を振動させ防御無視'],
 windCut:['震空波',1,'風の刃を飛ばす'],
 resonanceTouch:['共不震',9,'暴走70％以上。防御無視・攻撃力＋9'],
 quakeField:['爆震地',9,'暴走70％以上で敵が複数なら優先。攻撃力＋9。自身は対象外。味方へのダメージはさらに半減する。'],
 foreshock:['予震',2,'開戦時に設置。近づいた敵に一度だけ手番外で能力攻撃']
};
function sumaSheet(u,section,add,live){
 for(const [key,[name,pp,text]] of Object.entries(sumMoves)){
  if(key==='foreshock')section('パッシブ能力');
  add(name,text,{pp:pp,range:key==='quakeField'?'全域':key==='windCut'?3:1});
 }
 add('行震','俊敏＋3＋1D6',{pp:3,range:'探索'});
 add('オーバーキルは基本','気絶・撃破した敵に優先して近づき消滅させる。戦闘終了時、消滅させた敵の★合計×2％分の暴走率を回復');
 add('生への執着','復活B後、戦闘終了まで暴走率90％固定・命中＋1D6・攻撃力＋2D6');
 add('極度の疑心暗鬼','状態異常無効 ／ 残り'+(live?u.guards:2)+'回');
 section('SPE／カルマ');
 add('防衛本能','気絶無効。70％暴走ロールの発症を自制にする');
 add('少心翼翼','暴走・臨界ロールで自制以外を自制にする ／ 残り'+(live?u.caution:2)+'回');
 section('汎用AE');
 add('回避コンセLv3','回避＋3',{pp:3});
}
function setForeshock(u){
 if(psychicJammed(u)||!activationReady(u,2))return;
 spendPP(u,2);u.foreshock=true;log(team(u)+' 予震設置');
}
// 初期配置の須磨が途中で退場しても、この戦闘の乱入は解禁しない。
let sumaHomePending=false;
function prepareSumaHome(){
 sumaEntrance=null;
 sumaHomePending=currentTerrain()==='sumaHome'&&!units.some(u=>u.type==='suma');
}
function trySumaArrival(){
 if(!sumaHomePending)return;
 if(units.some(u=>u.type==='suma')){
  sumaHomePending=false;
  return;
 }
 // 飛び道具の処理待ちだけで決着が延びている場合は抽選しない。
 if(![0,1].every(side=>units.some(u=>(u.originalSide??u.side)===side&&u.hp>0))||rng()>=.15)return;
 sumaHomePending=false;
 const door={x:5.5,y:0};
 const spot=[door,{x:4.5,y:0},{x:6.5,y:0},{x:5.5,y:1}].find(p=>
  !units.some(v=>v.hp>0&&distance(v,p)<.65)&&!iceWalls.some(w=>Math.abs(p.x-w.x)<.25&&p.y>=w.lo&&p.y<=w.hi))??door;
 const u=battleUnit({...templates[byKey.suma],...spot,id:nextId++,side:2,homeSuma:true,facing:1},settings());
 // 乱入者は独立した士気を持ち、青・赤の撃破時の士気計算には加えない。
 battleMorale[u.side]={...startingMorale(u.side,[u]),costs:new Map(),totalCost:0};
 units.push(u);
 if(mode==='rogue')discover('units',unitKey(u));
 log(team(u)+' が乱入！ 士気100％固定・青赤両陣営と敵対');
 sumaEntrance={unit:u,age:0};
 setForeshock(u);
}
// 玄関から路地まで。戦闘の進行とは別に、実時間でコマを送る。
let sumaEntrance=null;
const sumaEntranceDuration=1.35;
function advanceSumaEntrance(dt){
 const scene=sumaEntrance;
 scene.age+=dt;
 if(scene.age>=sumaEntranceDuration){
  popup(scene.unit,'須磨 乱入！','#ffdb79',151);
  sumaEntrance=null;
 }
}
// 1440×720の背景にある扉の内側だけを使い、左の蝶番を軸に奥へ開く。
const sumaDoorWidths=[52,48,39,27,14,4];
function drawSumaDoor(c,art,step){
 if(!step||!art.naturalWidth)return;
 const width=sumaDoorWidths[step],inset=[0,3,6,8,9,10][step];
 c.save();
 c.translate(695,217);
 c.fillStyle='#130f1b';c.fillRect(0,0,52,115);
 c.fillStyle='#462b25';c.fillRect(6,8,42,94);
 c.fillStyle='#281b21';c.fillRect(9,12,28,90);
 c.fillStyle='#774330';c.fillRect(38,12,7,90);
 c.fillStyle='#de8944';c.fillRect(45,9,2,95);
 c.fillStyle='#a15c2f';c.fillRect(4,104,45,8);
 c.fillStyle='#f6b757';c.fillRect(1,112,50,3);
 // 玄関灯が開口部から石段にこぼれる。
 c.save();
 c.globalAlpha=step*.062;
 c.fillStyle='#ffb349';c.beginPath();
 c.moveTo(width,115);c.lineTo(52,115);c.lineTo(76,169);c.lineTo(width-18,169);c.fill();
 c.restore();
 for(let x=0;x<width;x++){
  const trim=Math.round(inset*(x+1)/width);
  c.drawImage(art,695+Math.floor(x*52/width),217,1,115,x,trim,1,115-2*trim);
 }
 c.fillStyle='#110f1a';c.fillRect(width-1,inset,3,115-2*inset);
 c.fillStyle='#be7332';c.fillRect(width+1,inset,1,115-2*inset);
 c.restore();
}
function drawSumaEntrance(c,{unit,age},art){
 const frame=Math.min(15,Math.floor(age*12));
 const door=[0,1,2,3,4,5,5,5,5,5,5,5,4,3,2,1][frame];
 c.save();
 const shade=c.createRadialGradient(600,252,60,600,252,330);
 shade.addColorStop(0,'#06071800');shade.addColorStop(1,'#06071870');
 c.globalAlpha=Math.min(1,age*5,(sumaEntranceDuration-age)*5);
 c.fillStyle=shade;c.fillRect(0,0,1200,600);
 c.globalAlpha=1;c.imageSmoothingEnabled=false;
 const end=project(unit.x,unit.y);
 // 足元を敷居、上段、下段、歩道、戦闘開始位置に順に合わせる。
 const steps=[0,0,0,0,0,0,0,.20,.22,.43,.46,.72,.76,.98,1,1];
 // 正面専用の歩行コマ。片脚を上げてから段に着地させ、左右を交互にする。
 const k=steps[frame],pose=[4,4,4,4,4,4,6,7,5,6,7,5,6,7,5,4][frame];
 function resident(){
  const facing=frame>=9&&frame<=11?-1:1;
  const x=Math.round(601+(end.x-601)*k),y=Math.round(277+(end.y-277)*k);
  c.save();
  if(frame<7){
   const edge=Math.ceil((697+sumaDoorWidths[door])*5/6);
   c.beginPath();c.rect(edge,181,622-edge,97);c.clip();
  }
  c.translate(x,y);
  const scale=.86+(end.scale-.86)*k;
  c.scale(facing*scale,scale);
  c.fillStyle='#0c091a88';c.beginPath();c.ellipse(0,1,23,5,0,0,Math.PI*2);c.fill();
  c.globalAlpha=frame<7 ? .3+(frame-2)*.15 : 1;
  drawSuma(c,pose);
  c.restore();
 }
 c.save();c.scale(5/6,5/6);drawSumaDoor(c,art,door);c.restore();
 if(frame>=2&&sumaArt.naturalWidth)resident();
 c.restore();
}
function sumaCast(u,t,kind){
 u.weaponPose=kind;u.sumaAt=time;u.swingUntil=time+.48;
 u.facing=Math.sign(t.x-u.x)||u.facing||1;
 effects.push({vibration:kind,caster:u,at:time,facing:u.facing,to:{x:t.x,y:t.y},ttl:.72});
}
function sumaApproach(u,dt){
 if(psychicJammed(u)||u.controlled)return false;
 const near=u.foreshock&&nearest(u,attackCandidates(u).filter(t=>distance(u,t)<=attackRange(u,1)&&clearFooting(u,t)&&!attackWall(u,t)));
 if(near){
  u.foreshock=false;
  sumaCast(u,near,'foreshock');
  attack(u,near,true,'foreshock');
  return true;
 }
 const victim=nearest(u,units.filter(t=>t.side!==u.side&&t.hp<=0&&!t.eruptionFlight&&!t.leftBattle&&!t.venomPending&&!t.ambush));
 if(!victim)return false;
 if(distance(u,victim)>1||!clearFooting(u,victim)){
  steer(u,victim,1,attackCandidates(u),dt);
  u.intent='オーバーキルは基本';return true;
 }
 if(!actionReady(u))return true;
 beginAction(u);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  sumaCast(u,victim,'erase');
  victim.leftBattle=true;
  releaseSummons(victim);
  delete victim.faint;delete victim.reviveAt;
  u.erasedStars=(u.erasedStars||0)+unitStars(victim);
  log(team(u)+' オーバーキルは基本：'+victim.name+'が消滅');
 }
 burnAfterAction(u);return true;
}
function sumaTurn(u,t,enemies,dt,replyTo){
 const close=enemies.filter(v=>distance(u,v)<=attackRange(u,1)&&clearFooting(u,v)&&!attackWall(u,v));
 if(!replyTo&&close.length)t=nearest(u,close);
 const area=()=>u.rageNow>=70&&enemies.length>=2&&u.pp>=9;
 if(!actionReady(u)||(!area()&&distance(u,t)>u.range)){
  steer(u,t,u.range,enemies,dt);return;
 }
 const chain=beginAction(u,replyTo);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  const kind=area()?'quakeField':close.includes(t)?(u.rageNow>=70&&u.pp>=9?'resonanceTouch':'tremor'):'windCut';
  const cost=sumMoves[kind][1];
  if(activationReady(u,cost)){
   spendPP(u,cost);
   if(u.hp>0){
    sumaCast(u,t,kind);
    const targets=kind==='quakeField'?units.filter(v=>v.hp>0&&v!==u):[t];
    const strike=kind==='quakeField'?prepareAreaAttack(u,true,kind,{counters:chain}):v=>attack(u,v,true,kind,0,false,[],null,chain);
    for(const v of targets)if(v.hp>0)strike(v);
   }
  }
 }
 burnAfterAction(u);
}
const sumaFx=new Image();
sumaFx.src='assets/images/sprites/sumaEffects.png';
const sumaRelease=.13;
const sumaHands={
 10:[[46,-65]],12:[[39,-68]],13:[[26,-66],[40,-66]],14:[[-39,-61],[40,-61]],15:[[35,-4]]
};
function drawVibration(c,kind,a,b,age,dir=1){
 if(!sumaFx.naturalWidth||age<sumaRelease||age>=.68)return;
 const f=(age-sumaRelease)/.55,scale=a.scale??1;
 const tips=sumaHands[sumaFrame('attack',kind,age)];
 function stamp(i,x,y,size,opacity=1,angle=0,squash=1,center=.5){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(1,squash);
  c.globalAlpha*=Math.max(0,Math.min(1,opacity));
  const w=sumaFx.naturalWidth/3,h=sumaFx.naturalHeight/3;
  c.drawImage(sumaFx,i%3*w,F(i/3)*h,w,h,-size*center,-size/2,size,size);
  c.restore();
 }
 const fade=Math.min(1,(1-f)*4);
 for(const [dx,dy] of tips){
  const x=a.x+dx*dir*scale,y=a.y+dy*scale;
  if(f<.45)stamp(0,x,y,(18+68*f)*scale,1-f/.45);
  if(kind==='quakeField'){
   stamp(6,x,y,(20+120*f)*scale,fade*(1-f),0,.65);
   stamp(7,x,y,30*scale+f*f*1850,.45*(1-f),0,.48);
  }else if(kind==='windCut'){
   const vx=b.x-x,vy=b.y-45*(b.scale??1)-y;
   const p=Math.min(1,f*1.24);
   stamp(3+Math.min(2,F(f*3)),x+vx*p,y+vy*p,(30+48*Math.min(1,f*4))*scale,fade,Math.atan2(vy,vx),1,.81);
  }else if(kind==='erase'){
   stamp(6,x,y,(15+60*f)*scale,fade,0,.42);
  }else{
   const strong=kind==='resonanceTouch';
   stamp(strong?2:1,x,y,(16+(strong?72:60)*Math.sqrt(f))*scale,(strong ? .56 : 1)*fade);
  }
 }
 if(kind==='erase'){
  const x=a.x+tips[0][0]*dir*scale,y=a.y+tips[0][1]*scale;
  stamp(8,x+(b.x-x)*f,y-32*f*scale,(24+96*f)*scale,fade);
 }
}
function sumaFrame(pose,kind,t){
 const age=Math.max(0,t);
 if(pose==='walk')return F(age*8)%4;
 if(pose==='hit')return 11;
 if(pose==='down')return 16+Math.min(3,F(age*8));
 // 待機に入って0.8秒後から、約3秒おきに一瞬まばたきする。
 if(pose==='idle'&&age>=.8&&(age-.8)%3<.11)return 20;
 if(pose!=='attack')return 8;
 if(age<sumaRelease)return 9;
 return ({windCut:12,resonanceTouch:13,quakeField:14,erase:15})[kind]??10;
}
// 各コマの左上・右下と接地軸（元画像のpx）。立ち姿と正面歩行は同じ縮尺。
const sumaCells=[
 [65,6,225,278,140],[360,6,449,276,400],[599,6,761,277,679],[897,6,1000,277,945],
 [73,293,196,563,134],[340,293,467,563,403],[612,293,741,563,676],[886,293,1014,563,950],
 [75,573,182,838,129],[326,574,468,838,390],[552,577,795,839,646],[850,579,1041,838,955],
 [37,851,225,1108,107],[306,851,490,1108,370],[535,852,801,1108,668],[852,909,1047,1108,919],
 [47,1123,222,1383,116],[297,1150,453,1383,380],[523,1211,739,1383,624],[786,1297,1091,1382,939],
 [204,573,311,838,258] // 20：待機の閉眼差分（8と9の間）
];
function drawSuma(c,i){
 const [x,y,right,bottom,axis]=sumaCells[i];
 const scale=.38;
 const w=right-x,h=bottom-y;
 c.drawImage(sumaArt,x,y,w,h,(x-axis)*scale,(4-h)*scale,w*scale,h*scale);
}
