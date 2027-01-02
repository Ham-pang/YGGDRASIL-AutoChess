'use strict';

const sisterTemplate={
 name:'妹',type:'sister',category:'generic',normal:true,p:[2,1,8,2,16,10,8],
 atk:[4,0],power:[4,0],range:1,srange:1,skill:'none',rage:10,spec:4,accuracy:9
};
const sisterDiaryTemplate={
 ...sisterTemplate,name:'★妹の日記',type:'sisterDiary',category:'pc',normal:false,range:6,srange:6,rage:22
};
function isSister(u){return u.type==='sister'||u.type==='sisterDiary'}
function sisterLinkName(u){return u.type==='sisterDiary'?'生き別れた血の繋がっていない妹':'生き別れの妹'}
const sisterChecks={力技:2,威圧:1,観察眼:6,察知:7,知識:8,技術:9,隠密:13,俊敏:10,話術:12,読心:3,閃き:6,幸運:8};
const sisterAtlas=new Image();
sisterAtlas.src='assets/images/sprites/sister.webp?v=2';
const diaryAtlas=new Image();
diaryAtlas.src='assets/images/sprites/sister-diary.webp';
const diaryMeteorAtlas=new Image();
diaryMeteorAtlas.src='assets/images/sprites/sister-meteor.webp';

// Store only combat IDs. A fallen sister keeps her draw, but grants no tag or bonus.
function linkSisters(entrants=units){
 const sisters=entrants.filter(u=>isSister(u)&&u.hp>0&&u.brotherId==null);
 if(sisters.length&&owns('notBrother')){log('兄ではないなにか：【兄】の付与を無効化');return}
 if(!sisters.length)return;
 const pool=units.filter(u=>u.hp>0&&!categoryTags(u).has('妹'));
 for(const sister of sisters){
  const name=sisterLinkName(sister);
  if(!pool.length){log(team(sister)+' '+name+'：対象なし');continue}
  const brother=pick(pool);
  sister.brotherId=brother.id;
  (brother.sisterIds??=[]).push(sister.id);
  log(siblingName(sister)+' '+name+' → '+siblingName(brother)+'に【兄】を追加');
 }
}
function siblingName(u,lineup=units){
 const peers=lineup.filter(v=>v.side===u.side&&v.name===u.name);
 return team(u)+(peers.length>1?'（'+(peers.findIndex(v=>v.id===u.id)+1)+'）':'');
}
function activeSisters(u,lineup=units){
 if(!u.sisterIds)return [];
 return lineup.filter(v=>v.hp>0&&u.sisterIds.includes(v.id));
}
function brotherBonus(u,other){
 if(!u?.sisterIds||other?.id==null||u.id===other.id)return 0;
 const linked=activeSisters(u);
 return linked.length-Number(linked.some(s=>s.id===other.id));
}
function sisterDice(u,other){
 return Number(u?.brotherId!=null&&u.hp>0&&u.brotherId===other?.id);
}
function siblingDamage(u,other){
 return brotherBonus(u,other)+(sisterDice(u,other)?die():0);
}
function siblingInfo(u,el,lineup){
 if(u.brotherId!=null){
  const brother=lineup.find(v=>v.id===u.brotherId);
  if(brother)el.append(node('p',sisterLinkName(u)+'　兄は'+siblingName(brother,lineup)+(u.hp>0?'':'（戦闘不能中は無効）')));
 }else if(u.sisterIds){
  const sisters=activeSisters(u,lineup);
  if(sisters.length)el.append(node('p','お兄ちゃん？　'+sisters.map(v=>siblingName(v,lineup)).join('・')+' ／ 判定相手以外の妹1人につき＋1'));
 }
}
function sisterSheet(u,section,addAction){
 const diary=u.type==='sisterDiary';
 addAction('通常攻撃','包丁で切りつける。'+(diary?'PP不足時に使用。':''),{pp:0,range:1});
 if(diary){
  addAction('妹弾','妹を発射して攻撃する。着弾した妹はミンチになる。',{pp:1,range:6});
  addAction('妹メテオ','斜め上から降ってきた大量の妹が、顔から突っ込む範囲攻撃。扇内に敵が2体以上いるときに優先。着弾した妹はミンチになる。',{pp:4,range:6,shape:'扇状90°'});
 }
 section('パッシブ能力');
 if(diary)addAction('質量を持った妹','あなたには生き別れた血の繋がっていない妹がいた！　戦闘開始から1R（'+roundSeconds+'秒）ごとに★１ユニット【妹】を1体召喚。同時に2体まで。',{pp:4});
 addAction(sisterLinkName(u),'参戦時、敵味方を問わず【妹】以外から1体を抽選し、【兄】を付与。妹が戦闘不能の間は無効。復帰すると同じ相手に戻る。');
 addAction('お兄ちゃん？','兄がこの妹以外の相手に行う判定は＋1。妹が自分の兄に行う判定は＋1D6。ダメージ判定も含む。同じ兄に妹が複数いる場合は妹ごとに加算。');
 section('SPE／カルマ');
 if(diary){
  addAction('愛（妹）','自分と結ばれた味方の【兄】の戦闘不能をなかったことにし、HPを2D6の出目まで回復。戦闘中1回。'+(u.loveUsed?'（使用済み）':''));
  addAction('使役者','自身が召喚した妹のHP・PP・ダメージ・命中・回避・行動値＋5。');
 }else{addAction('SPE','なし');addAction('カルマ','なし')}
}
// Fainting keeps positive HP in u.faint. A fatal hit swaps directly to the mince.
function sisterFaintFrame(age){
 return Math.min(5,Math.floor(Math.max(0,age)/.1+1e-6));
}
function drawSister(c,u,pose,index,now){
 let frame=index;
 if(pose==='faint'||pose==='down'&&u.faint){
  frame=12+Math.min(5,index);
 }else if(pose==='down'){
  frame=11;
 }else if(pose==='hit')frame=10;
 else if(pose==='idle'&&(now+(u.id||0)*.37)%2.6<.14)frame=9;
 c.scale(-1,1);
 c.drawImage(sisterAtlas,frame%6*192,F(frame/6)*192,192,192,-48,-88.5,96,96);
}

// Only the diary that drew this particular ally can prevent the knockout.
// Run before any defeat, revival, order cancellation or kill rewards.
function saveDiaryBrother(brother){
 const diary=activeSisters(brother).find(v=>v.type==='sisterDiary'&&v.side===brother.side&&v.brotherId===brother.id&&!v.loveUsed);
 if(!diary)return false;
 diary.loveUsed=true;
 diary.readAt=time;
 brother.hp=Math.min(brother.s.hp,die()+die());
 diary.healed+=brother.hp;
 battleFlash(brother,'heal',112,.65);
 popup(brother,'愛（妹）','#ffbdde',125);
 log(team(diary)+' 愛（妹） → '+team(brother)+'の戦闘不能を無効化（HP'+brother.hp+'）');
 return true;
}

function summonDiarySister(u,dt){
 // Cross one round boundary. A missed round is not banked for later.
 if(F((time+1e-8)/roundSeconds)===F((time-dt+1e-8)/roundSeconds)||u.holdLink)return;
 const slots=units.filter(v=>v.diaryOwner===u.id);
 // Fainted sisters will get up again, so keep their slot until they do.
 const fallen=slots.find(v=>v.hp<=0&&!v.faint&&!v.venomPending);
 if((slots.length>=2&&!fallen)||!activationReady(u,4))return;
 spendPP(u,4);
 if(u.hp<=0)return;
 if(slots.length>=2){
  // Retire the replaced summon so a party-wide revival cannot produce a third one.
  units=units.filter(v=>v!==fallen);
  const brother=units.find(v=>v.id===fallen.brotherId);
  if(brother)brother.sisterIds=brother.sisterIds.filter(id=>id!==fallen.id);
  if(selected===fallen.id)selected=u.id;
 }
 const cfg=settings(),pos=openPosition(u.side,units.filter(v=>v.hp>0));
 const member=summonedUnit({...sisterTemplate,...pos,side:u.side,id:nextId++,diaryOwner:u.id},cfg,u);
 applyServantBonus(member,cfg);
 units.push(member);
 u.readAt=time;
 battleFlash(member,'mind',102,.56);
 popup(member,'質量を持った妹','#ffcada');
 log(team(u)+' 質量を持った妹：妹を召喚（PP4・使役者）');
 linkSisters([member]);
}

const diaryArc=Math.PI/2,diaryFlight=.65;
function diaryAction(u,t,enemies){
 const near=enemies.filter(v=>distance(u,v)<=u.srange);
 const fan=fanTargets(u,near,diaryArc);
 const meteor=fan.length>=2&&(u.pp>=4||creationAvailable(u,4));
 const cost=meteor?4:1;
 if(!ensurePP(u,cost)){
  if(distance(u,t)<=normalAttackRange(u)&&clearFooting(u,t)){attack(u,t,false,'normal');resonate(u,t)}
  burnAfterAction(u);return;
 }
 spendPP(u,cost);
 if(u.hp<=0)return;
 const aim=meteor?fanCenter(u,fan,t):Math.atan2(t.y-u.y,t.x-u.x);
 u.facing=Math.sign(Math.cos(aim))||u.facing;
 u.readAt=time;
 u.intent=meteor?'妹メテオ':'妹弾';
 log(team(u)+' '+u.intent+'（PP'+cost+'）');
 sound.play('mental');
 const from={x:u.x,y:u.y};
 u.diaryCast={diary:true,at:time,meteor,aim,from,targetId:t.ownerId??t.id,
  to:meteor?null:diaryShotPoint(u,from,t),places:meteor?diaryRain(u,aim,fan):null,ttl:diaryFxDuration};
 effects.push(u.diaryCast);
}
function diaryShotPoint(u,from,t){
 t=shotTarget(u,t,from);
 const wall=shotWall(u,t,from);
 if(!wall)return {x:t.x,y:t.y};
 return {x:wall.x,y:from.y+(t.y-from.y)*(wall.x-from.x)/(t.x-from.x)};
}

function advanceDiaryCast(u){
 const cast=u.diaryCast;
 const {from,aim,meteor,targetId}=cast;
 // Follow a moving target in flight, but leave the landing sprite where it hit.
 const target=!meteor&&units.find(v=>v.id===targetId&&v.hp>0&&v.side!==u.side&&!v.ambush);
 const victim=target&&decoyFor(target);
 if(victim)cast.to=diaryShotPoint(u,from,victim);
 if(time-cast.at+1e-8<diaryFlight)return;
 delete u.diaryCast;
 if(meteor){
  const enemies=units.filter(v=>v.hp>0&&v.side!==u.side&&!v.ambush).map(decoyFor);
  const inside=v=>distance(from,v)<=u.srange+1e-9&&Math.cos(Math.atan2(v.y-from.y,v.x-from.x)-aim)>=Math.cos(diaryArc/2)-1e-9;
  igniteDrums(from,inside,u);
  const targets=areaTargets(u,enemies.filter(inside),false,'sisterMeteor',0,[],from);
  const mods=Array(areaBoost(u,targets,'sisterMeteor',null,from)).fill('areaAim');
  const strike=prepareAreaAttack(u,false,'sisterMeteor',{mods,origin:from});
  sound.play('grenade');
  for(const v of targets){
   if(u.hp<=0||u.stun>0)break;
   if(v.hp>0||v.ownerId!=null)strike(v);
  }
  if(u.hp>0)resonate(u,targets[0]);
 }else if(victim){
  sound.play('hit');
  attack(u,victim,false,'sisterShot',0,false,[],null,new Set(),from);
  if(u.hp>0)resonate(u,victim);
 }
 if(u.hp>0)burnAfterAction(u);
}

// Frames 0–3 run, 4–7 idle/blink/hit/book, 8–11 knife, 12–15 read,
// 16–17 shot, 18–19 archived feet-first fall (assets/unused/sister-meteor-vertical.js.txt).
function diaryFrame(c,i,x=0,y=-88.5){
 c.drawImage(diaryAtlas,i%4*192,F(i/4)*192,192,192,x-48,y,96,96);
}
function diarySparkle(c,x,y,r){
 c.fillStyle='#ffed9b';c.fillRect(x-r,y-1,r*2,2);c.fillRect(x-1,y-r,2,r*2);
 c.fillStyle='#fff';c.fillRect(x-1,y-1,2,2);
}
function diaryLight(c,age){
 const p=Math.min(1,Math.max(0,(age-.05)/.20),Math.max(0,(.8-age)/.19));
 if(!p)return;
 c.save();c.translate(-12,age>.29?-44:-40);
 c.globalAlpha*=p;
 const g=c.createRadialGradient(0,0,0,0,0,23);
 g.addColorStop(0,'#fffce3');g.addColorStop(.30,'#ffdd7ca8');g.addColorStop(1,'#ff946500');
 c.fillStyle=g;c.fillRect(-23,-23,46,46);
 for(let i=0;i<5;i++){
  const t=(age*1.85+i*.37)%1;
  diarySparkle(c,-17+8*i,-3-21*t,1+3*Math.sin(Math.PI*t));
 }
 c.restore();
}
function drawDiary(c,u,pose,index,now,preview){
 const t=now+(!preview&&state==='done'?finishElapsed:0);
 if(pose==='down'||pose==='faint'){
  const faint=pose==='faint'||u.faint;
  const age=preview?u.previewPhase*.95:Math.max(0,t-(u.faint?.since??gridClips.get(u)?.start??t));
  c.save();c.translate(faint?-11:-6,0);
  drawSister(c,u,faint?'faint':'down',faint?sisterFaintFrame(age):11,t);
  c.restore();
  // Immediate swap to the generic sister's mince, then gravity and a short bounce.
  const drop=Math.min(1,age/.35),bounce=Math.max(0,1-Math.abs(age-.43)/.08);
  c.translate(8+(faint?30:17)*drop,-38+(faint?35:31)*drop*drop-5*bounce);
  c.rotate(1.15*(drop-1)+.16*bounce);c.scale(-1,1);
  diaryFrame(c,7,0,-48);
  return;
 }
 c.scale(-1,1);
 if(pose==='read'){
  const age=preview?u.previewPhase*.93:t-u.readAt;
  const frame=age<.09?12:age<.2?13:age<.32?14:age<.58?15:age<.7?14:age<.78?13:4;
  diaryFrame(c,frame);diaryLight(c,age);return;
 }
 if(pose==='attack'&&index>=4&&index<=7){diaryFrame(c,index+4);return}
 if(pose==='walk'&&index<4){diaryFrame(c,index);return}
 diaryFrame(c,pose==='hit'?6:(t+(u.id||0)*.37)%2.6<.14?5:4);
}

const diaryImpactDuration=.70,diaryMeteorStagger=.065;
// Keep the effect alive through the latest landing and its full fade.
const diaryFxDuration=diaryFlight+2*diaryMeteorStagger+diaryImpactDuration+.07;
function drawDiaryImpact(c,x,y,scale,age){
 if(age<0||age>=diaryImpactDuration)return;
 c.save();c.translate(x,y);c.scale(scale,scale);
 c.globalAlpha*=Math.min(1,(diaryImpactDuration-age)/.18);
 if(age<.16){
  for(let i=0;i<5;i++){
   const a=i*Math.PI*.25;
   diarySparkle(c,Math.cos(a)*(10+age*150),-Math.sin(a)*(10+age*150),3);
  }
 }
 drawSister(c,{},'down',11,0);
 c.restore();
}
function drawFlyingSister(c,x,y,scale,facing,frame,tilt){
 c.save();c.translate(x,y);c.rotate(tilt);c.scale(-facing*scale,scale);
 diaryFrame(c,frame,0,-48);c.restore();
}
function drawDiaryShot(c,a,b,age){
 const scale=.73*b.scale;
 if(age>=diaryFlight)return drawDiaryImpact(c,b.x,b.y,scale,age-diaryFlight);
 const f=(age-.24)/(diaryFlight-.24);
 if(f<0)return;
 const dir=Math.sign(b.x-a.x)||1;
 const x=a.x+dir*12*a.scale,y=a.y-39*a.scale;
 const end=b.y-16*b.scale;
 for(let i=1;i<=5;i++){
  const r=f-.04*i;
  if(r>=0)diarySparkle(c,x+(b.x-x)*r,y+(end-y)*r-130*r*(1-r)+Math.sin(30*r)*4,4-i*.5);
 }
 drawFlyingSister(c,x+(b.x-x)*f,y+(end-y)*f-130*f*(1-f),scale,dir,f<.45?17:16,dir*(f-.4)*.86);
}
// Anchor each drawing at the leading cheek. Left and right dives share the same contact point.
const diaryDiveFrames=[[52,124,.66],[49,141,.50],[49,149,.36],[46,165,.24]];
function drawDiaryMeteor(c,p,age,i,dir=1){
 const scale=p.scale*(.54+.035*(i%4)),land=diaryFlight+(i%5-2)*diaryMeteorStagger;
 if(age>=land)return drawDiaryImpact(c,p.x,p.y,scale,age-land);
 const f=1+(age-land)/.40;
 if(f<0||!diaryMeteorAtlas.naturalWidth)return;
 const frame=F(f*4),[cx,cy,tilt]=diaryDiveFrames[frame];
 const slope=.78+.08*(i%3),travel=330*(1-f)*(.98+.18*f);
 c.save();c.globalAlpha*=Math.min(1,f*6);
 c.translate(p.x,p.y);c.scale(-dir*scale,scale);
 c.fillStyle='#ffe6ac70';c.beginPath();c.ellipse(0,0,14,4,0,0,Math.PI*2);c.fill();
 c.translate(travel*slope,-travel-3);
 diarySparkle(c,67*slope,-67,3);
 c.rotate(-tilt);
 c.drawImage(diaryMeteorAtlas,frame%2*192,F(frame/2)*192,192,192,-cx/2,-cy/2,96,96);
 c.restore();
}
function drawDiaryEffect(c,e){
 const age=time-e.at+(state==='done'?finishElapsed:0);
 if(!e.meteor)return drawDiaryShot(c,project(e.from.x,e.from.y),project(e.to.x,e.to.y),age);
 const dir=Math.cos(e.aim)<0?-1:1;
 for(let i=0;i<e.places.length;i++){
  const v=e.places[i];
  drawDiaryMeteor(c,project(v.x,v.y),age,i,dir);
 }
}
// Fill the actual sector, seeding it with the targets first. No combat RNG for animation.
function diaryRain(u,angle,fan){
 const places=fan.map(v=>({x:v.x,y:v.y}));
 for(let row=1;row<=4;row++){
  const count=row+2;
  for(let col=0;col<count;col++){
   const a=angle+((col+.5)/count-.5)*diaryArc,r=(row-.2)*u.srange/4;
   const point={x:u.x+r*Math.cos(a),y:u.y+r*Math.sin(a)};
   if(!inField(point,activeFloor()?.02:.15)||places.some(v=>distance(v,point)<.62))continue;
   places.push(point);
  }
 }
 return places.sort((a,b)=>a.y-b.y);
}
function drawDiaryPreview(c,unit,variant,local){
 const age=local*.85;
 c.save();c.translate(94,293);c.scale(2.25,2.25);
 drawMohawk(c,unit,'read',local,gridIdle);c.restore();
 if(variant==='sisterShot')drawDiaryShot(c,{x:94,y:293,scale:2},{x:349,y:286,scale:1.7},age);
 else if(variant==='sisterMeteor'){
  for(let i=0;i<10;i++)drawDiaryMeteor(c,{x:199+i%4*53+(i%3)*10,y:152+F(i/4)*72,scale:1.46},age,i);
 }else if(age>.29){
  c.save();c.translate(309,293);c.scale(2,2);
  c.globalAlpha=Math.min(1,(age-.29)*5);
  drawSister(c,{},'idle',8,age);diaryLight(c,age-.24);c.restore();
 }
}
