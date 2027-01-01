// 1％は開戦時の出撃人数ぶん。宣言ごとの端数は丸めず、支払いは実数で行う。
const moraleClearBonus=25;
// 基準値を直接上げる出撃者のスキル（％）。所属・人間関係は実数で加算する。
const moraleSkillBonus={luster:5,ham:5,gaston:5};
const battleMorale=[];
const pendingMoraleDowns=new Set();
let moraleSecond=0;

// 本人 → 一緒に出撃する相手。片方向ずつ指定し、逆方向の値は補わない。
const moraleRelations={
 cherry:{hakurato:3,mina:1},
 hakurato:{cherry:3,mina:3},
 mina:{cherry:3,hakurato:3},
 aiou:{salt:-3,viznar:-3,luster:-1,taroman:-2},
 seer:{salt:-3,viznar:-3,luster:-1,taroman:-2},
 aaron:{zeed:1,hamcel:-1},
 zeed:{aaron:2}
};
const excludedMoraleTags=new Set(['フリーランス','無所属','正体不明']);
function moraleLinks(starters){
 const tags=starters.map(u=>affiliationTags(u).filter(tag=>!excludedMoraleTags.has(tag)));
 const present=new Set(starters.map(u=>u.type));
 let affiliation=0,relationships=0;
 for(const [i,u] of starters.entries()){
  // 同じ相手とは所属が複数一致しても、双方に1点ずつ。
  for(let j=0;j<i;j++){
   if(tags[i].some(tag=>tags[j].includes(tag)))affiliation+=2;
  }
  for(const [other,points] of Object.entries(moraleRelations[u.type]??{})){
   if(present.has(other))relationships+=points;
  }
 }
 return {affiliation,relationships};
}
function moraleBreakdown(m){
 const percent=n=>(n>0?'＋':'')+Number((n/m.size).toFixed(1))+'％';
 return '所属関係 '+percent(m.affiliation)+' ／ 人間関係 '+percent(m.relationships)
  +(m.skillBonus?' ／ スキル ＋'+m.skillBonus+'％':'');
}
function startingMorale(side,members,preview=false){
 const starters=members.filter(v=>v.side===side&&unitCategory(v)!=='summon');
 const size=Math.max(1,starters.length);
 const campaign=side===0&&mode==='rogue'&&run;
 const missing=(value,max)=>max>0&&Number.isFinite(max)?Math.min(1,Math.max(0,1-value/max)):0;
 let fatigue=0;
 for(const u of starters){
  if(preview){
   if(!campaign||!Number.isInteger(u.slot))continue;
   const d=nextDeployment(u.slot);
   fatigue+=missing(d.hp,d.maxHP)+missing(d.pp,d.maxPP);
  }else fatigue+=missing(u.hp,u.s.hp)+missing(u.pp,u.s.pp);
 }
 const initial=campaign&&Number.isFinite(run.morale)?run.morale:50;
 const links=moraleLinks(starters);
 const skillBonus=starters.reduce((sum,u)=>sum+(moraleSkillBonus[u.type]??0),0);
 const afterFatigue=initial-Math.floor(25*fatigue/size+1e-9);
 const beforeSkills=afterFatigue*size+links.affiliation+links.relationships;
 return setOpeningSkillBonus({size,beforeSkills,...links,starters:new Set(starters)},skillBonus);
}
// 緋色の研究で開戦時に取得した帝王も、出撃時の消耗・人数を固定したまま合算する。
function setOpeningSkillBonus(m,bonus){
 m.skillBonus=bonus;
 m.points=Math.max(0,Math.min(100*m.size,m.beforeSkills+bonus*m.size));
 m.base=m.points/m.size;
 return m;
}
function startMorale(){
 moraleSecond=0;
 pendingMoraleDowns.clear();
 for(const side of [0,1])battleMorale[side]=startingMorale(side,units);
}
function moralePercent(m){return m.points/m.size}
// 撃破・クリア・スキルなどの増減はすべて表示上の百分率で指定する。
function changeMorale(side,delta){
 const m=battleMorale[side];
 if(!m||!Number.isFinite(delta))return;
 m.points=Math.min(m.size*100,Math.max(0,m.points+delta*m.size));
}
function updateMoraleTime(){
 while(moraleSecond<Math.floor(time+1e-9)){
  moraleSecond++;
  for(const m of battleMorale){
   const gap=m.base*m.size-m.points;
   const step=Math.max(1,Math.floor(Math.abs(gap)/(10*m.size)+1e-9));
   m.points+=Math.sign(gap)*Math.min(Math.abs(gap),step*m.size);
  }
 }
}
// 同じフレームの復活・全滅時の祝福が済んでからまとめて確定する。
function settleMoraleDowns(){
 if(!pendingMoraleDowns.size)return;
 let blue=0;
 for(const u of pendingMoraleDowns){
  const side=u.originalSide??u.side;
  if(u.hp<=0&&!u.venomPending&&battleMorale[side]?.starters.has(u))blue+=side===0?-5:5;
 }
 pendingMoraleDowns.clear();
 changeMorale(0,blue);
 changeMorale(1,-blue);
}
// アイコンの下に士気を音量に見立てたスペクトラムを描く。音源・戦闘乱数は使用しない。
const spectra=[...document.querySelectorAll('.moraleSpectrum')];
const reduceSpectrumMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let spectrumFrame=0;
function drawSpectrum(canvas,seconds){
 const {width:w,height:h}=canvas;
 if(!w||!h)return;
 const ctx=canvas.getContext('2d'),red=canvas.parentElement.classList.contains('redSide');
 ctx.clearRect(0,0,w,h);
 const level=Number(canvas.dataset.level)/100;
 if(!level)return;
 const step=w<250?5:7,columns=Math.ceil(w/step),rows=Math.floor(h/4);
 const gradient=ctx.createLinearGradient(0,h,0,0);
 gradient.addColorStop(0,red?'#830c2c':'#0a3b96');
 gradient.addColorStop(.42,red?'#ff2549':'#008cff');
 gradient.addColorStop(1,red?'#ff976f':'#4bfaff');
 const t=seconds+(red?7:0);
 ctx.fillStyle=gradient;
 for(let i=0;i<columns;i++){
  const wave=.76+.22*Math.sin(i*.34-t*3)+.19*Math.sin(i*.74+t*5)+.13*Math.sin(i*2.2-t*8);
  const height=4*Math.max(1,Math.round(rows*Math.min(1,level*wave)));
  const x=red?w-(i+1)*step+1:i*step;
  ctx.fillRect(x,h-height,step-1,height);
  ctx.fillStyle=red?'#ff9689':'#8aeaff';
  ctx.fillRect(x,h-height-4,step-1,2);
  ctx.fillStyle=gradient;
 }
 for(let y=h-4;y>0;y-=4)ctx.clearRect(0,y-1,w,1);
}
const spectrumSize=new ResizeObserver(entries=>{
 for(const {target,contentRect} of entries){
  target.width=Math.round(contentRect.width);
  target.height=Math.round(contentRect.height);
  drawSpectrum(target,spectrumFrame/1000);
 }
});
for(const canvas of spectra)spectrumSize.observe(canvas);
function animateMorale(now){
 if(now-spectrumFrame<70||reduceSpectrumMotion.matches||$('battleMain').hidden||state==='paused'||state==='done')return;
 spectrumFrame=now;
 for(const canvas of spectra)drawSpectrum(canvas,now/1000);
}
function updateMoraleBars(){
 for(const side of [0,1]){
  const el=$(side?'redMorale':'blueMorale');
  const m=state==='setup'?startingMorale(side,roster,true):battleMorale[side];
  if(!m||!el)continue;
  const value=+moralePercent(m).toFixed(1),base=+m.base.toFixed(1);
  const key=[value,base,m.size,m.affiliation,m.relationships,m.skillBonus].join('/');
  if(el.dataset.reading===key)continue;
  el.dataset.reading=key;
  el.setAttribute('aria-valuenow',value);
  el.setAttribute('aria-valuetext',value+'％、基準 '+base+'％');
  const canvas=spectra[side];
  canvas.dataset.level=value;
  drawSpectrum(canvas,spectrumFrame/1000);
  el.querySelector('span').textContent=value+'%';
  el.querySelector('small').textContent='基準 '+base+'%';
  el.title='士気 '+value+'％ ／ 基準 '+base+'％ ／ 1％＝'+m.size+'PP相当\n'+moraleBreakdown(m);
 }
}

// 期待値と本判定で同じ固定値・ダイス数を使用。ここでは乱数、回数、PPを消費しない。
function opposedInputs(u,t,kind,mods,ssCheck,charge,fleeBonus){
 const s=u.s,ts=t.s;
 const hidden=t.type==='ushiro'&&!t.hiddenUsed&&!ssCheck;
 const hitStat=kind==='ambush'?ambushStat(u,'隠密')+(s.ssHitBonus??0):ssCheck?s.ss+(s.ssHitBonus??0):s.hit;
 const evadeStat=kind==='ambush'?ambushStat(t,'察知')+(ts.ssEvadeBonus??0):ssCheck||hidden?ts.ss+(ts.ssEvadeBonus??0):ts.evade;
 const outlaw=!ssCheck&&(u.type==='hayato'||u.type==='soboro'||studied(u,'無頼漢'))&&(u.outlawUsed||0)<2;
 const checkBonus=kind==='pomBlast'&&u.type==='grigori'?u.blastCheckBonus:opposedModifier(u);
 const hit=(t.type==='urushi'?-2:0)+(mods.includes('focus')?charge:0)+checkBonus+brotherBonus(u,t)+F(hitStat/(has(u,'視覚異常')?2:1))+cohesion(u)+reactionBonus(u)+(mods.includes('aim3')?3:0);
 const evade=(t.riseLeft>0&&!ssCheck?10:0)+opposedModifier(t)+brotherBonus(t,u)+F(evadeStat/(has(t,'視覚異常')?2:1))+cohesion(t)+stanceEvade(t)+reactionBonus(t);
 const aimDice=(ssCheck?s.dice:(s.hitDice??s.dice))+(kind==='rocket'?3:0)+Number(kind==='snowball')
  +(mods.includes('pisces')?3:0)+(time<u.spiritUntil?2:0)+Number(mods.includes('killer'))+Number(kind==='forcePunch')
  +shura(u)+charismaDice(u)+checkBonusDice(u)+Number(equipped(u,'hitDie'))+sisterDice(u,t)+Number(!ssCheck&&hasJustCause(u,t));
 const dodgeDice=Number(fleeBonus&&!ssCheck)+(ssCheck?ts.dice:(ts.evadeDice??ts.dice))+featherDice(t)+(time<t.spiritUntil?2:0)+(t.type==='courier'?2:0)
  +shura(t)+charismaDice(t)+checkBonusDice(t)+Number(equipped(t,'evadeDie'))+sisterDice(t,u);
 return {hit,evade,aimDice,dodgeDice,outlaw,hidden};
}
function checkDice(u,dice){return time<u.foreseenUntil?Math.max(1,dice-3):dice}
function evadeAdjustment(kind,mods){
 if(kind==='giftShot')return -16;
 return minaMoves[kind]?-3*mods.filter(m=>m==='nerveEvade').length:0;
}
// 片側の宣言だけを加えた後の差を返す。予見のダイス減少、異常の半減、
// 命中固定値が20に届いた場合の風雲児も、実際の判定と同じ順序で比較する。
function expectedContest(u,t,kind,mods,ssCheck,base,falloff,readPenalty=0){
 const hit=base.hit+actionHitBonus(u)-(base.outlaw?3:0);
 const evade=base.evade+evadeAdjustment(kind,mods);
 const memory=has(u,'記憶異常')?2:1,hearing=has(t,'聴覚異常')?2:1;
 const aim=base.aimDice+(!ssCheck&&u.cheerHit||0);
 const dodge=base.dodgeDice+(!ssCheck&&t.cheerEvade||0)+(t.leo?3:0)+(t.smokeReady?2:0);
 const galeReady=u.side!==t.side&&t.galeUses>0;
 const gap=(aimDice,aimCon,dodgeDice,dodgeCon)=>{
  const gale=galeReady&&F((hit+aimCon)/memory)-falloff>=20;
  const a=checkDice(u,aim+aimDice)+(base.outlaw?3:0);
  const b=checkDice(t,dodge+dodgeDice)-Number(gale);
  const fixed=evade+dodgeCon+(gale?10:0);
  return (hit+aimCon-readPenalty+3.5*a)/memory-falloff-
   ((kind==='counterRod'?F(fixed/2):fixed)+3.5*b)/hearing;
 };
 return {
  aim:(dice=0,con=0)=>gap(dice,con,0,0),
  evade:(dice=0,con=0)=>-gap(0,0,dice,con)
 };
}
// 着弾前に宣言する技は、狙った相手を基準に一度だけ判定する。
function castMargin(u,t,kind,from=u){
 if(!t?.s||t.stun>0||isHeld(t))return ()=>-Infinity;
 const ss=kind==='quake'||kind==='cradle';
 const mods=studied(u,'殺人者')?['killer']:[];
 const base=opposedInputs(u,t,kind,mods,ss,0,t.type==='soboro'&&t.pp>=6);
 return expectedContest(u,t,kind,mods,ss,base,hitDistancePenalty(from,t)).aim;
}
function areaBoost(u,targets,kind,primary,from=u){
 const target=targets.includes(primary)&&primary?.s?primary:targets.find(v=>v.s&&v.hp>0&&v.side!==u.side);
 return target?boost(u,'命中',castMargin(u,target,kind,from)):0;
}
// 判定系のAEだけが期待値差と士気で発動率を変える。特殊反撃やカバーは従来の条件。
function aeChance(u,rate,edge){
 if(edge==null)return rate;
 const odds=edge>=12 ? .1 : edge>=6 ? .5 : edge<=-12 ? 2 : edge<=-6 ? 1.5 : 1;
 const m=battleMorale[u.side];
 return Math.min(1,rate*odds*(m ? .5+moralePercent(m)/100 : 1));
}
function rollAE(u,rate,estimate,dice,fixed=0){
 if(estimate&&dice!=null&&estimate(dice,fixed)< -5)return false;
 const p=aeChance(u,rate,estimate?.());
 return p>=1||p>0&&rng()<p;
}
function canPayAE(u,cost){
 const price=ppCost(u,cost),m=battleMorale[u.side];
 return (m&&m.points+1e-9>=price)||u.pp>=price||creationAvailable(u,price);
}
// スキルの activationReady / spendPP からは呼ばない。士気が不足する場合のみ
// 宣言全額をPPで支払う。士気払いはPP減少・暴走・回復Bの契機にしない。
function declareAE(u,label,cost,rate=1,estimate,dice,fixed){
 if(!rollAE(u,rate,estimate,dice,fixed))return false;
 const m=battleMorale[u.side],price=ppCost(u,cost);
 let paid='';
 if(price>0&&m&&m.points+1e-9>=price){
  m.points=Math.max(0,m.points-price);
  paid='（士気−'+Number((price/m.size).toFixed(2))+'％）';
 }else if(price>0){
  if(!activationReady(u,cost))return false;
  spendPP(u,cost);
  paid='（PP'+price+'消費）';
 }
 if(label)log(team(u)+' '+label+paid);
 return true;
}
