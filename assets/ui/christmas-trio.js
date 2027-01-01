// カイルが所有・編成の1枠を使う。戦闘中は3人が別々に手番を持つ。
const trioLightInterval=15,trioBattleStars=3;
const christmasTrio=[
 ['kyle','カイル'],
 ['tony','トニー'],
 ['rain','レイン']
].map(([type,name])=>({
 name,type,category:'pc',companionOnly:type!=='kyle',normal:true,
 p:[5,2,10,6,12,10,2],atk:[4,0],power:[4,0],range:3,srange:6,
 skill:'none',cost:0,rage:20,spec:3,accuracy:9
}));
const trioArt=Object.fromEntries(christmasTrio.map(({type})=>{
 const sheet=new Image();
 sheet.src='assets/images/sprites/'+type+'.webp?v=2';
 return [type,sheet];
}));
function isTrio(u){return u?.type==='kyle'||u?.type==='tony'||u?.type==='rain'}
function recoveryType(u){return u.type==='taroman'||u.type==='pj'||isTrio(u)}

// Leave room for antlers, nameplates and the other member's feet at deployment.
function trioPosition(kyle,j){
 const back=kyle.side?1.1:-1.1,flank=j?1.25:-1.25;
 for(const dy of [flank,-flank,0])for(const dx of [back,-back]){
  const p={x:kyle.x+dx,y:kyle.y+dy};
  if(inDeployment(p,kyle.side)&&iaExitFree(null,p)&&clearFooting(kyle,p))return p;
 }
 return winterPosition(kyle,j);
}

function startChristmasTrio(cfg){
 for(const kyle of units.filter(u=>u.type==='kyle')){
  const teamState={id:kyle.id,nextLight:trioLightInterval,grenadesLeft:2,factorD:kyle.factorD,reviveUsed:false};
  const members=[kyle];
  for(const [j,template] of christmasTrio.slice(1).entries()){
   const ally=battleUnit({...template,...trioPosition(kyle,j),side:kyle.side,tactic:kyle.tactic,id:nextId++},cfg);
   units.push(ally);
   members.push(ally);
   registerMoraleCost(ally);
  }
  for(const member of members){
   member.trio=teamState;
   // Existing attack, burst and settlement code all use these properties on the actor.
   // Keep the single balance on the group even after the roster owner is down.
   for(const key of ['grenadesLeft','factorD','reviveUsed']){
    Object.defineProperty(member,key,{enumerable:true,configurable:true,
     get(){return teamState[key]},set(value){teamState[key]=value}});
   }
  }
  log(team(kyle)+' 我らが望むはただ一つ：トニーとレインが参戦');
 }
}

function lightPosition(source){
 for(let i=0;i<60;i++){
  const p={x:rng()*11,y:rng()*5};
  clampPosition(p);
  if(iaExitFree(null,p))return p;
 }
 return winterPosition(source,0);
}

function tickChristmasLight(){
 for(const member of units){
  const group=member.trio;
  if(!group||time+1e-8<group.nextLight)continue;
  // Advance the shared clock even at capacity or with no survivors. No queued summons.
  group.nextLight+=trioLightInterval;
  const source=units.find(v=>v.trio===group&&v.hp>0);
  if(!source||units.filter(v=>v.lightOwner===group.id&&v.hp>0).length>=2)continue;
  const memberLook=chooseLook(units.filter(v=>v.side===source.side&&v.hp>0).map(v=>v.memberLook),memberVariants.apostle);
  const ally=summonedUnit({...templates[byKey.apostle],...lightPosition(source),side:source.side,
   id:nextId++,lightOwner:group.id,memberLook},settings());
  units.push(ally);
  effects.push({x:ally.x,y:ally.y,winter:'snow',ttl:.65});
  popup(ally,'聖夜への灯火','#ffdc86');
  log(team(source)+' 聖夜への灯火：'+ally.name+'が参戦');
 }
}

function trioBlastCount(u,aim){
 return units.filter(v=>v.side!==u.side&&onBattlefield(v)&&distance(v,aim)<=2&&!attackWall(u,v)).length;
}

// Respect a focus order. Otherwise look for a group even if the nearest enemy is alone.
function trioGrenadeTarget(u,t,enemies){
 if(!u.grenadesLeft)return null;
 const focus=orderedEnemy(u,enemies);
 let best=null,count=1;
 for(const aim of focus?[focus]:enemies){
  if(!directlyTargetable(aim)||distance(u,aim)>u.srange||attackWall(u,aim))continue;
  const n=trioBlastCount(u,aim);
  if(n>count||n===count&&best&&aim===t){best=aim;count=n}
 }
 return best;
}

const trioTerritory=3,trioYellChance=.2,traderCost=2;

// Each overlapping territory rolls once. Only the selected speaker pays PP.
function trioYell(target,check,estimate){
 if(isTrio(target)||target.hp<=0)return 0;
 let offers;
 for(const ally of units){
  if(!ally.trio||ally.side!==target.side||!onBattlefield(ally)||ally.holdLink||ally.eruptionFlight||ally.stun>0)continue;
  if(distance(ally,target)>trioTerritory||!rollAE(ally,trioYellChance,estimate,2))continue;
  offers??=new Map();
  if(!offers.has(ally.trio))offers.set(ally.trio,[]);
  offers.get(ally.trio).push(ally);
 }
 if(!offers)return 0;
 let bonus=0;
 for(const candidates of offers.values()){
  const ready=candidates.filter(v=>canPayAE(v,traderCost));
  const pool=ready.length?ready:candidates;
  const speaker=pool.length===1?pool[0]:pick(pool);
  if(!declareAE(speaker,check+'エール → '+target.name,traderCost))continue;
  if(speaker.hp<=0||has(speaker,'言語異常')&&odd())continue;
  bonus+=2;
  popup(speaker,check+'エール','#ffdf85',110);
  log(team(target)+' '+check+'＋2D6');
 }
 return bonus;
}

function trioSheet(u,section,addAction){
 addAction('武器攻撃','射程'+u.range+' ／ 拳銃で敵1体を攻撃する。威力4D6＋0。');
 addAction('手榴弾','射程6・半径2 ／ 消費なし。威力5D6、通常命中時は半減。敵を2体以上巻き込めるときに優先する。3人で残り'+(u.trio?.grenadesLeft??2)+'回。');
 section('パッシブ能力');
 addAction('我らが望むはただ一つ','カイルの出撃時にトニーとレインが参戦。バトル中、この3人は★'+trioBattleStars+'ユニットとして扱う。3人でスキルと使用回数を共有し、1人でも生存していれば効果が続く。');
 addAction('聖夜への灯火',trioLightInterval+'秒ごとに戦場のどこかに【クリスマスの使徒・少数派】を1体召喚する。この効果で同時に生存できるのは2体まで。');
 section('SPE／カルマ');
 addAction('絆','加入時に因子＋3Rd、持ち越し上限＋3Rd。3人で因子を共有し、エールの補正量が＋1D6される。');
 addAction('奉仕者【トレーダー】','加入時に因子＋2Rd、持ち越し上限＋2Rd。エールの消費が2PPになる。');
 section('汎用AE');
 addAction('命中エール／回避エール','2PP ／ 3人以外の味方が命中・回避判定を行うとき、距離3以内のメンバーがそれぞれ20％で判定。成功した1人が＋2D6（絆込み）。');
}

// Two steps span 1.28 field units. Start with the supporting foot under the hip.
function trioWalkFrame(travel){
 return (2+Math.floor(travel/.16+1e-6))%8;
}
function trioBattleWalk(u,clip){
 // Record travel only in the visual clip. Waiting or redrawing a paused game adds no steps.
 clip.travel=(clip.travel??0)+Math.hypot(u.x-(clip.x??u.x),u.y-(clip.y??u.y));
 clip.x=u.x;clip.y=u.y;
 return trioWalkFrame(clip.travel);
}
function trioDownFrame(age){
 return Math.min(4,Math.floor(Math.max(0,age)/.08+1e-6));
}
function drawTrioPose(c,sheet,pose,index){
 // 0–7 walk, 8–11 fire, 12–15 throw, 16 idle, 17 hit, 18–22 forward collapse.
 let n=16;
 if(pose==='hit')n=17;
 else if(pose==='down')n=18+index;
 else if(index!==gridIdle){
  if(pose==='walk')n=index;
  else if(pose==='attack')n=4+index;
  else if(pose==='throw')n=8+index;
 }
 c.drawImage(sheet,n%4*384,Math.floor(n/4)*336,384,336,-60,-100,120,105);
}
