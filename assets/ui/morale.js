// 1％は開戦時の出撃人数ぶん。宣言ごとの端数は丸めず、支払いは実数で行う。
// 基準値を直接上げる出撃者のスキル（％）。所属・人間関係は実数で加算する。
const moraleSkillBonus={luster:10,ham:10,gaston:5};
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
// 所属一致1人あたりの加点。集計中は百分の一点単位で保持する。
const affiliationByStar=[0,10,25,50,100,150];
function moraleLinks(starters){
 const groups=new Map();
 const present=new Set(starters.map(u=>u.type));
 let relationships=0;
 for(const u of starters){
  const weight=unitCategory(u)==='boss'?100:affiliationByStar[unitStars(u)];
  for(const tag of new Set(affiliationTags(u))){
   if(excludedMoraleTags.has(tag))continue;
   const group=groups.get(tag)??{count:0,weight:0};
   group.count++;
   group.weight+=weight;
   groups.set(tag,group);
  }
  for(const [other,points] of Object.entries(moraleRelations[u.type]??{})){
   if(present.has(other))relationships+=points;
  }
 }
 // 最多の所属を1つだけ採用。同人数なら★加点が大きい方を優先する。
 let affiliationName='',affiliationSize=0,affiliation=0;
 for(const [tag,{count,weight}] of groups){
  if(count<2)continue;
  const points=weight*(count-1);
  if(count>affiliationSize||(count===affiliationSize&&points>affiliation)){
   affiliationName=tag;
   affiliationSize=count;
   affiliation=points;
  }
 }
 return {affiliation:affiliation/100,affiliationName,affiliationSize,relationships};
}
function moraleBreakdown(m){
 if(m.fixedPercent!=null)return (m.dragonFixed?'ビシュナ竜3首のみ':'須磨の乱入')+'　士気'+m.fixedPercent+'％固定';
 if(m.charisma)return 'カリスマ　士気基準値100％固定';
 const percent=n=>(n>0?'＋':'')+Number((n/m.size).toFixed(1))+'％';
 return 'HP・PP消耗 −'+m.fatigueLoss+'％ ／ 所属関係 '+percent(m.affiliation)+(m.affiliationName?'（'+m.affiliationName+'・'+m.affiliationSize+'体）':'')+' ／ 人間関係 '+percent(m.relationships)
  +(m.skillBonus?' ／ スキル ＋'+m.skillBonus+'％':'')
  +(m.taroPending?' ／ タローマン ＋10D6％':m.taroBonus?' ／ タローマン ＋'+m.taroBonus+'％':'');
}
function startingMorale(side,members,preview=false){
 const starters=members.filter(v=>v.side===side&&!v.summoned&&unitCategory(v)!=='summon');
 const dragonFixed=starters.length===dragonHeads.length&&dragonHeads.every(h=>starters.some(v=>v.type===h.type));
 const fixedPercent=dragonFixed?50:starters.some(u=>u.homeSuma)?100:null;
 const size=Math.max(1,starters.length);
 const campaign=side===0&&mode==='rogue'&&run;
 const missing=(value,max)=>max>0&&Number.isFinite(max)?Math.min(1,Math.max(0,1-value/max)):0;
 // 出撃時点のコストで加重する。追加参戦前のカイルは★5、AEの原資は従来どおり人数基準。
 let weightedMissing=0,deployedCost=0;
 for(const u of starters){
  const cost=unitCategory(u)==='boss'?5:unitStars(u);
  deployedCost+=cost;
  if(preview){
   if(!campaign||!Number.isInteger(u.slot))continue;
   const d=nextDeployment(u.slot);
   weightedMissing+=cost*(missing(d.hp,d.maxHP)+missing(d.pp,d.maxPP));
  }else{
   // 開戦時の消耗は編成画面と同じく、首領の一時的なHP上昇を除いて計算する。
   const bonus=u.bigHeadBonus??0;
   weightedMissing+=cost*(missing(u.hp-bonus,u.s.hp-bonus)+missing(u.pp,u.s.pp));
  }
 }
 const initial=campaign&&Number.isFinite(run.morale)?run.morale:50;
 const links=moraleLinks(starters);
 const skillBonus=starters.reduce((sum,u)=>sum+(moraleSkillBonus[u.type]??0),0);
 const fatigueLoss=deployedCost?Math.floor(25*weightedMissing/deployedCost+1e-9):0;
 const afterFatigue=initial-fatigueLoss;
 // 陣営ごとに開戦時だけ振る。編成の再描画や帝王のコピーでは振り直さない。
 const hasTaro=starters.some(u=>u.type==='taroman');
 const taroPending=hasTaro&&preview;
 const taroBonus=hasTaro&&!preview?damage([10,0]):0;
 const beforeSkills=(afterFatigue+taroBonus)*size+links.affiliation+links.relationships;
 const leaders=starters.filter(v=>v.type==='doe');
 return setOpeningSkillBonus({size,fatigueLoss,beforeSkills,taroPending,taroBonus,...links,starters:new Set(starters),leaders,dragonFixed,fixedPercent},skillBonus);
}
// 緋色の研究で開戦時に取得した帝王も、出撃時の消耗・人数を固定したまま合算する。
function setOpeningSkillBonus(m,bonus){
 m.skillBonus=bonus;
 m.charisma=m.leaders.some(activeCharisma);
 const normal=m.fixedPercent!=null?m.fixedPercent*m.size:Math.max(0,Math.min(100*m.size,m.beforeSkills+bonus*m.size));
 m.normalBase=normal/m.size;
 m.points=m.charisma?100*m.size:normal;
 m.base=m.charisma?100:m.normalBase;
 return m;
}
// 士気の増減は開戦時の★総数で固定。追加参戦の2人はAEの原資には数えない。
function registerMoraleCost(u){
 const m=battleMorale[u.side];
 if(!m||m.costs.has(u)||u.summoned||unitCategory(u)==='summon')return;
 const cost=battleStars(u);
 m.costs.set(u,cost);
 m.totalCost+=cost;
}
function startMorale(){
 battleMorale.length=0; // 前戦で乱入した第3陣営の士気も破棄。
 moraleSecond=0;
 pendingMoraleDowns.clear();
 for(const side of [0,1]){
  const m=battleMorale[side]=startingMorale(side,units);
  m.costs=new Map();
  m.totalCost=0;
  for(const u of m.starters)registerMoraleCost(u);
 }
}
function moralePercent(m){return m.points/m.size}
function moraleAgility(m){
 // 50％から上下に10ポイント離れるごとに±1。独立した陣営など、士気がなければ補正なし。
 return m?Math.trunc((moralePercent(m)-50)/10):0;
}
// 撃破・スキルなどの増減はすべて表示上の百分率で指定する。
function changeMorale(side,delta){
 const m=battleMorale[side];
 if(!m||m.fixedPercent!=null||!Number.isFinite(delta))return;
 m.points=Math.min(m.size*100,Math.max(0,m.points+delta*m.size));
}
// カリスマの喪失・復帰は戻り先だけを変える。AEに使った士気は補充しない。
function refreshCharismaBase(){
 for(const m of battleMorale)if(m?.leaders?.length){
  m.charisma=m.leaders.some(activeCharisma);
  m.base=m.charisma?100:m.normalBase;
 }
}
function updateMoraleTime(){
 refreshCharismaBase();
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
 refreshCharismaBase();
 if(!pendingMoraleDowns.size)return;
 const delta=[0,0];
 for(const u of pendingMoraleDowns){
  const side=u.originalSide??u.side;
  const m=battleMorale[side],cost=m?.costs.get(u);
  if(u.hp<=0&&!u.venomPending&&cost){
   const change=20*cost/m.totalCost;
   delta[side]-=change;
   delta[1-side]+=change;
  }
 }
 pendingMoraleDowns.clear();
 changeMorale(0,delta[0]);
 changeMorale(1,delta[1]);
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
// スマホではCSSで非表示になるため、サイズがあるときだけ波形を描画する。
const visibleSpectra=new Set();
const spectrumSize=new ResizeObserver(entries=>{
 for(const {target,contentRect} of entries){
  target.width=Math.round(contentRect.width);
  target.height=Math.round(contentRect.height);
  if(!target.width||!target.height){visibleSpectra.delete(target);continue}
  visibleSpectra.add(target);
  drawSpectrum(target,spectrumFrame/1000);
 }
});
for(const canvas of spectra)spectrumSize.observe(canvas);
function animateMorale(now){
 if(!visibleSpectra.size||now-spectrumFrame<70||reduceSpectrumMotion.matches||$('battleMain').hidden||state==='paused'||state==='done')return;
 spectrumFrame=now;
 for(const canvas of visibleSpectra)drawSpectrum(canvas,now/1000);
}
function updateMoraleBars(){
 for(const side of [0,1]){
  const el=$(side?'redMorale':'blueMorale');
  const m=state==='setup'?startingMorale(side,roster,true):battleMorale[side];
  if(!m||!el)continue;
  const value=+moralePercent(m).toFixed(1),base=+m.base.toFixed(1);
  const key=[value,base,m.charisma,m.dragonFixed,m.taroPending,m.taroBonus,m.size,m.affiliation,m.affiliationName,m.affiliationSize,m.relationships,m.skillBonus].join('/');
  if(el.dataset.reading===key)continue;
  el.dataset.reading=key;
  el.setAttribute('aria-valuenow',value);
  const bonus=moraleAgility(m),initiative='行動値'+(bonus>0?'＋':bonus<0?'−':'±')+Math.abs(bonus);
  const pending=m.taroPending&&!m.charisma;
  el.setAttribute('aria-valuetext',pending?'開戦時に'+base+'％に10D6％加算、上限100％':value+'％、基準 '+base+'％、'+initiative);
  const canvas=spectra[side];
  canvas.dataset.level=value;
  el.style.setProperty('--morale',value+'%');
  if(visibleSpectra.has(canvas))drawSpectrum(canvas,spectrumFrame/1000);
  el.querySelector('span').textContent=value+'%';
  el.querySelector('small').textContent=pending?'＋10D6％':'基準 '+base+'%';
  el.title=(pending?'開戦時 '+base+'％＋10D6％（上限100％）':'士気 '+value+'％ ／ '+initiative+' ／ 基準 '+base+'％')+' ／ 1％＝'+m.size+'PP相当\n'+moraleBreakdown(m);
 }
}

// 期待値と本判定で同じ固定値・ダイス数を使用。ここでは乱数、回数、PPを消費しない。
function opposedInputs(u,t,kind,mods,ssCheck,charge,fleeBonus){
 const s=u.s,ts=t.s;
 const hidden=t.type==='ushiro'&&!t.hiddenUsed&&!ssCheck;
 const bomb=kind==='pomBlast'&&u.type==='pom'?mods[0]:null;
 const hitStat=kind==='ambush'?ambushStat(u,'隠密')+(s.ssHitBonus??0):ssCheck?s.ss+(s.ssHitBonus??0):s.hit+(bomb?.richterYell?4:0);
 const evadeStat=kind==='ambush'?ambushStat(t,'察知')+(ts.ssEvadeBonus??0):ssCheck||hidden?ts.ss+(ts.ssEvadeBonus??0):ts.evade;
 const outlaw=!ssCheck&&(u.type==='hayato'||u.type==='soboro'||studied(u,'無頼漢'))&&(u.outlawUsed||0)<2;
 const checkBonus=kind==='pomBlast'&&u.type==='grigori'?u.blastCheckBonus:opposedModifier(u);
 const targetHit=brotherBonus(u,t)+(t.type==='urushi'?-2:0)-dragonMalice(t);
 const hit=(bomb?.pomBonus??0)+targetHit+(ssCheck?0:doeCorrosion(u))+(mods.includes('focus')?charge:0)+checkBonus+F(hitStat/(has(u,'視覚異常')?2:1))+hitEvadeSupport(u)+reactionBonus(u)+(mods.includes('aim3')?3:0);
 const footwork=t.type==='omerta'&&!t.upkeepFailed?5:0;
 const evade=(t.riseLeft>0&&!ssCheck?10:0)+footwork+(ssCheck?0:doeCorrosion(t))+opposedModifier(t)+brotherBonus(t,u)+F(evadeStat/(has(t,'視覚異常')?2:1))+hitEvadeSupport(t)+stanceEvade(t)+reactionBonus(t);
 const aimDice=(ssCheck?s.dice:(s.hitDice??s.dice))+(kind==='rocket'?3:0)+Number(kind==='snowball')
  +(mods.includes('pisces')?3:0)+(time<u.spiritUntil?2:0)+Number(mods.includes('killer'))+Number(kind==='forcePunch')
  +shura(u)+charismaDice(u)+checkBonusDice(u)+Number(equipped(u,'hitDie'))+sisterDice(u,t)+Number(!ssCheck&&hasJustCause(u,t));
 const dodgeDice=Number(fleeBonus&&!ssCheck)+(ssCheck?ts.dice:(ts.evadeDice??ts.dice))+featherDice(t)+(time<t.spiritUntil?2:0)+(t.type==='courier'?2:0)
  +shura(t)+charismaDice(t)+checkBonusDice(t)+Number(equipped(t,'evadeDie'))+sisterDice(t,u);
 return {hit,targetHit,evade,aimDice,dodgeDice,outlaw,hidden};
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
 const fixedAim=dragonGamble(u),fixedEvade=dragonGamble(t);
 const galeReady=!fixedAim&&!fixedEvade&&u.side!==t.side&&t.galeUses>0;
 const gap=(aimDice,aimCon,dodgeDice,dodgeCon)=>{
  const gale=galeReady&&F((hit+aimCon)/memory)-falloff>=20;
  const a=checkDice(u,aim+aimDice)+(base.outlaw?3:0);
  const b=checkDice(t,dodge+dodgeDice)-Number(gale);
  const fixed=evade+dodgeCon+(gale?10:0);
  // ギャンブル1Dの期待値は、1～3で1D減算、4～6で追加クリティカル込みの5.25。
  const expectedHit=fixedAim?5*5.25:(hit+aimCon-readPenalty+3.5*a)/memory-falloff;
  const expectedEvade=fixedEvade?5*5.25:((kind==='counterRod'?F(fixed/2):fixed)+3.5*b)/hearing;
  return expectedHit-expectedEvade;
 };
 return {
  aim:(dice=0,con=0)=>gap(dice,con,0,0),
  evade:(dice=0,con=0)=>-gap(0,0,dice,con)
 };
}
// 着弾前に宣言する技は、狙った相手を基準に一度だけ判定する。
function castMargin(u,t,kind,from=u,castMods=[]){
 if(!t?.s||t.stun>0||isHeld(t))return ()=>-Infinity;
 const ss=attackProfile(u,kind)?.ss??false;
 const mods=studied(u,'殺人者')?[...castMods,'killer']:castMods;
 const base=opposedInputs(u,t,kind,mods,ss,0,t.type==='soboro'&&t.pp>=6);
 return expectedContest(u,t,kind,mods,ss,base,hitDistancePenalty(from,t)).aim;
}
function areaBoost(u,targets,kind,primary,from=u,mods=[]){
 const target=targets.includes(primary)&&primary?.s?primary:targets.find(v=>v.s&&v.hp>0&&v.side!==u.side);
 return target?boost(u,'命中',castMargin(u,target,kind,from,mods)):0;
}
// 見送りも記録し、各対象の攻撃処理では再抽選しない。
function castBoostMods(u,primary,kind,targets=[primary],mods=[]){
 const level=areaBoost(u,targets,kind,primary,u,mods);
 return [...mods,'areaCast',...Array(level).fill('areaAim')];
}

// 同じ習得表を戦闘と図鑑で使う。Lv1＋Lv2はまとめてLv3として1回だけ支払う。
const dualBoost=['meta','viznar','salt','taroman','yagi','cherry','waku','saki','richter','seer','jiro','aaron',
 'meika','badassElectroRat','ia','pj','jill'];
const boostBoth=[1,2,3],boostOne=[1],boostTwo=[2],boostThree=[3],noBoost=[];
function boostLevels(u,check){
 const aim=check==='命中';
 if(dualBoost.includes(u.type))return boostBoth;
 if(['luster','ham','hamcel','gaston'].includes(u.type))return aim?boostBoth:noBoost;
 if(['ushiro','hayato'].includes(u.type))return aim?noBoost:boostBoth;
 if(['enforcer','courier'].includes(u.type))return aim?boostOne:noBoost;
 if(['marina','ippon','beckoningCat','soboro'].includes(u.type))return aim?noBoost:boostOne;
 if(u.type==='carol')return aim?noBoost:boostTwo;
 if(u.type==='hakurato')return aim?boostThree:noBoost;
 if(['mohawk','officer','zeed','electroRat','grigori','neko','frontMember','sister','sisterDiary'].includes(u.type)||isApostle(u))return boostOne;
 return noBoost;
}
function showBoostLevels(u,add){
 for(const check of ['命中','回避']){
  const levels=boostLevels(u,check);
  for(const level of levels){
   if(level===3&&levels.length>1)continue;
   const combined=level===2&&levels.includes(1)?'。Lv1との併用でLv3（＋3D6）':'';
   const area=u.type==='pj'&&check==='命中'&&level===2?'。“ねこ”の揺り籠は全対象のSS判定に適用':'';
   add(check+'ブーストLv'+level,check+'＋'+level+'D6'+combined+area,{pp:level*3,cost:combined?'併用時 '+ppCost(u,9)+'PP相当':null});
  }
 }
}
function moraleRate(u,rate){
 const m=battleMorale[u.side];
 return Math.min(1,rate*(m ? .5+moralePercent(m)/100 : 1));
}
// 士気50％時の共通宣言率。逆転できないときも期待値差−5までは粘る。
function contestRate(before,after){
 if(after< -5||after<=before)return 0;
 if(before>=12)return .02;
 if(before>=6)return .08;
 if(before>=3)return .20;
 if(before>=0)return .50;
 return after>=0?.80:.35;
}
function rollBoostLevel(u,levels,estimate){
 if(!levels.length)return 0;
 const before=estimate(),choices=[];
 let best=before;
 for(const level of levels){
  if(!canPayAE(u,3*level))continue;
  const after=estimate(level);
  // 予見などでダイスが増えない場合や、安いレベルと同じ結果になる場合は除外。
  if(after< -5||after<=best)continue;
  best=after;
  choices.push({level,after});
 }
 if(!choices.length)return 0;
 const preferred=choices.find(c=>c.after>0||(c.after===0&&emperor(u)))??choices.at(-1);
 const chance=moraleRate(u,contestRate(before,preferred.after));
 // 宣言とレベルを乱数1回で決める。最小の逆転Lv、隣のLv、2つ離れたLvの重みは7:2:1。
 let total=0;
 for(const choice of choices){
  choice.weight=[7,2,1][Math.abs(choice.level-preferred.level)];
  total+=choice.weight;
 }
 const draw=rng();
 if(draw>=chance)return 0;
 let point=draw/chance*total;
 for(const choice of choices)if((point-=choice.weight)<0)return choice.level;
 return preferred.level;
}
function boost(u,check,estimate){
 if(dragonGamble(u))return 0;
 const level=rollBoostLevel(u,boostLevels(u,check),estimate);
 if(!level||!declareAE(u,check+'ブーストLv'+level,level*3))return 0;
 if(has(u,'言語異常')&&odd()){log(team(u)+' 言語異常：AE不発');return 0}
 return level;
}
function contestCon(u,check,level,estimate){
 if(dragonGamble(u))return false;
 const rate=contestRate(estimate(),estimate(0,level));
 return declareAE(u,check+'コンセLv'+level,level,moraleRate(u,rate));
}

// 味方のエールは従来の基本率と優劣補正を使う。
function aeChance(u,rate,edge){
 if(edge==null)return rate;
 const odds=edge>=12 ? .1 : edge>=6 ? .5 : edge<=-12 ? 2 : edge<=-6 ? 1.5 : 1;
 return moraleRate(u,rate*odds);
}
function rollAE(u,rate,estimate,dice,fixed=0){
 if(estimate&&dice!=null&&estimate(dice,fixed)< -5)return false;
 const p=aeChance(u,rate,estimate?.());
 return p>=1||p>0&&rng()<p;
}

// ダメージ系は通常のダメージ計算に補正を足した場合と比較する。
// 攻撃側は命中前の平均威力、防御側は被弾時点で確定した威力＋未ロール分の期待値。
function damageConRate(hp,before,after,defending){
 if(defending?after>=before:after<=before)return 0;
 if((before>=hp)!==(after>=hp))return .90;
 return before>=hp?.08:.35;
}
function attackCon(u,t,kind,ability,charge,mods,level,cost){
 if(!t.s||t.hp<=0||u.hp<=0)return false;
 // 既に有効な防御補正を見込む。反応スキルを発動したり、回数を減らしたりしない。
 const armor=t.upkeepFailed?0:t.type==='luster'?10:t.type==='hamcel'?5:t.type==='totori'?9:0;
 const guard=t.s.def+defBuff(t)+raiderGuard(t)-nekoPenalty(t)+enhancement(t)+armor+(t.defenseRiseUses>0?5:0);
 const reduction=t.type==='totori'&&!t.upkeepFailed?6:0;
 const power=attackPower(u,t,ability,kind,charge,mods,true);
 const expected=raw=>Math.max(0,Math.max(1,raw-guard)-reduction);
 const before=expected(power);
 const after=expected(power+(has(u,'身体異常')?level/2:level));
 const rate=damageConRate(t.hp,before,after,false);
 return declareAE(u,(level===10?'攻撃力':'ダメージ')+'コンセLv'+level,cost,moraleRate(u,rate));
}
function canPayAE(u,cost){
 const price=ppCost(u,cost),m=battleMorale[u.side];
 return (m&&m.points+1e-9>=price)||u.pp>=price||creationAvailable(u,price);
}
// スキルの activationReady / spendPP からは呼ばない。士気が不足する場合のみ
// 宣言全額をPPで支払う。士気払いでも実費分の暴走は発生する。PP残量・消費累計は変えない。
function declareAE(u,label,cost,rate=1,estimate,dice,fixed){
 if(!rollAE(u,rate,estimate,dice,fixed))return false;
 const m=battleMorale[u.side],price=ppCost(u,cost);
 let paid='';
 if(price>0&&m&&m.points+1e-9>=price){
  if(m.fixedPercent==null)m.points=Math.max(0,m.points-price);
  rage(u,price);
  paid=m.fixedPercent!=null?'（士気固定）':'（士気−'+Number((price/m.size).toFixed(2))+'％）';
 }else if(price>0){
  if(!activationReady(u,cost))return false;
  spendPP(u,cost);
  paid='（PP'+price+'消費）';
 }
 if(label)log(team(u)+' '+label+paid);
 return true;
}
