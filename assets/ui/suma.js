const sumaArt=new Image();
sumaArt.src='assets/images/sprites/suma.png';
const sumMoves={
 tremor:['直震',4,'触れた部位を振動させ防御無視'],
 windCut:['震空波',1,'風の刃を飛ばす'],
 resonanceTouch:['共不震',9,'暴走70％以上。防御無視・攻撃力＋9'],
 quakeField:['爆震地',9,'暴走70％以上で敵が複数なら優先。攻撃力＋9。自身を含む味方へのダメージはさらに半減する。'],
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
    const targets=kind==='quakeField'?units.filter(v=>v.hp>0&&v!==u).concat(u):[t];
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
 6:[[39,-68]],7:[[34,-68],[43,-68]],9:[[-37,-52],[39,-55]],10:[[6,-5],[19,-5]]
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
  const x=a.x+12*dir*scale,y=a.y-6*scale;
  stamp(8,x+(b.x-x)*f,y-32*f*scale,(24+96*f)*scale,fade);
 }
}
function sumaFrame(pose,kind,t){
 const age=Math.max(0,t);
 if(pose==='walk')return F(age*8)%4;
 if(pose==='hit')return 11;
 if(pose==='down')return 12+Math.min(3,F(age*8));
 if(pose!=='attack')return 4;
 if(age<sumaRelease)return kind==='windCut'?8:5;
 return ({windCut:6,resonanceTouch:7,quakeField:9,erase:10})[kind]??6;
}
function drawSuma(c,i){
 const row=F(i/4),col=i%4,x=[0,314,627,930,1254],y=[8,314,627,941,1254];
 const w=x[col+1]-x[col],h=y[row+1]-y[row];
 c.drawImage(sumaArt,x[col],y[row],w,h,-[155,146,154,165,150,145,139,146,156,153,145,167,145,135,151,160][i]*.33,-[289,295,295,282][row]*.33,w*.33,h*.33);
}
