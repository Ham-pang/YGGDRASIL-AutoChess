// ハム・ケージ。破損時刻は戦闘中の個体だけが持ち、振り切るまでは装備中。
const hamSwingSeconds=.38, hamImpactSeconds=.12, hamDiscardSeconds=1.12;
function hasNailHammer(u,at=time){
 return u.type==='ham'&&(u.hammerBreakAt==null||at<u.hammerBreakAt);
}
function hamAgility(u){
 return u.type==='ham'&&!hasNailHammer(u)?5:0;
}
function tryHamInstinct(u){
 // 移動や拘束で手番が持ち越されても同じ手番では振り直さない。
 if(u.instinctRoll===u.actions||u.chargeTarget!=null||attackingInPlace(u)||!actionReady(u))return;
 if(!(u.stun>0||isHeld(u)||u.controlled||u.confused||hasRoundBuff(u,'quakeConfusion')||hasLingeringStatus(u)))return;
 u.instinctRoll=u.actions;
 const morale=moralePercent(battleMorale[u.side]);
 const chance=Math.max(50,morale);
 if(rng()>=chance/100)return;
 clearRemovableStatus(u,'闘争本能');
 if(u.roundBuffs)delete u.roundBuffs.quakeConfusion;
 popup(u,'闘争本能','#a8ffe1');
 log(team(u)+' 闘争本能（士気'+Number(morale.toFixed(1))+'％、解除率'+Number(chance.toFixed(1))+'％）で状態異常を無効化');
}
function beginHamSwing(u){
 u.swingUntil=time+hamSwingSeconds;
 if(u.hammerBreakAt!=null||rng()>=.15)return;
 u.hammerBreakAt=u.swingUntil;
 log(team(u)+' ネイルハンマー破損。肉体信仰で行動値＋5');
 popup(u,'ネイルハンマー破損','#ffc290',122,hamSwingSeconds);
}
function discardingHammer(u,at=time){
 return u.hammerBreakAt!=null&&at>=u.hammerBreakAt&&at<u.hammerBreakAt+hamDiscardSeconds;
}
function hamWalkFrame(age,bare){
 const step=bare ? .128 : .18;
 return (2+Math.floor(Math.max(0,age)/step+1e-6))%8;
}
// 溜め → 軌跡を描き込んだ打撃 → 振り抜き。中間の姿勢は挟まない。
function hamAttackFrame(age){
 return age<hamImpactSeconds?0:age<.235?1:2;
}
function hamDiscardFrame(age){
 // 金具の落下、柄を見つめる間、手首だけで投げて構えに戻る。
 return age<.09?0:age<.22?1:age<.42?2:age<.73?3:age<.81?4:age<.89?5:age<.98?6:7;
}
function hamGuidePoses(){
 const motions=[['idle','静止'],['walk','歩行'],['charge','突進'],['attack','攻撃',null,960],['hit','被弾'],['down','ダウン']];
 return [...motions,['discard','ハンマー破損',null,2240],
  ...motions.map(([key,name,,duration])=>[key,'素手・'+name,'bare',duration])];
}
function drawHamPose(c,atlas,u,pose,index){
 // 8列。装備と素手に各2段、5段目は両方の打撃、6段目は破損。
 const bare=u.weaponPose==='bare'||!hasNailHammer(u,motionTime());
 let frame;
 if(pose==='discard')frame=40+index;
 else if(pose==='attack'&&index!==gridIdle)frame=(bare?36:32)+index;
 else{
  const local=pose==='hit'?13:pose==='down'?index+4:
   index===gridIdle?12:pose==='walk'?index:pose==='charge'?8+index:12;
  frame=(bare?16:0)+local;
 }
 const swing=frame>=32&&frame<40;
 const scale=pose==='charge'&&index!==gridIdle ? .25 : .265;
 c.drawImage(atlas,frame%8*448,Math.floor(frame/8)*448,448,448,-(swing?176:192)*scale,-421*scale,448*scale,448*scale);
}
