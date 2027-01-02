'use strict';

const jillTemplate={
 name:'ジル・カヴル',type:'jill',category:'pc',p:[9,2,14,2,10,2,8],
 atk:[3,2],power:[3,2],range:1,srange:6,skill:'none',rage:21,spec:0,accuracy:6
};
const jillChecks={力技:9,威圧:5,観察眼:10,察知:4,知識:14,技術:6,隠密:6,俊敏:2,話術:12,読心:4,閃き:7,幸運:8};
const frontMemberTemplate={
 name:'能力者解放戦線　党員',type:'frontMember',category:'generic',p:[9,2,2,2,8,8,2],
 atk:[3,1],power:[3,1],range:1,srange:1,skill:'none',rage:23,spec:0,accuracy:5
};
function isRevolutionary(u){return u.type==='jill'||u.type==='frontMember'}
function frontYellChance(u){return u.type==='jill'?.25:0}
const frontTag='能力者解放戦線';
const revolutionDescription='自身を除く生存中の味方【'+frontTag+'】1人につき、バトル中の各種判定＋1。';
const jillAtlas=new Image();
jillAtlas.src='assets/images/sprites/jill.webp';

function revolutionBonus(u,lineup=units){
 if(!isRevolutionary(u)||!isBattleLineup(lineup))return 0;
 return lineup.filter(v=>v!==u&&(u.id==null||v.id!==u.id)&&v.side===u.side&&(v.hp==null||v.hp>0)&&hasAffiliation(v,frontTag)).length;
}
function adaptationLevel(u,at=time){
 return u.type==='jill'?Math.min(3,Math.floor((at+1e-8)/roundSeconds)):0;
}
// 命中・行動値の加算分だけ、開戦時の回避補正を減らす。
function adaptationGain(u,at=time){return 3*adaptationLevel(u,at)}
function adaptationEvade(u,at=time){return u.type==='jill'?18-adaptationGain(u,at):0}
function adaptationStatus(u){
 const gain=adaptationGain(u);
 return 'Lv'+adaptationLevel(u)+'（回避＋'+adaptationEvade(u)+'、命中＋'+gain+'、行動値＋'+gain+'）';
}
function jillSheet(u,live,section,addAction){
 addAction('選択圧の支配者','鋭い爪で敵を引き裂く。命中時、50％で出血を付与（1D6回）。',{pp:4,range:1});
 addAction('弱肉淘汰','地中か天井裏に姿を消し、1秒後に敵の足元か頭上から奇襲。隠密で命中、察知で回避を判定する。姿を消している間は範囲攻撃も受けない。標的が倒れた場合はその地点に現れて攻撃を終了。',{pp:3,range:6});
 addAction('怒りの時代','次の回避判定に＋2D6。効果中は再使用しない。敵の射程内なら後方宙返りで3点離れ、射程外ならその場で一服する。'+(live&&u.smokeReady?'（発動中）':''),{pp:4,range:'自身'});
 section('パッシブ能力');
 addAction('適応の極限点','開戦時は回避判定＋18。1R（'+roundSeconds+'秒）ごとにLvが1上がり、回避補正が3減り、命中判定と行動値がそれぞれ3増える。最大Lv3。'+(live?'現在'+adaptationStatus(u)+'。':'開戦時の補正は回避の表示値に反映済み。'));
 addAction('状態異常／出血',dotInterval+'秒ごとに3ダメージ。');
 addAction('革命への狼煙',revolutionDescription);
 addAction('恐怖は新時代の鐘を鳴らす','威圧・隠密判定＋4。失敗時、各判定を1回まで振り直す。',{range:'探索'});
 addAction('我こそは新人類','察知・俊敏判定＋2＋1D6。',{pp:3,range:'探索'});
 section('SPE／カルマ');
 addAction('瞬動','攻撃終了時、50％で即時再行動。');
 addAction('越境者','戦闘中に1回、最初の臨界ロールを自動成功させ、超活性を発動。'+(u.crossedLimit?'（使用済み）':''));
}

// Ambush replaces the base stats, leaving the common hit/evasion modifiers intact.
function ambushStat(u,key){
 return u.s.exploration?.checks[key]??0;
}
function applyBleed(source,target){
 if(target.hp<=0||rng()>=.5||guardStatus(target,'出血'))return;
 const ticks=die();
 target.bleedSource=source.id;
 target.bleedAt??=time+dotInterval;
 target.bleedTurns=Math.max(target.bleedTurns||0,ticks);
 popup(target,'出血 '+target.bleedTurns+'回','#ff8185');
 log(team(source)+' 選択圧の支配者 → '+target.name+' 出血（残り'+target.bleedTurns+'回）');
}
function finishJillAttack(u,t){
 if(u.hp<=0)return;
 if(t){
  resonate(u,t);
  if(u.hp>0&&rng()<.5){
   u.extraActions=(u.extraActions||0)+1;
   log(team(u)+' 瞬動：再行動');
   popup(u,'瞬動','#8ff3cf');
  }
 }
 burnAfterAction(u);
}
function beginAmbush(u,t,chain){
 const overhead=rng()<.5;
 u.ambush={chain,id:t.id,x:t.x,y:t.y,from:{x:u.x,y:u.y},start:time,overhead};
 u.facing=Math.sign(t.x-u.x)||u.facing||1;
 u.walkUntil=time;u.kx=u.ky=0;u.intent=overhead?'天井裏':'潜行';
 sound.play('hit');
 log(team(u)+' 弱肉淘汰 → '+t.name+(overhead?'の頭上へ跳躍':'の足元へ潜行'));
}
// Remember the point of defeat even when the victim has an instant revival.
function cancelAmbushTarget(target){
 for(const v of units){
  const a=v.ambush;
  if(a&&a.id===target.id){a.id=null;a.x=target.x;a.y=target.y}
 }
}
// The falling sprite tracks the same landing point that the strike will use.
function ambushLanding(u){
 const a=u.ambush;
 const target=units.concat(corpses).find(v=>v.id===a.id&&v.hp>0&&!v.ambush);
 const {x,y}=target||a;
 if(target){
  // Leave room for the target on the same side of a wall.
  for(const dx of [-u.facing*.53,u.facing*.53]){
   const point={x:x+dx,y};
   clampPosition(point);
   if(distance(point,target)<.52||!clearFooting(point,target)||blockedWall(point,target))continue;
   return {...point,facing:-Math.sign(dx),target};
  }
 }
 return {x,y,facing:u.facing,target};
}
function emergeJill(u){
 const {x,y,facing,target:t}=ambushLanding(u),{from,chain}=u.ambush;
 u.weaponPose=u.ambush.overhead?'land':'emerge';
 delete u.ambush;
 u.x=x;u.y=y;u.facing=facing;
 u.kx=u.ky=0;u.repopAt=time;u.wallTarget=null;u.intent='';
 u.swingUntil=time+.38;
 if(t){
  log(team(u)+' 弱肉淘汰：隠密で奇襲 → '+t.name+'（察知で回避）');
  attack(u,t,true,'ambush',0,false,[],null,chain,u,from);
 }else log(team(u)+' 弱肉淘汰：標的を失い、地上に戻った');
 finishJillAttack(u,t);
}
function canAmbush(u){return u.pp>=3||creationAvailable(u,3)}
const jillSmokeDuration=1.65;
function threatensJill(enemy,u){
 if(enemy.side===u.side||enemy.hp<=0||enemy.faint||enemy.ambush)return false;
 const reach=attackReach(enemy,u);
 return distance(enemy,u)<=reach&&(!meleeReach(enemy,reach)||clearFooting(enemy,u)&&!attackWall(enemy,u));
}
function chooseJillAction(u,t,chain){
 const choices=[],gap=distance(u,t);
 if(u.pp>=4||creationAvailable(u,4)){
  if(!chain&&!u.smokeReady)choices.push('smoke');
  if(gap<=u.range&&clearFooting(u,t)&&!attackWall(u,t))choices.push('selection');
 }
 if(gap<=u.srange&&canAmbush(u))choices.push('ambush');
 return choices.length>1?pick(choices):choices[0]??'normal';
}
function jillAction(u,t,chain){
 const action=chooseJillAction(u,t,chain);
 const cost=action==='ambush'?3:4;
 if(action==='normal'||!ensurePP(u,cost)){
  attack(u,t,false,'normal',0,false,[],null,chain);
  finishJillAttack(u,t);
  return;
 }
 spendPP(u,cost);
 if(u.hp<=0)return;
 if(action==='smoke'){
  u.smokeReady=true;
  const threat=tacticOf(u)==='spacing'?(threatensJill(t,u)?t:null):nearest(u,units.filter(v=>threatensJill(v,u)));
  u.weaponPose='smoke';u.walkUntil=time;
  // Start at the ninth sprite when there is no need to retreat.
  u.swingUntil=time+jillSmokeDuration-(threat?0:smokeTimes[8]);
  u.facing=Math.sign((threat||t).x-u.x)||u.facing||1;
  popup(u,'怒りの時代','#c4e4ff',155);
  if(threat)retreatJill(u,threat);
  else delete u.flipFrom;
  log(team(u)+' 怒りの時代（PP4消費）：次の回避＋2D6');
  burnAfterAction(u);
  return;
 }
 if(action==='ambush'){beginAmbush(u,t,chain);return}
 attack(u,t,true,'selection',0,false,[],null,chain);
 finishJillAttack(u,t);
}

// Rows 6 and 7 share the same fade in battle and the unit guide.
function drawJillCell(c,index){
 const size=jillAtlas.naturalWidth/4;
 c.drawImage(jillAtlas,index%4*size,Math.floor(index/4)*size,size,size,-56,-108,112,112);
}
// Source rectangles and pivots for the 12 painted poses. Airborne frames
// pivot around the torso, grounded frames around the feet.
const jillSmokeAtlas=new Image();
jillSmokeAtlas.src='assets/images/sprites/jill-smoke.webp';
const smokeFrames=[
 [40,153,290,205,208,348],[397,8,271,342,534,181],
 [749,45,331,272,915,160],[1166,23,244,277,1270,162],
 [38,367,304,258,184,496],[392,367,275,317,525,525],
 [763,480,258,219,916,688],[1117,366,248,330,1264,686],
 [35,727,240,350,172,1068],[395,719,229,359,530,1069],
 [738,701,330,379,891,1070],[1087,697,352,383,1242,1070]
];
const smokeTimes=[0,.08,.18,.29,.40,.51,.62,.74,.88,1.03,1.18,1.39];
function flipProgress(age){return Math.max(0,Math.min(1,(age-.055)/.565))}
function flipHeight(age){
 const p=flipProgress(age);
 return 300*p*(1-p);
}
function drawJillSmoke(c,age){
 if(!jillSmokeAtlas.naturalWidth){drawJillCell(c,8);return}
 let frame=0;
 while(frame+1<smokeTimes.length&&age+1e-8>=smokeTimes[frame+1])frame++;
 const [x,y,w,h,px,py]=smokeFrames[frame];
 const air=frame>0&&frame<6;
 c.drawImage(jillSmokeAtlas,x,y,w,h,(x-px)*.26,(y-py)*.26-(air?43+flipHeight(age):0),w*.26,h*.26);
}
function jillSmokeAge(u){
 return time+(state==='done'?finishElapsed:0)-u.swingUntil+jillSmokeDuration;
}
function retreatJill(u,t){
 const d=distance(u,t);
 const dx=d?(u.x-t.x)/d:-u.facing,dy=d?(u.y-t.y)/d:0;
 const {left,right,back,front}=movementBounds;
 let step=Math.min(3,dx?(dx>0?right-u.x:left-u.x)/dx:Infinity,dy?(dy>0?front-u.y:back-u.y)/dy:Infinity);
 const wall=blockedWall(u,{x:u.x+dx*step,y:u.y+dy*step});
 if(wall)step=Math.max(0,(wall.x-u.x-.06*Math.sign(dx))/dx);
 u.flipFrom={x:u.x,y:u.y};
 groundStep(u,dx*step,dy*step);
 u.kx=u.ky=0;u.wallTarget=u.escapePoint=null;
}
function drawJillFlight(c,up,phase,height,travel){
 // Keep the tucked knees visible before the fade. On the dive, the scale
 // applied by the caller mirrors the approach towards the target.
 const frame=Math.min(3,Math.floor(phase*(up?5.5:3)+1e-6));
 const lift=up?Math.max(0,(phase*5.5-1)/4.5):1-phase*(.7+.3*phase);
 const fade=Math.max(0,(phase-.62)/.38);
 c.save();
 c.globalAlpha*=up?1-fade*fade*(3-2*fade):Math.min(1,phase*1.5);
 c.translate(up?0:-travel*lift,-height*lift);
 drawJillCell(c,(up?20:24)+frame);
 c.restore();
}
// Times are relative to the moment the claws connect. The opening stays
// on the ground while the fighter springs diagonally up and forward.
function drawJillRise(c,age,travel=76){
 if(age>=.15){drawJillCell(c,19);return}
 if(age<-.15){
  c.save();c.translate(-travel,42);
  drawJillCell(c,age<-.25?16:17);
  c.restore();return;
 }
 // In cell 18, separate the trailing boot and coat from the loose stones.
 const body=new Path2D('M-56 -108H56V-24H16V-15H-16V4H-28.5V-15H-56Z');
 if(age<0){
  const stones=new Path2D(body);stones.rect(-56,-108,112,112);
  c.save();c.translate(-travel,42);c.clip(stones,'evenodd');
  c.globalAlpha*=-age/.15;drawJillCell(c,18);c.restore();
 }
 const remaining=Math.max(0,-age/.15);
 const lift=age<.05?16-58*((age-.05)/.2)**2:16*(1-((age-.05)/.10)**2);
 c.save();c.translate(-travel*remaining,-lift);
 c.clip(body);drawJillCell(c,18);c.restore();
}
function drawJillAmbush(c,u){
 if(!jillAtlas.naturalWidth)return;
 const age=time-u.ambush.start,sky=u.ambush.overhead;
 const up=sky&&age<.55;
 if(!up&&age<(sky?.6:.65))return;
 const point=up?u:ambushLanding(u),p=project(point.x,point.y);
 const space=(point.facing>0?p.x:1200-p.x)/p.scale;
 const travel=Math.min(sky?100:76,Math.max(0,space-45));
 c.save();
 c.translate(p.x,p.y);c.scale(p.scale*point.facing,p.scale);
 if(sky){
  const phase=up?age/.55:(age-.6)/.4;
  const shadow=up?1-phase:phase;
  c.save();c.translate(up?0:-travel*(1-phase),0);
  c.fillStyle='rgba(0,0,0,'+(.38*shadow)+')';
  c.beginPath();c.ellipse(0,2,27*shadow,8*shadow,0,0,2*Math.PI);c.fill();
  c.restore();
  drawJillFlight(c,up,phase,up?88:104,travel);
 }else drawJillRise(c,age-1,travel);
 c.restore();
}

function frontYell(supporter,target,check,estimate){
 const chance=frontYellChance(supporter);
 if(!chance||supporter===target||supporter.side!==target.side||supporter.hp<=0||supporter.holdLink||supporter.ambush)return 0;
 if(!hasAffiliation(target,frontTag)||hasRoundBuff(supporter,'frontYell')||
    !declareAE(supporter,'エール → '+target.name,3,chance,estimate,1))return 0;
 refreshRoundBuff(supporter,'frontYell');
 if(supporter.hp<=0||has(supporter,'言語異常')&&odd())return 0;
 log(team(target)+' '+check+'＋1D6');
 return 1;
}
// Events use owned slots. Do not spend PP or draw random numbers for previews.
function frontEventYell(slot,unit,eligible,estimate=false){
 if(!hasAffiliation(unit,frontTag))return 0;
 let bonus=0;
 for(const [i,key] of run.owned.entries()){
  const chance=frontYellChance(templates[key]);
  if(i===slot||dispatchOf(i)||!chance||eligible&&!eligible.has(i)||nextDeployment(i).pp<3)continue;
  if(estimate){bonus+=chance;continue}
  if(rng()>=chance)continue;
  unitCondition(i).ppMissing+=3;
  bonus++;
 }
 return bonus;
}
function frontReleaseYell(target){
 let bonus=0;
 for(const v of units)bonus+=frontYell(v,target,'解除判定');
 return bonus;
}
