const minaArt=new Image();
minaArt.src='assets/images/sprites/mina.png';
const minaImmatureArt=new Image();
minaImmatureArt.src='assets/images/sprites/minaImmature.webp';
const minaMoves={
 nervous:{name:'神経質（ナーバス）',cost:9,area:true},
 nerveArea:{name:'神経圧迫/全区域破壊',cost:5,area:true},
 nerveBreak:{name:'神経圧迫/破壊',cost:2,area:false}
};
function minaSheet(u,section,addAction){
 const info=['PPが14以上なら使用。周囲の敵に4D6。この攻撃に限り、回避−3と抵抗−3を各2回、対象にランダムに割り振る。','PPが13以下のときに優先。着弾地点周辺の敵に4D6。','他の技を使えないとき、敵1体に4D6。'];
 Object.values(minaMoves).forEach(({name,cost,area},i)=>addAction(name,info[i],{pp:cost,range:6,radius:area?2:null}));
 section('パッシブ能力');
 addAction('神経増大/開放','開戦から2R、最も近い味方1体の戦闘判定＋2、自身のスペック＋2',{pp:5});
 addAction('並列思考/精神統一','範囲内の敵が1体なら半減を無効化し、その判定のみ命中と攻撃力にスペックを加算');
 addAction('未熟',u.immatureOff?'無効化済み':'命中・回避＋6 ／ 攻撃ごとに1D6÷2の反動。反動後30％で戦闘終了まで無効化');
 section('SPE／カルマ');
 addAction('熟練','消費PPを1軽減');
 addAction('無血開城','自身の暴走率が60％を超えると味方全員の暴走率を3D6回復 ／ 残り'+(u.bloodlessUsed?0:1)+'回');
}
function minaSpec(u){return u.spec+(time<u.openUntil?2:0)}
function startMina(u){
 if(u.hp<=0||!activationReady(u,5))return;
 spendPP(u,5);
 const ally=nearest(u,units.filter(v=>v!==u&&v.side===u.side&&v.hp>0));
 u.openUntil=time+2*roundSeconds;
 if(ally){ally.nerveUntil=u.openUntil;popup(ally,'戦闘判定＋2','#eec2ff')}
 log(team(u)+' 神経増大/開放：スペック＋2'+(ally?' ／ '+ally.name+' 戦闘判定＋2':''));
}
function bloodless(u){
 if(u.bloodlessUsed||u.hp<=0||u.rageNow<=60||!(u.type==='mina'||studied(u,'無血開城')))return;
 u.bloodlessUsed=true;
 const amount=damage([3,0]);
 for(const v of units){
  if(v.side!==u.side||v.hp<=0||hasFixedRage(v))continue;
  v.rageNow=Math.max(0,v.rageNow-amount);
  v.symptoms=v.symptoms.filter(name=>v.rageNow>=(v.symptomLevels?.[name]||90));
  popup(v,'無血開城 −'+amount+'%','#ccedff');
 }
 log(team(u)+' 無血開城：味方全員の暴走率−'+amount+'%');
}
function minaTurn(u,t,enemies,dt){
 if(!actionReady(u)||distance(u,t)>u.srange){steer(u,t,u.srange,enemies,dt);return}
 beginAction(u);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  if(activationReady(u,2))minaCast(u,t,enemies);
  else passForPP(u);
 }
 burnAfterAction(u);
}
function minaCast(u,t,enemies){
 const kind=u.pp>13?'nervous':u.pp>=ppCost(u,5)?'nerveArea':'nerveBreak';
 const move=minaMoves[kind];
 spendPP(u,move.cost);
 if(u.hp<=0||has(u,'能力異常')&&odd())return;
 const targets=[t];
 if(move.area)for(const v of withMonument(enemies,()=>true)){
  if(v.id!==t.id&&v.hp>0&&!v.ambush&&distance(v,t)<=2)targets.push(v);
 }
 const focus=move.area&&targets.length===1;
 const bonus=focus?minaSpec(u):0;
 const rolls=targets.map(()=>focus?['focus']:[]);
 if(kind==='nervous'){
  for(const mod of ['nerveEvade','nerveRes'])for(let n=0;n<2;n++)pick(rolls).push(mod);
 }
 // 反動後の無効化抽選で、今回の攻撃モーションまで切り替わらないようにする。
 const immature=!u.immatureOff;
 u.weaponPose=immature?'immature':kind;
 beginAttackPose(u,t,kind);u.intent=move.name;
 if(move.area)effects.push({nervePulse:true,x:t.x,y:t.y,ttl:.55});
 if(focus)popup(u,'精神統一＋'+bonus,'#f3aaff');
 const strike=move.area?prepareAreaAttack(u,true,kind,{charge:bonus,center:t}):(v,mods)=>attack(u,v,true,kind,bonus,false,mods);
 for(const [i,v] of targets.entries()){
  if(u.hp<=0)return;
  if(v.hp>0)strike(v,rolls[i]);
 }
 if(immature&&u.hp>0){
  const recoil=Math.ceil(die()/2);
  takeRecoil(u,recoil);
  if(rng()<.3)u.immatureOff=true;
  log(team(u)+' 未熟：反動'+recoil+(u.immatureOff?' ／ 未熟を無効化':''));
 }
}
function drawNervePulse(c,p,age){
 const f=Math.min(1,Math.max(0,age/.55));
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale*.55);
 c.globalAlpha*=1-f;
 for(let i=0;i<3;i++){
  const radius=150*Math.min(1,Math.max(0,f*2-i*.2));
  c.beginPath();c.arc(0,0,radius,0,2*Math.PI);
  c.strokeStyle=['#af65ff','#efbcff','#ffffff'][i];c.lineWidth=5-i;c.stroke();
 }
 c.restore();
}
// 通常シートの12コマに続けて、未熟の溜めと解放を長めに見せる。
const minaImmatureStart=12;
function minaImmatureFrame(phase){
 if(phase>=1)return gridIdle;
 if(!minaImmatureArt.naturalWidth)return soboroFrame('attack',Math.max(0,phase)*attackPoseSeconds);
 return minaImmatureStart+(phase<.12?0:phase<.26?1:phase<.50?2:phase<.71?3:phase<.87?4:5);
}
function drawMina(c,i){
 if(i>=minaImmatureStart){
  const frame=i-minaImmatureStart,row=F(frame/3),col=frame%3;
  // 靴底を原点に揃え、原画の上下段で異なる縮尺を補正する。
  const scale=row ? .179 : .19,pivot=[289,754,1226,305,757,1240][frame];
  c.drawImage(minaImmatureArt,col*512,row*512,512,512,
   (col*512-pivot)*scale,-(row?492:470)*scale,512*scale,512*scale);
  return;
 }
 if(!minaArt.naturalWidth)return;
 const row=F(i/4),col=i%4,edges=[0,350,710,1054,1448];
 const top=[0,340,710][row],bottom=[340,710,1086][row];
 const pivot=[197,544,895,1240,175,530,865,1242,180,515,862,1240][i];
 const scale=.27;
 c.drawImage(minaArt,edges[col],top,edges[col+1]-edges[col],bottom-top,
  (edges[col]-pivot)*scale,(top-[324,695,1050][row])*scale,(edges[col+1]-edges[col])*scale,(bottom-top)*scale);
}
