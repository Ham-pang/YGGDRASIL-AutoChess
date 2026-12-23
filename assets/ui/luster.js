// ラスター
const lusterTemplate={
 name:'ラスター',type:'luster',category:'pc',squad:'LUNA隊',
 p:[8,6,4,8,12,1,8],atk:[4,2],power:[4,2],range:1,srange:6,skill:'none',
 cost:1,rage:32,spec:3,accuracy:10
};
const superStrikeArc=2*Math.PI/3;
const flurryPower=[3,0];
const flurryName='バラバラに引き裂いてやろうか？';
const lusterFlurryAtlas=new Image();
lusterFlurryAtlas.src='assets/images/sprites/luster-flurry.webp';
// Seconds from the start, blade tip (right-facing, feet at 0,0) and
// visor glint (in the left-facing source cel). Hold the wind-ups, zip through each cut.
const flurryCels=[
 [0,25,-86,-13,-228], [.04,-29,-88,-20,-202], [.09,-39,-82,7,-207], [.15,36,-97,-33,-191],
 [.19,70,-57,-64,-180], [.23,68,-4,-92,-152], [.27,32,-4,-71,-149], [.32,44,-11,-56,-175],
 [.36,64,-62,-52,-190], [.40,55,-86,-39,-198], [.44,33,-94,3,-191], [.50,-45,-39,-63,-166],
 [.55,-26,-41,-56,-176], [.59,68,-51,-68,-155], [.635,64,-3,-80,-157], [.775,28,-85,-10,-228]
];
const flurryDuration=.85,slashLifetime=.24;
const flurryBursts=[
 // First active cel, direction of travel, blade tilt, mirrored sprite, optional downward offset.
 [3, 53,-12, .25,false,45],
 [7, 36,-40,-.18,false],
 [12,47,10,.63,false]
];
// Each group of three slash sprites corresponds to one contact with the blade.
const flurryImpacts=flurryBursts.map(([cel])=>flurryCels[cel+1][0]);
const slashSpacing=.055,slashLead=.04;
const flurryEffectDuration=flurryCels[flurryBursts.at(-1)[0]][0]-slashLead+2*slashSpacing+slashLifetime;
function flurryFrame(age){
 // Bring the blade up from the last low cut before standing fully upright.
 if(age>=.69&&age<.775)return age<.73?7:9;
 for(let i=1;i<flurryCels.length;i++)if(age+1e-8<flurryCels[i][0])return i-1;
 return flurryCels.length-1;
}
function drawFlurryCel(c,index){
 c.save();c.scale(-.35,.35);
 c.drawImage(lusterFlurryAtlas,index%4*448,Math.floor(index/4)*336,448,336,-232,-320,448,336);
 const [,,,x,y]=flurryCels[index];
 c.translate(x,y);c.rotate(-.45);
 c.fillStyle='#9d38ff';c.fillRect(-4,-2,8,4);
 c.fillStyle='#e4beff';c.fillRect(-2,-1,3,2);
 c.restore();
}
// Three staggered slash sprites per swing. Battle and guide sample the same nine particles.
function drawFlurry(c,age,tx,ty){
 for(const [cel,dx,dy,tilt,flip,drop=0] of flurryBursts){
  const [start,bladeX,bladeY]=flurryCels[cel];
  const y0=bladeY+drop,x0=Math.max(30,bladeX); // On the backswing the tip is behind the helmet.
  // Project the opening cuts forward from chest level even if the target is directly above.
  const opening=cel===flurryBursts[0][0];
  const travelX=(opening?Math.max(62,tx):tx)-x0+dx;
  const travelY=(opening?Math.max(-9,Math.min(9,ty-y0)):ty-y0)+dy;
  for(let i=0;i<3;i++){
   const f=(age-start+slashLead-i*slashSpacing)/slashLifetime;
   if(f<0||f>=1)continue;
   const spread=i-1;
   const x=x0+travelX*f-spread*dy*.32;
   const y=y0+travelY*f+spread*dx*(opening ? .16 : .44);
   battleSprites.paint(c,'slash',f,x,y,i===1?80:63,flip,tilt+spread*(opening ? .12 : .32));
  }
 }
}
function drawBattleFlurry(c,e){
 const a=projectUnit(e.actor),b=project(e.x,e.y);
 c.save();c.translate(a.x,a.y);c.scale(e.face*a.scale,a.scale);
 drawFlurry(c,motionTime()-e.at,(b.x-a.x)*e.face/a.scale,(b.y-42*b.scale-a.y)/a.scale);
 c.restore();
}
function previewFlurry(c,unit,local){
 const age=local*.57;
 c.save();c.translate(119,292);c.scale(2,2);
 drawMohawk(c,unit,'attack',age,flurryFrame(age));
 drawFlurry(c,age,70,-51);
 c.restore();
}
function lusterSheet(u,live,section,addAction){
 addAction('カオスドライブレード','PP1 ／ 射程1・接触 ／ 4D6＋2の能力攻撃。この技で召喚体以外の敵を撃破すると、次の3つから等確率で1つ発動。強化はバトル終了まで累積する。');
 addAction('混沌の騎士','命中判定かダメージ判定のどちらかに＋9（各50％）'+(live?' ／ 現在 命中＋'+(u.chaosHit||0)+'・ダメージ＋'+(u.chaosDamage||0):''));
 addAction('開闢の騎士','行動値＋9'+(live?' ／ 現在＋'+(u.dawnSpeed||0):''));
 addAction('宵闇の騎士','自身から半径6以内の敵1体をランダムに選び、9ダメージ。');
 addAction(flurryName,'PP4 ／ 射程1・接触 ／ 威力3D6＋0の連続斬りで同じ敵を3回攻撃。各段で命中と回避を判定し、命中した段ごとにダメージを判定する。各種補正は毎回有効。撃破時の効果はカオスドライブレードと共通。勇猛時は使わない。');
 addAction('超戦士の一撃','PP5 ／ 射程6・扇状120° ／ 暴走率90％以上で解禁。大きく振りかぶり、振り下ろした時に扇の中にいる敵を威力10D6で攻撃。敵を2体以上巻き込めるか、ボスを狙える場合に優先する。戦闘中1回。'+(live&&u.superStrikeUsed?'（使用済み）':''));
 section('パッシブ能力');
 addAction('体は闘争を求める','1秒ごとにPPを1回復。');
 addAction('最強の盾','9点以下のダメージをすべて無効にする。貫通攻撃の防御無視を無効にする。');
 addAction('カオス・マテリアル','PP5 ／ 物理攻撃の被弾時、その攻撃に対して防御＋10。');
 addAction('騎士連盟 DARK リーダー','（このスキルは失われている）');
 section('SPE／カルマ');
 addAction('防衛本能','状態異常の付与を防ぐ。残り'+(live?u.guards:2)+'回。');
 addAction('勇猛','行動待ちの間は歩いて接近する。カオスドライブレードの手番に距離が1を超えていれば、敵の懐まで高速で突進する。');
 section('汎用AE');
 addAction('命中ブーストLv1','PP3 ／ 25％で命中＋1D6。');
 addAction('命中ブーストLv2','PP6 ／ 独立に25％で命中＋2D6。同時発動時はLv3。');
 addAction('カバーリング','PP1 ／ 距離3以内の味方への物理攻撃・オープン・セサミを命中時に80％で肩代わりする。');
}
function lusterMaterial(u){
 if(!activationReady(u,5))return 0;
 spendPP(u,5);
 if(u.hp<=0)return 0;
 u.shieldUntil=time+.26;
 log(team(u)+' カオス・マテリアル（PP5消費）：防御＋10');
 return 10;
}
function lusterReward(u){
 const knight=pick(['混沌の騎士','開闢の騎士','宵闇の騎士']);
 let detail;
 if(knight==='宵闇の騎士'){
  const pool=units.filter(v=>v.hp>0&&v.side!==u.side&&!v.ambush&&distance(u,v)<=6);
  if(pool.length){
   const v=pick(pool);
   battleFlash(v,'slash',105,.34,34,v.x<u.x);
   const amount=hurt(v,9,{source:u,attackKind:'twilight'});
   u.dealt+=amount;
   detail=v.name+'に'+amount+'ダメージ';
  }else detail='射程内に敵がいない';
 }else{
  const key=knight==='開闢の騎士'?'dawnSpeed':rng()<.5?'chaosHit':'chaosDamage';
  u[key]=(u[key]||0)+9;
  detail=({chaosHit:'命中',chaosDamage:'ダメージ',dawnSpeed:'行動値'})[key]+'＋9（累計＋'+u[key]+'）';
 }
 log(team(u)+' '+knight+'：'+detail);
 popup(u,knight,'#ffe583',118);
}
function canSuperStrike(u){
 return !u.superStrikeUsed&&u.rageNow>=90&&(u.pp>=5||creationAvailable(u,5));
}
function lusterFan(u,enemies){
 if(!canSuperStrike(u))return null;
 const near=enemies.filter(v=>distance(u,v)<=u.srange);
 const focus=orderedEnemy(u,enemies);
 if(focus&&!near.includes(focus))return null;
 const fan=fanTargets(u,near,superStrikeArc,focus);
 if(fan.length>=2)return fan;
 const boss=near.find(v=>unitCategory(v)==='boss'&&(!focus||v===focus));
 return boss?[boss]:null;
}
function lusterCast(u,cost,kind){
 if(!ensurePP(u,cost)){passForPP(u);return false}
 spendPP(u,cost);
 if(u.hp<=0)return false;
 if(has(u,'能力異常')&&odd()){log(team(u)+' 能力異常：能力不発');return false}
 u.intent=kind==='superStrike'?'超戦士の一撃':kind==='flurry'?'連続斬り':'斬撃';
 u.weaponPose=kind;
 if(kind==='chaosBlade'||kind==='flurry')u.swingUntil=time+(kind==='flurry'?flurryDuration:.38);
 return true;
}
function lusterBlade(u,t,charging=false){
 const flurry=!charging&&(u.pp>=4||creationAvailable(u,4));
 const kind=flurry?'flurry':'chaosBlade';
 if(!lusterCast(u,flurry?4:u.cost,kind))return;
 u.facing=Math.sign(t.x-u.x)||u.facing;
 if(flurry){
  u.flurryAt=time;u.flurryFace=u.facing;
  u.flurryCast={targetId:t.id,step:0};
  effects.push({flurry:true,actor:u,x:t.x,y:t.y,face:u.facing,at:time,ttl:flurryEffectDuration});
  return;
 }
 attack(u,t,true,kind);
 if(u.hp>0)resonate(u,t);
}
function flurryLabel(u){
 return u.flurryCast?flurryName+'（'+u.flurryCast.step+'段目）':flurryName;
}
function advanceLusterFlurry(u){
 const cast=u.flurryCast;
 const t=units.find(v=>v.id===cast.targetId)||corpses.find(v=>v.id===cast.targetId);
 const interrupted=()=>u.hp<=0||u.holdLink||u.stun>0||!t||t.hp<=0||t.ambush||t.venomPending;
 // Lock the original opponent. Each cut rolls its own boosts, defenses and damage.
 while(!interrupted()&&cast.step<flurryImpacts.length){
  if(time-u.flurryAt+1e-8<flurryImpacts[cast.step])return;
  cast.step++;
  attack(u,decoyFor(t),true,'flurry');
 }
 u.flurryCast=null;
 if(!interrupted())resonate(u,t);
 burnAfterAction(u);
}
// Hold the backswing, then move the blade one cel per 50 ms tick to impact.
// The 180° overhead swing is visual. The hit sector remains 120°.
const lusterStrikeEnds=[.10,.20,.25,.45,.50,.55,.60,.65,.70,.75,.80,.95,1.15];
const lusterStrikeImpact=lusterStrikeEnds[10],lusterStrikeDuration=lusterStrikeEnds.at(-1);
function lusterStrike(u,fan){
 if(!canSuperStrike(u))return;
 if(!lusterCast(u,5,'superStrike')){burnAfterAction(u);return}
 u.superStrikeUsed=true;
 const angle=fanCenter(u,fan);
 u.facing=Math.sign(Math.cos(angle))||u.facing;
 u.superCast={at:time,angle,hit:false};
}
function advanceLusterStrike(u){
 const cast=u.superCast,age=time-cast.at+1e-8;
 if(!cast.hit&&age>=lusterStrikeImpact){
  cast.hit=true;
  const {angle}=cast;
  // Keep the aim set on the wind-up. Check range, cover and evasion on impact.
  const fan=units.filter(v=>v.side!==u.side&&v.hp>0&&!v.ambush).map(decoyFor)
   .filter(v=>distance(u,v)<=u.srange&&Math.cos(Math.atan2(v.y-u.y,v.x-u.x)-angle)>=Math.cos(superStrikeArc/2)-1e-9);
  sound.play('diamond');
  effects.push({superStrike:true,x:u.x,y:u.y,angle,facing:u.facing,range:u.srange,ttl:lusterWaveDuration});
  igniteSector(u,u.srange,superStrikeArc,angle);
  const targets=areaTargets(u,fan,true,'superStrike');
  const mods=Array(targets.length?boost(u,'命中'):0).fill('areaAim');
  for(const v of targets){
   if(u.hp<=0||u.stun>0)break;
   if(v.hp>0||v.ownerId!=null)attack(u,v,true,'superStrike',0,false,mods);
  }
  if(u.hp>0&&targets.length)resonate(u,targets[0]);
  burnAfterAction(u);
 }
 if(age<lusterStrikeDuration)return true;
 u.superCast=null;
 return false;
}

// Each strip has its own clock. Coordinates are relative to the boot anchor (224,366).
const lusterAtlas=new Image();
lusterAtlas.src='assets/images/sprites/luster.webp?v=4';
const lusterEyes=[
 [-11,-241],[-13,-233],[-13,-237],[-13,-235],[-13,-234],[-13,-235],[-13,-233],[-7,-225],
 [-42,-176],[-21,-208],[-51,-179],[-30,-185],[28,-224],[-60,-116],null,null,
 [-60,-170],[-62,-164],[-64,-164],[-62,-163],[-62,-166],[-61,-164],[-62,-164],[-62,-163]
];
// Left-facing 576 × 400 cels, ground pivot (320,380). The step is baked into the poses.
const lusterStrikeAtlas=new Image();
lusterStrikeAtlas.src='assets/images/sprites/luster-strike.webp';
// Eye and outer blade tip relative to the pivot.
const lusterSwing=[
 [-5,-228,-137,-121],
 [4,-224,-71,-242],
 [72,-210,168,-315],
 [69,-217,241,-210],
 [-2,-195,174,-312],
 [4,-199,37,-356],
 [-65,-201,-153,-324],
 [-85,-188,-235,-282],
 [-93,-173,-262,-223],
 [-92,-162,-265,-183],
 [-101,-153,-252,-45],
 [-137,-137,-267,-6],
 [-142,-108,-277,-14]
];
const lusterSlamReach=-lusterSwing[11][2]*.33;
function lusterStep(pose,age){
 const dash=pose==='charge';
 return Math.floor(Math.max(0,age)/(dash ? .05 : .15)+1e-6)%(dash?8:6);
}
function lusterStrikeFrame(age){
 const i=lusterStrikeEnds.findIndex(end=>age+1e-8<end);
 return i;
}
function drawLuster(c,u,pose,index){
 if(pose==='attack'&&u.weaponPose==='flurry'&&lusterFlurryAtlas.naturalWidth)return drawFlurryCel(c,index);
 const strike=pose==='attack'&&u.weaponPose==='superStrike'&&index>=0&&lusterStrikeAtlas.naturalWidth;
 let frame=0;
 if(pose==='down')frame=12+Math.min(2,Math.max(0,index-9));
 else if(pose==='hit')frame=12;
 else if(pose==='guard')frame=7;
 else if(index!==gridIdle){
  if(pose==='charge')frame=16+index;
  else if(pose==='walk')frame=1+index;
  else if(pose==='attack'&&index>=4&&index<=7)frame=4+index;
 }
 c.save();
 c.scale(-.33,.33);
 if(strike){
  if(index>=4&&index<=11)drawLusterArc(c,index);
  c.drawImage(lusterStrikeAtlas,index%7*576,F(index/7)*400,576,400,-320,-380,576,400);
 }else c.drawImage(lusterAtlas,(frame%8)*448,F(frame/8)*384,448,384,-224,-366,448,384);
 if(strike&&index===3){
  c.save();
  const progress=(u.superCast?time-u.superCast.at:(u.previewPhase??0)*lusterStrikeDuration)-lusterStrikeEnds[2];
  const glow=Math.min(1,Math.max(0,progress/(lusterStrikeEnds[3]-lusterStrikeEnds[2])));
  c.translate(lusterSwing[index][2],lusterSwing[index][3]);c.scale(.35+glow,.35+glow);
  c.fillStyle='#fffde0';c.shadowColor='#ffbe39';c.shadowBlur=10;
  c.beginPath();
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,r=i%2?4:22;
   c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.closePath();c.fill();c.restore();
 }
 // Keep the violet eye readable even at board scale. Its glint brightens at 90%.
 const eye=strike?lusterSwing[index]:lusterEyes[frame];
 if(eye){
  const [x,y]=eye;
  c.translate(x,y);c.rotate(frame===12?.2:-.46);
  c.shadowColor='#ba46ff';c.shadowBlur=u.rageNow>=90?5+2*Math.sin(time*8):1;
  c.fillStyle='#9630ed';c.fillRect(-3.5,-2,7,4);
  c.fillStyle='#efceff';c.fillRect(-2,-1.5,3,2);
 }
 c.restore();
}
// Trace a tapered ribbon through the sword tips. Both edges start at the
// same point and separate towards the moving blade, keeping the tail fine.
function drawLusterArc(c,index){
 const start=Math.max(3,index-4);
 function edge(i,width){
  const [,,x,y]=lusterSwing[i],k=width*(i-start)/(index-start);
  return [x*(1-k),y-(y+160)*k];
 }
 function stroke(a,b,dir,width){
  let [x,y]=edge(a,width);
  c.lineTo(x,y);
  for(let i=a+dir;i!==b+dir;i+=dir){
   const [tx,ty]=edge(i,width);
   c.quadraticCurveTo((x+tx)/2-dir*(ty-y)*.11,(y+ty)/2+dir*(tx-x)*.11,tx,ty);
   x=tx;y=ty;
  }
 }
 c.save();
 if(index===11)c.globalAlpha*=.55;
 for(const [outer,inner,color] of [
  [-.025,.23,'#ff952940'],[-.012,.135,'#ffb8259e'],
  [0,.062,'#ffed78'],[.004,.029,'#fffef5'],[.165,.18,'#ffcc54bf']
 ]){
  c.beginPath();stroke(start,index,1,outer);stroke(index,start,-1,inner);
  c.closePath();c.fillStyle=color;c.fill();
 }
 c.restore();
}
// Only the rising shockwave sprites are loaded. The old sheet is archived.
// Each cel is 256 x 224, registered on the ground at (110, 212).
const lusterWaveAtlas=new Image();
lusterWaveAtlas.src='assets/images/sprites/luster-wave.webp?v=2';
const lusterWaveDuration=1.06;
function drawSuperStrike(c,e,screen=project){
 const age=lusterWaveDuration-e.ttl;
 if(age<0||age>=lusterWaveDuration||!lusterWaveAtlas.naturalWidth)return;
 const tip=screen(e.x,e.y),travel=.52;
 tip.x+=lusterSlamReach*tip.scale*e.facing;
 const horizon=screen===project?project(0,-.9).y:0;
 function drawCel(phase,p,size,face){
  const frame=Math.floor(8*phase),k=size*p.scale;
  c.save();c.imageSmoothingEnabled=true;
  c.globalAlpha*=Math.min(1,(1-phase)*6);
  c.transform(k*face,0,0,k,p.x,p.y);
  c.drawImage(lusterWaveAtlas,frame*256,0,256,224,-110,-212,256,224);
  c.restore();
 }
 // The sword touches down ahead of the boots. The outer edge matches the hit sector.
 function point(side,r){
  const a=e.angle+side*superStrikeArc/2,d=r*e.range;
  const landing={x:e.x+d*Math.cos(a),y:e.y+d*Math.sin(a)};
  if(screen===project&&activeFloor()&&!inField(landing))return null;
  const p=screen(landing.x,landing.y);
  p.x+=lusterSlamReach*tip.scale*e.facing*(1-r);
  return p;
 }
 // The eruption spreads in a fan from the point of impact.
 const bursts=[];
 function erupt(side,r,size,delay,duration){
  const phase=(age-r*travel-delay)/duration;
  if(phase<0||phase>=1)return;
  const p=point(side,r);
  if(!p||p.y<horizon||p.y>610||p.x<-70||p.x>1270)return;
  bursts.push({p,phase,size,face:Math.sign(p.x-tip.x)||e.facing});
 }
 erupt(0,0,.68,0,.39);
 for(const sign of [-1,1]){
  erupt(sign*.41,.31,.58,sign*.023,.38);
  erupt(sign*.88,.51,.61,sign*.037,.4);
  erupt(sign*.58,.78,.75,-sign*.029,.48);
  erupt(sign*.93,.88,.67,sign*.012,.44);
  erupt(sign*.30,.88,.88,sign*.039,.51);
 }
 erupt(0,.53,.92,-.036,.44);
 erupt(0,.96,1.09,.005,.55);
 bursts.sort((a,b)=>a.p.y-b.p.y);
 for(const b of bursts)drawCel(b.phase,b.p,b.size,b.face);
}

function drawLusterStrikePreview(c,u,age){
 age*=(lusterStrikeImpact+lusterWaveDuration+.04)/1.8;
 u.previewPhase=age/lusterStrikeDuration;
 c.save();c.translate(128,218);c.scale(1.38,1.38);
 drawMohawk(c,u,'attack',age,lusterStrikeFrame(age));c.restore();
 const ttl=lusterWaveDuration-(age-lusterStrikeImpact);
 drawSuperStrike(c,{x:0,y:0,angle:0,facing:1,range:u.srange,ttl},
  (x,y)=>({x:128+lusterSlamReach*(1.38-.40)+22*x,y:218+17.8*y,scale:.40+y*.013}));
}
