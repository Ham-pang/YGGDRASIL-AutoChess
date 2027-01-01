'use strict';

// Append, never insert, so roster and discovery indices from older saves stay valid.
const duoTemplates=[
 {name:'エッグラ',type:'eggra',category:'boss',p:[3,6,10,6,18,4,14],atk:[3,5],power:[3,5],range:6,srange:3,skill:'none',rage:80,spec:6,accuracy:15},
 {name:'チキーラ',type:'chikira',category:'boss',p:[19,2,1,2,18,18,1],atk:[6,0],power:[6,0],range:1,srange:3,skill:'none',rage:80,spec:'∞',accuracy:10}
];
function isDuo(u){return u.type==='eggra'||u.type==='chikira'}
function duoEncounter(){return {name:'エッグラ＆チキーラ',ids:[byKey.eggra,byKey.chikira]}}
const duoStats={
 eggra:{hp:210,pp:Infinity,def:5,res:5,agi:14,ss:15,hit:21,evade:11,dice:2},
 chikira:{hp:240,pp:Infinity,def:2,res:1,agi:9,ss:1,hit:24,evade:20,dice:1}
};
const duoChecks={
 eggra:{力技:4,威圧:5,観察眼:9,察知:6,知識:11,技術:13,隠密:12,俊敏:5,話術:15,読心:7,閃き:11,幸運:15},
 chikira:{力技:18,威圧:9,観察眼:0,察知:8,知識:0,技術:9,隠密:17,俊敏:17,話術:8,読心:0,閃き:0,幸運:0}
};

// Range zero denotes an action that doesn't need an enemy in reach.
const breathLifetime=.68;
const duoMoves={
 tsukkomi:{name:'ツッコミ',range:0,duration:1,impact:.50,info:'1手を使い、相方の解除可能な状態異常をすべて解除し、その後5秒間、相方への状態異常を無効化する。制止・操作・混乱・ホールド時は必ず、その他の状態異常時は25％で使用。'},
 eggThrow:{name:'武器攻撃',range:6,duration:.87,impact:.54,info:'斬撃が届くときは二度斬り、それ以外は双剣を投げる。どちらも判定は1回で威力3D6＋5。'},
 eggSlash:{name:'武器攻撃',range:1,contact:true,duration:.57,impact:.30},
 eggSlam:{name:'痛恨の一撃',range:1,contact:true,power:[5,6],pierce:true,duration:.86,impact:.61,info:'高く跳び、落下しながら双剣で斬る。5D6＋6、防御無視。'},
 eggFire:{name:'しゃくねつ',range:3,area:'fan',arc:Math.PI/2,power:[10,0],pierce:true,duration:1.02,impact:.60,info:'灼熱の炎で10D6。防御無視。'},
 eggIce:{name:'かがやくいき',range:3,area:'fan',arc:Math.PI/2,power:[10,0],pierce:true,duration:1.02,impact:.60,info:'凍える息で10D6。防御無視。'},
 eggArmor:{name:'スクルト',range:0,duration:1.16,impact:.66,info:'3Rの間、二人の防御力＋5。'},
 eggDance:{name:'メダパニダンス',range:3,duration:1.16,impact:.66,info:'周囲の敵に命中すると混乱を付与する。ダメージなし。'},
 eggRevive:{name:'ザオラル',range:0,duration:1.16,impact:.66,info:'50％の確率で戦闘不能のチキーラを最大HPの半分で蘇生。'},
 eggHeal:{name:'ベホマラー',range:0,duration:1.16,impact:.66,info:'自身とチキーラのHPを5D6回復。'},
 birdChop:{name:'通常攻撃',range:1,contact:true,duration:.56,impact:.31,info:'チョップで6D6。ときどき破壊者を発動。'},
 birdRock:{name:'がんせきおとし',range:6,area:'target',power:[10,0],duration:1.1,impact:.92,info:'標的の周囲の敵に10D6。'},
 birdPlumes:{name:'羽をまきちらす',range:0,duration:.86,impact:.4,info:'1Rの間、二人の回避判定に＋3D6。'},
 birdGuard:{name:'だいぼうぎょ',range:0,duration:.64,impact:0,info:'1Rの間、受けるダメージを1にする。'},
 birdPunch:{name:'せいけんづき',range:1,contact:true,killer:true,duration:.66,impact:.41,info:'殺人者を乗せた正拳突き。'},
 birdCharge:{name:'ちからため',range:0,duration:.81,impact:.38,info:'次の攻撃の威力を2倍にする。'},
 birdSpin:{name:'まわしげり',range:1,contact:true,killer:true,area:'self',duration:.7,impact:.38,info:'周囲の敵を攻撃。殺人者を適用。'},
 birdFlurry:{name:'ばくれつけん',range:3,contact:true,area:'fan',duration:.85,impact:.46,info:'前方の敵に拳の連打を浴びせる。瞬動を適用。'},
 birdRush:{name:'たいあたり',range:3,contact:true,killer:true,duration:.66,impact:.42,info:'HPが1/3以下で解放。殺人者と破壊者を両方適用。'}
};
function duoMoveKeys(u){
 return Object.keys(duoMoves).filter(k=>k.startsWith(u.type==='eggra'?'egg':'bird')).concat('tsukkomi');
}
function duoSkillMeta(key,move){
 if(key==='eggThrow')return {pp:0,ranges:{投擲:move.range,斬撃:1}};
 if(key==='eggDance'||move.area==='self')return {pp:0,range:'自身',reachRadius:move.range};
 const range=move.range||(['birdGuard','birdCharge'].includes(key)?'自身':'全域');
 const shape=move.area==='fan'?'扇状'+Math.round((move.arc??Math.PI/3)*180/Math.PI)+'°':null;
 return {pp:0,range,shape,radius:key==='birdRock'?3:null};
}
function duoSheet(u,live,section,action){
 for(const key of duoMoveKeys(u)){
  const move=duoMoves[key];
  if(move.info)action(move.name,move.info,duoSkillMeta(key,move));
 }
 section('パッシブ能力');
 if(u.type==='eggra'){
  action('希少種（カルマ）','対抗判定で敗北したとき、出目1をすべて6に置換。ファンブルを取り消し、クリティカルを処理する。');
  action('逆転（SPE）','相手のクリティカルを振り直させる。希少種との併用を含め、勝利できる場合のみ使用。残り'+(u.eggReversals??4)+'回。');
 }else{
  action('瞬動（SPE）','ばくれつけんの終了時、50％で即時再行動。');
  action('殺人者（カルマ）','命中＋1D6、ダメージ＋2D6。相手が気絶判定で偶数を出した場合はHPを0にする。');
  action('破壊者（カルマ）','ダメージ＋2D6＋10。たいあたりでは必ず発動。');
  action('ときどきピオラ','一定条件で行動値＋9。'+(live&&piola(u)?'（発動中）':''));
 }
 const res=u.releaseDice;
 action('異常耐性','解除判定に失敗するたび、その能力値による解除判定に戦闘中ずっと＋2D6。'+(live&&res?'（精神＋'+(res.mind||0)+'D6、耐久＋'+(res.end||0)+'D6、筋力＋'+(res.str||0)+'D6）':''));
 if(!live)return;
 const active=[];
 for(const [key,label] of [['eggArmor','スクルト'],['birdPlumes','羽をまきちらす'],['birdGuard','だいぼうぎょ'],['tsukkomi','ツッコミ（状態異常無効）']]){
  if(hasRoundBuff(u,key))active.push(label+'　残り'+(u.roundBuffs[key]-time).toFixed(1)+'秒');
 }
 if(u.birdCharged)active.push('ちからため　次の攻撃の威力2倍');
 if(active.length){section('発動中');for(const text of active)action(text,'')}
}
function pairBosses(){
 for(const side of [0,1]){
  const eggs=units.filter(u=>u.side===side&&u.type==='eggra');
  const birds=units.filter(u=>u.side===side&&u.type==='chikira');
  for(let i=0;i<Math.min(eggs.length,birds.length);i++){
   eggs[i].partnerId=birds[i].id;birds[i].partnerId=eggs[i].id;
  }
 }
}
function partnerOf(u){return units.find(v=>v.id===u.partnerId&&!v.venomPending&&v.side===u.side)}
function piola(u){return u.type==='chikira'&&u.birdMode!=='B'?9:0}
function featherDice(u){return hasRoundBuff(u,'birdPlumes')?3:0}

// Keep the selected action while approaching. The public sheet only lists moves.
function planEgg(u){
 const low=u.hp*2<=u.s.hp,partner=partnerOf(u);
 let step=u.eggStep??0;
 for(;;){
  switch(step){
   case 0:return {key:'eggFire',next:1};
   case 1:
    if(!low)return {key:rng()<.5?'eggArmor':'eggDance',next:2};
    break;
   case 2:if(rng()<.5)return {key:'eggThrow',next:3};break;
   case 3:return {key:'eggIce',next:4};
   case 4:
    if(partner&&partner.hp<=0)return {key:'eggRevive',next:5};
    if(low)return {key:'eggHeal',next:5};
    break;
   case 5:if(rng()<.5)return {key:'eggSlam',next:0};break;
  }
  step=(step+1)%6;
 }
}
function planBird(u){
 // A switch selects a real action in the new pattern without consuming an extra turn.
 for(let i=0;i<2;i++){
  const b=u.birdMode==='B';
  if(b&&rng()<.5)return {key:'birdCharge'};
  const choices=b?['birdChop','birdSpin','birdFlurry']:['birdRock','birdPlumes','birdGuard','birdPunch','birdChop'];
  if(b&&u.hp*3<=u.s.hp)choices.push('birdRush');
  if(!i)choices.push('switch');
  const key=pick(choices);
  if(key!=='switch')return {key};
  u.birdMode=b?'A':'B';
 }
}
function duoPlan(u){
 const plan=u.duoPlan;
 if(plan){
  // Recheck eligibility until the cast actually begins. Never reroll the same choice every tick.
  const low=u.hp*2<=u.s.hp;
  if(u.type==='eggra'){
   if(u.eggStep===4){
    const need=partnerOf(u)?.hp<=0?'eggRevive':low?'eggHeal':null;
    if(need===plan.key||(!need&&!['eggRevive','eggHeal'].includes(plan.key)))return plan;
   }else if(!low||!['eggArmor','eggDance'].includes(plan.key))return plan;
  }else if(plan.key!=='birdRush'||u.hp*3<=u.s.hp)return plan;
 }
 return u.duoPlan=u.type==='eggra'?planEgg(u):planBird(u);
}
// The two bosses only assist their own living partner. Corrosion is unremovable.
function tryTsukkomi(u){
 if(!actionReady(u))return false;
 const v=partnerOf(u);
 if(!v||v.hp<=0)return false;
 const urgent=v.stun>0||v.controlled||v.confused||hasRoundBuff(v,'quakeConfusion')||v.holdLink;
 if(!urgent){
  // While closing the distance a ready turn may span many ticks.
  if(u.tsukkomiRoll===u.actions)return false;
  if(!hasLingeringStatus(v))return false;
  u.tsukkomiRoll=u.actions;
  if(rng()>=.25)return false;
 }
 beginAction(u);
 if(loseMainAction(u)){burnAfterAction(u);return true}
 // Keep the pending attack and any charge for the next turn.
 u.intent=duoMoves.tsukkomi.name;
 u.duoCast={key:'tsukkomi',at:time,target:v.id,x:v.x,y:v.y};
 log(team(u)+' '+u.intent+' → '+v.name);
 return true;
}
function resolveTsukkomi(v){
 if(!v||v.hp<=0)return;
 clearRemovableStatus(v,'ツッコミ');
 sound.play('hit');
 refreshRoundBuff(v,'tsukkomi');
 popup(v,'異常解除・5秒間無効','#a8ffe1',90,.18);
}
function duoTurn(u,t,enemies,dt){
 const plan=duoPlan(u),move=duoMoves[plan.key];
 if(move.range){
  const range=attackRange(u,move.range),needsPath=move.contact&&!move.area;
  const inReach=()=>distance(u,t)<=range&&(!needsPath||clearFooting(u,t))&&(move.range>1||!attackWall(u,t));
  if(!actionReady(u)||!inReach())return steer(u,t,needsPath&&!clearFooting(u,t)?1:range,enemies,dt);
 }
 if(!actionReady(u))return;
 beginAction(u);
 if(loseMainAction(u)){burnAfterAction(u);return}
 u.duoPlan=null;
 if(u.type==='eggra')u.eggStep=plan.next;
 const key=plan.key==='eggThrow'&&distance(u,t)<=attackRange(u,1)&&clearFooting(u,t)?'eggSlash':plan.key;
 const skill=duoMoves[key];
 u.facing=Math.sign(t.x-u.x)||u.facing||1;
 u.intent=skill.name;
 u.duoCast={key,at:time,target:t.ownerId??t.id,x:t.x,y:t.y,from:{x:u.x,y:u.y}};
 log(team(u)+' '+skill.name);
 sound.play(duoSounds[key]||'hit');
 if(!skill.impact)advanceDuoCast(u);
}
const duoSounds={
 eggFire:'blaze',eggIce:'blizzard',eggDance:'mental',eggHeal:'mental',eggRevive:'mental',eggArmor:'diamond',
 eggThrow:'blade',eggSlash:'blade',eggSlam:'strike',birdRock:'grenade',birdCharge:'diamond',birdGuard:'diamond',
 birdFlurry:'forcePunch',birdPunch:'forcePunch',birdPlumes:'mental',birdSpin:'strike',birdRush:'hammer'
};
function advanceDuoCast(u){
 const cast=u.duoCast;
 if(!cast)return false;
 const move=duoMoves[cast.key],age=time-cast.at;
 if(!cast.done&&cast.key==='eggThrow'){
  const t=units.find(v=>v.id===cast.target&&v.hp>0);
  if(t){
   const hit=shotTarget(u,decoyFor(t));
   cast.x=hit.x;cast.y=hit.y;
  }
 }
 if(!cast.done&&age+1e-8>=move.impact){
  cast.done=true;
  resolveDuoMove(u,cast);
  burnAfterAction(u);
 }
 if(age+1e-8<move.duration)return true;
 if(cast.key==='tsukkomi'&&u.intent===move.name)u.intent='';
 u.duoCast=null;
 return false;
}

function resolveDuoMove(u,cast){
 const key=cast.key,move=duoMoves[key],partner=partnerOf(u),range=attackRange(u,move.range);
 if(key==='tsukkomi')return resolveTsukkomi(partner);
 const pair=[u,partner].filter(v=>v?.hp>0);
 if(key==='eggRevive'){
  if(partner&&partner.hp<=0&&rng()<.5){
   recoverFallen(partner,Math.floor(partner.s.hp/2));
   log(team(u)+' ザオラル成功 → '+partner.name+' HP'+partner.hp+'で復活');
  }else{popup(u,'失敗','#ffd07b');log(team(u)+' ザオラル失敗')}
  return;
 }
 if(key==='eggHeal'){
  const rolled=damage([5,0]);
  for(const v of pair){
   const amount=Math.min(rolled,Math.max(0,v.s.hp-v.hp));
   v.hp+=amount;u.healed+=amount;
   battleFlash(v,'heal',122,.6,0);popup(v,'＋'+amount,'#92ffab');
   log(team(v)+' HP＋'+amount);
  }
  return;
 }
 if(key==='eggArmor'||key==='birdPlumes'||key==='birdGuard'){
  for(const v of key==='birdGuard'?[u]:pair){
   (v.roundBuffs??={})[key]=time+(key==='eggArmor'?3:1)*roundSeconds;
   battleFlash(v,'charge',115,.55,35);
   popup(v,key==='eggArmor'?'防御＋5':key==='birdPlumes'?'回避＋3D6':'だいぼうぎょ','#89e7ff');
  }
  return;
 }
 if(key==='birdCharge'){
  u.birdCharged=true;popup(u,'次撃×2','#ffdb81');battleFlash(u,'charge',145,.5,38);return;
 }
 const opponents=units.filter(v=>v.hp>0&&!v.ambush&&u.side!==v.side).map(decoyFor);
 const t=opponents.find(v=>v.id===cast.target||v.ownerId===cast.target);
 if(key==='eggDance'){
  const strike=prepareAreaAttack(u,false,key);
  for(const v of opponents){
   if(v.ownerId!=null||distance(u,v)>range||attackWall(u,v))continue;
   strike(v);
  }
  return;
 }
 const mods=[];
 if(move.killer)mods.push('killer');
 if(key==='birdRush'||key==='birdChop'&&u.birdMode!=='B'&&rng()<.5){
  mods.push('destroyer');log(team(u)+' 破壊者：ダメージ＋2D6＋10');
 }
 if(u.birdCharged){mods.push('charged');u.birdCharged=false}
 let targets=t?[t]:[],origin=u;
 if(move.area==='target'){
  // The rock can be stopped by a wall before its area of impact is reached.
  const wall=attackWall(u,cast);
  if(wall){wallDamage(wall,attackPower(u,wall,false,key,0,mods));return}
  origin=cast;targets=opponents.filter(v=>distance(cast,v)<=3);
  battleFlash(cast,'quake',240,.55,0);
  igniteDrums(cast,d=>distance(d,cast)<=3);
 }else if(move.area==='self'){
  targets=opponents.filter(v=>distance(u,v)<=range);
 }else if(move.area==='fan'){
  targets=fanTargets(u,opponents.filter(v=>distance(u,v)<=range),move.arc);
  cast.angle=fanCenter(u,targets,cast);
  u.facing=Math.sign(Math.cos(cast.angle))||u.facing;
  if(key==='eggFire')igniteSector(u,range,move.arc,cast.angle);
  if(key==='birdFlurry')effects.push({duoFan:key,x:u.x,y:u.y,angle:cast.angle,ttl:.54});
  else effects.push({breath:key,range,x:u.x,y:u.y,angle:cast.angle,facing:u.facing,ttl:breathLifetime});
 }else if(key==='birdRush'&&t&&!attackWall(u,t)){
  if(!clearFooting(u,t))return;
  const gap=distance(u,t),f=Math.max(0,1-.68/(gap||1));
  groundStep(u,(t.x-u.x)*f,(t.y-u.y)*f);
 }
 if(move.area)targets=areaTargets(u,targets,false,key,0,mods,origin);
 const strike=move.area
  ?prepareAreaAttack(u,false,key,{mods,origin,aimFrom:cast.from,center:move.area==='target'?cast:null})
  :v=>attack(u,v,false,key,0,false,mods,null,new Set(),origin,cast.from);
 for(const v of targets){
  if(u.hp<=0||u.stun>0)break;
  if(v.hp>0||v.ownerId!=null)strike(v);
 }
 if(key==='birdFlurry'&&u.hp>0&&rng()<.5){
  u.extraActions=(u.extraActions||0)+1;log(team(u)+' 瞬動：再行動');popup(u,'瞬動','#f8de93');
 }
 if(u.hp>0&&targets[0]?.hp>0)resonate(u,targets[0]);
}

// The caster and the affected unit remain opponents for delayed release checks.
function statusContest(u,sourceId,accuracy,attribute,dice){
 const source=units.find(v=>v.id===sourceId);
 const target=accuracy+brotherBonus(source,u)+roll(1+sisterDice(source,u)+charismaDice(source));
 return {target,result:releaseCheck(u,attribute,target,dice,source)};
}

// Only real release rolls train resistance. Each attribute accumulates independently.
function releaseCheck(u,attribute,target,baseDice,opponent){
 const dice=baseDice+(u.releaseDice?.[attribute]||0)+frontReleaseYell(u)+sisterDice(u,opponent)+charismaDice(u);
 // Summons without parameters (Our Family) still get their escape die.
 const base=attribute==='str'?(u.p[0]??0)+opposedModifier(u):(u.p[attribute==='mind'?3:1]??0)+checkModifier(u);
 const value=base+doeCorrosion(u)+brotherBonus(u,opponent)+rollCheck(u,dice);
 if(isDuo(u)&&value<target){
  const gains=u.releaseDice??={};
  gains[attribute]=(gains[attribute]||0)+2;
  log(team(u)+' 異常耐性：'+({mind:'精神',end:'耐久',str:'筋力'})[attribute]+'の解除判定＋'+gains[attribute]+'D6');
 }
 return value;
}

// Resolve the losing roll without committing trial rerolls or spending a charge on a loss.
function rareSpeciesRoll(own){
 const better={sixes:0,...own};
 if(own.ones){
  better.total+=own.refund+5*own.ones;
  for(let i=0;i<own.ones;i++){
   let face;
   do{better.sixes++;face=die();better.total+=face}while(face===6);
  }
  better.ones=0;better.refund=0;better.critical=true;
 }
 return better;
}
function eggraAppeal(egg,own,other,ownTotal,otherTotal,opponent,n,lucky){
 const better=rareSpeciesRoll(own);
 const score=ownTotal(better.total);
 const wins=(a,b)=>a>b||(a===b&&rng()<.5);
 let preferRare=own.ones>0&&wins(score,otherTotal(other.total));
 if(!preferRare){
  if(!other.critical||!(egg.eggReversals>0))return false;
  const trial={};
  roll(n,lucky,trial);
  const opposing=otherTotal(trial.total);
  if(!wins(ownTotal(own.total),opposing)){
   if(!own.ones||!wins(score,opposing))return false;
   preferRare=true;
  }
  Object.assign(other,trial);
  egg.eggReversals--;
  if(opponent.type==='kuro'&&!opponent.transformed&&opponent.hp>0)rage(opponent,facelessRage,true);
  log(team(egg)+' 逆転：相手の判定を振り直す（残り'+egg.eggReversals+'回）');
  popup(egg,'逆転','#ffdf89');
 }
 if(preferRare){
  log(team(egg)+' 希少種：出目1を'+own.ones+'個、6に変更');
  Object.assign(own,better);popup(egg,'希少種','#fff090',114);
 }
 return true;
}
