'use strict';

const nikolausTemplate={
 name:'ニコラウス',type:'nikolaus',category:'boss',p:[13,14,18,20,4,14,6],
 atk:[6,0],unarmed:[1,1],power:[3,0],range:6,srange:4,skill:'none',rage:40,spec:12,accuracy:24
};
const snowGolemTemplate={
 name:'スノーゴーレム',type:'snowGolem',category:'summon',p:[0,0,0,0,0,0,0],
 atk:[3,8],power:[3,8],range:4,srange:4,skill:'none',rage:0,spec:12,accuracy:24
};
function winterUnit(u){return u.type==='nikolaus'||snowBody(u)}
function winterSheet(u,section,add){
 if(u.type==='snowGiant')return snowGiantSheet(section,add);
 if(u.type==='snowGolem'){
  add('雪投げ','雪玉を投げる。命中＋1D6、威力3D6＋8。',{pp:0,range:4});
  section('パッシブ能力');
  add('雪の身体','低温による状態異常を無効化し、低温ダメージを半減。高温ダメージは1.2倍。');
  return;
 }
 add('冬将軍','スノーゴーレムを1体召喚。自陣営が災いの箱を取った個数分、次の召喚から1回ずつスノージャイアントに変わる。',{pp:0});
 add('悪夢の贈り物','象撃ち銃でプレゼントを発射。武器攻撃6D6＋0。この攻撃への回避−16。',{pp:0,range:6});
 add(sleighLabel,'機械仕掛けのソリで戦場を横断する。走行中、周囲の敵に命中−'+sleighMistBase+'を5秒間付与。ニコラウスのHPが半分以下の間は、付与済みの霧も含めて命中−'+sleighMistBoosted+'。1回の走行につき各敵1回。再付与で時間を更新。',{pp:0,range:'自身',radius:sleighMistRadius});
 section('パッシブ能力');
 add('状態異常無効','瞬間免疫・異常耐性。状態異常を受けない。');
 section('SPE／カルマ');
 add('SPE／聖夜の奇跡','5秒ごとに災いの箱を出現させる。残っている箱は別の場所に転移する。');
 add('災いの箱','距離4以内のユニットは手動命令を優先しつつ箱に向かう。箱を出した陣営が取ると冬将軍を1回強化。敵が取ると敵陣営全員の各判定（ダメージを含む）が'+miracleRounds+'R（'+(miracleRounds*roundSeconds)+'秒）間＋24。再取得で時間を更新。');
 add('カルマ／暴君','10秒ごとにニコラウス派の★１ユニットを2体召喚。');
}

const winterArt={};
for(const key of ['nikolaus','snowGolem','snowGiant','snowGiantBroken','snowGiantEffects','calamityBox','nikolaus-sleigh','nikolaus-actions']){
 const image=new Image();
 image.src='assets/images/'+(key==='calamityBox'?'objects':'sprites')+'/'+key+'.webp'+(key==='snowGiant'?'?v=forms2':key==='nikolaus-actions'?'?v=weight5':key.startsWith('nikolaus')?'?v=shoulder4':'');
 winterArt[key]=image;
}

// A box belongs to the faction that created it, including in mirrored training battles.
const miracleRounds=1;
const calamityBoxes=new Map(),miracleExpiries=new Map(),giantCharges=new Map();
let nextBoxAt;
function resetWinter(){
 calamityBoxes.clear();
 miracleExpiries.clear();
 giantCharges.clear();
 nextBoxAt=roundSeconds;
}
function miracleBonus(u){
 return u&&time+1e-8<miracleExpiries.get(u.side)&&(state==='running'||state==='paused')?24:0;
}
function miracleStatus(){
 let text='';
 for(const [side,end] of miracleExpiries)if(miracleBonus({side}))
  text+='　'+(side?'赤':'青')+' 判定＋24（'+Math.ceil(end-time)+'秒）';
 return text;
}
function moveBox(side){
 const previous=calamityBoxes.get(side);
 const free=p=>[...calamityBoxes.values()].every(b=>distance(p,b)>=1);
 let pos;
 for(let i=0;i<48;i++){
  const p={x:rng()*11,y:rng()*5};
  clampPosition(p);
  if(free(p)&&iaExitFree(null,p)){pos=p;break}
 }
 if(!pos){
  const candidates=[];
  for(let x=0;x<=11;x++)for(let y=0;y<=5;y++){
   const p={x,y};clampPosition(p);
   if(free(p)&&!iceWalls.some(w=>Math.abs(w.x-p.x)<.4&&p.y>=w.lo-.4&&p.y<=w.hi+.4))candidates.push(p);
  }
  if(!candidates.length)return;
  pos=pick(candidates);
 }
 calamityBoxes.set(side,{...pos,boxSide:side});
 log('聖夜の奇跡：災いの箱が'+(previous?'転移':'出現'));
 effects.push({...pos,winter:'spark',ttl:.6});
}
function collectBox(){
 for(const [side,box] of calamityBoxes){
  const taker=nearest(box,units.filter(v=>v.hp>0&&!v.ambush&&!v.venomPending&&distance(v,box)<=.48&&clearFooting(v,box)&&!blockedWall(v,box)));
  if(!taker)continue;
  const boost=taker.side!==side;
  if(boost)miracleExpiries.set(taker.side,time+miracleRounds*roundSeconds);
  else giantCharges.set(side,(giantCharges.get(side)||0)+1);
  effects.push({...box,winter:'open',ttl:.72});
  calamityBoxes.delete(side);
  const label=boost?'災いの箱　判定＋24':'冬将軍強化 ×'+giantCharges.get(side);
  popup(taker,label,boost?'#ffe090':'#9deaff',124);
  log(team(taker)+' 災いの箱を取得　'+(boost?'陣営全員の判定＋24（'+miracleRounds+'R）':'スノージャイアント召喚 残り'+giantCharges.get(side)+'回'));
 }
}
function wantedBox(u){
 if(u.order||!calamityBoxes.size)return;
 return nearest(u,[...calamityBoxes.values()].filter(b=>distance(u,b)<=4));
}
function wantsBox(u){return !!wantedBox(u)}
function pursueBox(u,dt){
 const box=wantedBox(u);
 if(!box)return false;
 steer(u,box,0,[],dt);
 u.intent='災いの箱へ';
 return true;
}
function winterTick(){
 if(time+1e-8>=nextBoxAt){
  nextBoxAt+=roundSeconds;
  const sides=new Set(units.filter(v=>v.type==='nikolaus'&&v.hp>0).map(v=>v.side));
  for(const side of sides)moveBox(side);
 }
 collectBox();
 tickSnowWorld();
 for(const boss of units){
  if(boss.type!=='nikolaus'||boss.hp<=0)continue;
  boss.tyrantAt??=10;
  if(time+1e-8>=boss.tyrantAt){
   boss.tyrantAt+=10;
   summonWinter(boss,true);
  }
 }
}
function winterPosition(u,j){
 const base=(u.facing||(u.side?-1:1))<0?Math.PI:0;
 for(const radius of [1,1.65,2.3])for(let n=0;n<10;n++){
  const a=base+(j?1:-1)*(.57+n*Math.PI/5);
  const p={x:u.x+radius*Math.cos(a),y:u.y+radius*Math.sin(a)};
  clampPosition(p);
  if(iaExitFree(null,p)&&clearFooting(u,p)&&!blockedWall(u,p))return p;
 }
 return openPosition(u.side,units.filter(v=>v.hp>0));
}
function summonWinter(u,tyrant){
 const charges=giantCharges.get(u.side)||0,giant=!tyrant&&charges>0;
 const pool=tyrant?basics.filter(id=>hasAffiliation(templates[id],'ニコラウス派')):[giant?byKey.snowGiant:byKey.snowGolem];
 const label=tyrant?'暴君':'冬将軍',count=tyrant?2:1,names=[];
 for(let j=0;j<count;j++){
  const template=templates[pick(pool)];
  const ally=summonedUnit({...template,...winterPosition(u,j),side:u.side,id:nextId++,winterOwner:u.id},settings(),u);
  const looks=memberVariants[ally.type];
  if(looks)ally.memberLook=chooseLook(units.filter(v=>v.side===u.side&&v.hp>0).map(v=>v.memberLook),looks);
  ally.emergeAt=time;
  if(giant){giantCharges.set(u.side,charges-1);ally.nextBlizzard=time+dotInterval}
  names.push(ally.name);
  units.push(ally);
  effects.push({x:ally.x,y:ally.y,winter:'snow',ttl:.65});
 }
 log(team(u)+' '+label+'：'+names.join('・')+'を召喚');
 if(tyrant)popup(u,'暴君','#ffd680',128);
}
const sleighMistLife=1.15,sleighMistRadius=4,sleighMistBase=12,sleighMistBoosted=24;
const sleighLabel='衰弱の霧';
function sleighMistPenalty(target){
 if(!(time+1e-8<target.winterFogUntil))return 0;
 // Only the caster's current HP changes the strength. Keep the original expiry.
 const source=units.find(u=>u.id===target.winterFogSource);
 return source&&source.hp*2<=source.s.hp?sleighMistBoosted:sleighMistBase;
}

function startSleigh(u,t){
 // Commit to the lane now, so moving out of its path can avoid the mist.
 const dir=u.x<5.5?1:-1;
 const to={x:dir>0?10.5:.5,y:t.y};
 const dx=t.x-u.x;
 if(dx*dir>1&&Math.abs(dx)<Math.abs(to.x-u.x)){
  to.y=u.y+(t.y-u.y)*(to.x-u.x)/dx;
 }
 to.y=Math.max(.4,Math.min(4.6,to.y));
 clampPosition(to);
 u.intent=sleighLabel;
 u.facing=dir;u.weaponPose='sleigh';
 u.winterCast={kind:'sleigh',at:time,to,dir,travel:0,puffs:0,seen:new Set()};
 u.wallTarget=null;u.walkUntil=time;
 popup(u,sleighLabel,'#dfb3ff',135);
 log(team(u)+' '+sleighLabel+'：ソリで戦場を横断');
 effects.push({x:u.x,y:u.y,winter:'snow',ttl:.55});
}
function mistOnPath(u,cast,from){
 // Sweep the whole step, not just its endpoint. A resisted application also uses
 // the target's one encounter with this pass.
 const dx=u.x-from.x,dy=u.y-from.y,len2=dx*dx+dy*dy;
 for(const v of units){
  if(v.side===u.side||!onBattlefield(v)||cast.seen.has(v.id))continue;
  const k=len2?Math.max(0,Math.min(1,((v.x-from.x)*dx+(v.y-from.y)*dy)/len2)):0;
  if(Math.hypot(v.x-from.x-k*dx,v.y-from.y-k*dy)>sleighMistRadius)continue;
  cast.seen.add(v.id);
  if(guardStatus(v,sleighLabel))continue;
  v.winterFogSource=u.id;
  v.winterFogUntil=time+5;
  const hitText='命中−'+sleighMistPenalty(v);
  effects.push({winter:'mistHit',x:v.x,y:v.y,ttl:.62});
  popup(v,hitText,'#d3b1ff',104);
  log(team(u)+' '+sleighLabel+' → '+team(v)+'（'+hitText+'、5秒）');
 }
}
function advanceSleigh(u,cast,dt){
 const age=time-cast.at;
 if(age<.25)return;
 if(cast.brakeAt!=null){
  cast.prev=null;
  if(time-cast.brakeAt<.32)return;
  delete u.winterCast;
  u.wallTarget=null;u.intent='待機';
  burnAfterAction(u);
  return;
 }
 if(!cast.puffs)sound.play('gas');
 const from=cast.prev={x:u.x,y:u.y};
 const goal=groundRoute(u,cast.to)[0],d=distance(u,goal);
 const speed=Math.min(8.5,2+22*(age-.25),Math.max(2,Math.sqrt(48*distance(u,cast.to))));
 if(!passWall(u,goal,dt,speed)&&d>0){
  const step=Math.min(1,speed*dt/d);
  groundStep(u,(goal.x-u.x)*step,(goal.y-u.y)*step);
 }
 u.facing=cast.dir;u.intent=sleighLabel;
 cast.travel+=distance(from,u);
 if(cast.travel>=cast.puffs*.48){
  effects.push({winter:'mist',x:u.x,y:u.y,dir:cast.dir,seed:cast.puffs++,ttl:sleighMistLife});
 }
 mistOnPath(u,cast,from);
 // A newly placed wall or a crowded landing must never keep a turn open.
 if(distance(u,cast.to)<.04||age>=3.6){
  cast.brakeAt=time;
  effects.push({x:u.x,y:u.y,winter:'snow',ttl:.55});
 }
}

function snowDamage(n,hot,kind){
 if(hot)return F(n*1.2);
 return ['eggIce','blizzard','icicle','snowball','avalanche','snowWorld'].includes(kind)?F(n/2):n;
}
function nikolausTurn(u,t,enemies,dt){
 if(!actionReady(u))return steer(u,t,u.range,enemies,dt);
 // A ready turn can span many ticks. Keep a rolled shot while closing distance.
 u.winterPlan??=pick(['general','giftShot','sleigh']);
 if(u.winterPlan==='giftShot'&&distance(u,t)>u.range)return steer(u,t,u.range,enemies,dt);
 beginAction(u);
 const kind=u.winterPlan;
 delete u.winterPlan;
 if(loseMainAction(u)){burnAfterAction(u);return}
 winterTurn(u,t,kind);
}
const winterRelease=.2,winterFlight=.28,winterSwing=.64;
function winterTurn(u,t,kind){
 if(kind==='sleigh')return startSleigh(u,t);
 const boss=u.type==='nikolaus';
 u.intent=kind==='general'?'冬将軍':boss?'悪夢の贈り物':'雪投げ';
 u.facing=Math.sign(t.x-u.x)||u.facing||(u.side?-1:1);
 u.weaponPose=kind;
 u.winterCast={kind,at:time,target:t,from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},facing:u.facing};
 if(boss)u.winterMotionAt=time;
 u.swingUntil=time+winterSwing;
 popup(u,u.intent,'#bdeeff',boss?134:88);
}
// Track the same line of fire during flight and at impact, keeping the intended target.
function advanceWinterCast(u,dt){
 if(u.winterCast.kind==='snowFist')return advanceSnowFist(u);
 if(u.winterCast.kind==='sleigh')return advanceSleigh(u,u.winterCast,dt);
 const cast=u.winterCast,age=time-cast.at;
 const {kind,from,target}=cast;
 if(age+1e-8<winterRelease)return;
 if(!cast.released){
  cast.released=true;
  if(kind==='general'){
   summonWinter(u,false);
   delete u.winterCast;
   burnAfterAction(u);
   return;
  }
  log(team(u)+(kind==='giftShot'?' 悪夢の贈り物（回避−16）':' 雪投げ（命中＋1D6）')+' → '+target.name);
  if(kind==='giftShot')sound.play('pistol');
  effects.push({kind,from,to:cast.to,facing:cast.facing,winter:'shot',at:time,ttl:winterFlight});
 }
 const hit=shotTarget(u,target,from);
 cast.to.x=hit.x;cast.to.y=hit.y;
 if(age+1e-8<winterRelease+winterFlight)return;
 delete u.winterCast;
 if((target.hp>0||target.ownerId!=null&&target.until>time)&&!target.ambush&&!target.venomPending){
  effects.push({x:hit.x,y:hit.y,winter:'snow',ttl:.5});
  attack(u,target,kind==='snowball',kind,0,false,[],null,new Set(),from);
  if(u.hp>0)resonate(u,target);
 }
 burnAfterAction(u);
}

// The first sheet keeps the walk and idle aligned to the support hoof.
const nikolausRows=[
 [0,371,   [0,169,314],[314,483,627],[627,797,941],[941,1110,1254]],
 [418,789, [0,162,314],[314,481,627],[627,787,941],[941,1107,1254]],
 [836,1208,[0,156,314],[314,462,627],[627,770,941],[941,1100,1254]]
];
// [start in seconds, cel]. Both attacks and the guide use this timeline.
// The sack passes the near shoulder twice. The gun kicks fast and settles slowly.
const nikolausClips={
 general:[
  [0,24],[.025,25],[.071,26],[.104,36],[.134,37],[.164,27],
  [winterRelease,28],[.249,29],[.290,30],[.345,31],[.387,32],
  [.439,33],[.472,38],[.504,39],[.534,36],[.562,34],[.605,35]
 ],
 giftShot:[
  [0,12],[.047,13],[.096,14],[.136,15],
  [winterRelease,16],[.241,40],[.266,17],[.291,41],[.319,18],[.377,19],
  [.419,42],[.454,20],[.488,43],[.514,21],[.558,22],[.600,23]
 ]
};
function nikolausFrame(pose,age,variant){
 const t=Math.max(0,age);
 if(pose==='walk')return 4+Math.floor(t/.1)%8;
 if(pose==='hit')return 44;
 if(pose==='down')return 44+Math.min(3,Math.floor(t/.15));
 if(pose==='attack'){
  const clip=nikolausClips[variant];
  if(!clip||t>=winterSwing)return 0;
  for(let i=clip.length-1;i>=0;i--)if(t+1e-8>=clip[i][0])return clip[i][1];
  return 0;
 }
 return [0,1,2,1,3][Math.floor(t/.34)%5];
}
function nikolausBattleFrame(u,clip,t){
 const pose=clip.pose;
 if(pose==='walk'){
  // Match hoof contact to distance travelled, including slow turns on stairs.
  if(clip.x==null)clip.travel=0;
  else clip.travel+=Math.hypot(u.x-clip.x,u.y-clip.y);
  clip.x=u.x;clip.y=u.y;
  return nikolausFrame(pose,clip.travel/3.2);
 }
 const age=pose==='attack'?t-u.winterMotionAt:t-clip.start;
 return nikolausFrame(pose,age,u.weaponPose);
}
function drawNikolaus(c,index,age){
 if(index>=12){
  // 4 x 9 sheet, pivot (210,432). Gun, sack, in-betweens, then the original fall.
  const img=winterArt['nikolaus-actions'],i=index-12;
  if(img.naturalWidth){
   const scale=index<36 ? .4 : index<44 ? .32 : .37;
   c.drawImage(img,i%4*464,Math.floor(i/4)*448,464,448,
    -Math.round(210*scale),2-Math.round(432*scale),Math.round(464*scale),Math.round(448*scale));
   if(index>=24&&index<40)drawSackSnow(c,age);
   return;
  }
  index=0;
 }
 const img=winterArt.nikolaus;
 if(!img.naturalWidth)return;
 const row=nikolausRows[Math.floor(index/4)];
 const [y,base]=row;
 const [x,cx,right]=row[2+index%4];
 const w=right-x,h=base-y+9;
 const scale=.37;
 c.drawImage(img,x,y,w,h,Math.round((x-cx)*scale),Math.round((y-base)*scale)+2,Math.round(w*scale),Math.round(h*scale));
}

// The sack lip moves down as the snow pours. Each clump keeps the trajectory
// it had on release, even after the next cel replaces the sack.
const sackSpills=[[28,58,-94],[29,68,-54],[30,78,-15],[31,59,-13]].map(([cel,x,y])=>
 [nikolausClips.general.find(frame=>frame[1]===cel)[0],x,y]);
function drawSackSnow(c,age){
 const sheet=winterArt.snowGolem;
 if(!sheet.naturalWidth||!(age>=winterRelease&&age<.59))return;
 const frost=breathPalette('eggIce');
 for(const [start,x,y] of sackSpills){
  const fall=Math.sqrt(-y/2100);
  for(let i=0;i<12;i++){
   const t=age-start-i*.0034;
   if(t<0)break;
   const after=t-fall;
   if(after>.12)continue;
   const f=Math.min(1,t/fall),speed=70+i*61%121;
   const px=x+speed*(Math.min(t,fall)+Math.max(0,after)*.38);
   const py=y*(1-f*f)+(i*7%13-6)*(1-f)-i%4*3*Math.sin(Math.PI*f);
   if(after>0){
    const k=after/.12;
    breathParticle(c,frost.puff,px,-3-k*11,10+17*k,i*.7,.65*(1-k));
   }else if(i%3===1){
    breathParticle(c,frost.puff,px,py,14+i*.6,i+t*4,.85);
   }else{
    // The loose snowball in the golem's throwing animation.
    const size=5+i*7%10;
    c.drawImage(sheet,1066,481,34,34,Math.round(px-size/2),Math.round(py-size/2),size,size);
   }
  }
 }
}

// Gift coordinates are relative to the shooter's feet, after facing and scale.
function drawFlyingGift(c,f,x,y){
 if(f<0||f>=1)return;
 const muzzle=Math.min(63,Math.max(0,x*.85));
 c.save();
 c.translate(muzzle+(x-muzzle)*f,-57+(y+57)*f-22*f*(1-f));
 c.rotate(f*5);c.translate(0,12);drawGift(c,false,24);
 c.restore();
}
function previewNikolaus(c,variant,phase){
 const age=phase*winterSwing;
 c.save();c.translate(202,307);c.scale(2.14,2.14);
 drawNikolaus(c,nikolausFrame('attack',age,variant),age);
 if(variant==='giftShot')drawFlyingGift(c,(age-winterRelease)/winterFlight,195,-43);
 c.restore();
}
function winterFrame(pose,t,variant){
 const step=Math.min(3,Math.floor(Math.max(0,t)/.15));
 if(pose==='down')return 12+step;
 if(pose==='attack')return (variant==='general'||variant==='emerge'?8:4)+step;
 if(pose==='walk')return gridFrame(pose,t);
 if(pose==='hit')return 12;
 return 0;
}
function drawWinterUnit(c,u,index){
 if(u.type==='snowGiant')return drawSnowGiant(c,u,index);
 const ride=u.winterCast;
 if(ride?.kind==='sleigh'&&u.hp>0){
  const age=motionTime()-ride.at,brake=ride.brakeAt==null?-1:motionTime()-ride.brakeAt;
  const frame=sleighCel(age,Math.max(0,age-.26),brake);
  if(drawSleigh(c,frame,ride.travel))return;
 }
 if(u.type==='nikolaus')return drawNikolaus(c,index,motionTime()-u.winterMotionAt);
 const image=winterArt[u.type],size=85;
 if(!image.naturalWidth)return;
 const width=size*368/328;
 c.drawImage(image,index%4*368,Math.floor(index/4)*328,368,328,-width/2,-size+2,width,size);
}
function drawGift(c,open,size){
 const art=winterArt.calamityBox;
 if(art.naturalWidth)c.drawImage(art,open?192:0,0,192,192,-size/2,-size,size,size);
}
function drawCalamityBox(c){
 for(const box of calamityBoxes.values())drawWinterBox(c,box);
}
function drawWinterBox(c,calamityBox){
 const p=project(calamityBox.x,calamityBox.y);
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);
 c.fillStyle='#160b26a6';c.beginPath();c.ellipse(0,0,21,6,0,0,2*Math.PI);c.fill();
 c.translate(0,-5-3*Math.sin(motionTime()*5));
 c.shadowColor='#ffb634';c.shadowBlur=12;
 drawGift(c,false,49);
 c.shadowBlur=0;
 c.font='bold 15px DotGothic16,sans-serif';c.textAlign='center';
 c.lineWidth=4;c.strokeStyle='#341227';
 const label='災いの箱';
 c.fillStyle=calamityBox.boxSide?'#ffb2ae':'#abe7ff';
 c.strokeText(label,0,-52);c.fillText(label,0,-52);
 c.restore();
}
function drawSnowball(c){
 c.fillStyle='#9edcf8';c.beginPath();c.arc(0,0,9,0,2*Math.PI);c.fill();
 c.fillStyle='#fafcff';c.beginPath();c.arc(-1,-2,7,0,2*Math.PI);c.fill();
}
function drawWinterEffect(c,e){
 if(e.winter==='avalanche'||e.winter==='lantern')return drawSnowEffect(c,e);
 if(e.winter==='shot'){
  const a=project(e.from.x,e.from.y),b=project(e.to.x,e.to.y);
  if(e.kind==='giftShot'){
   c.translate(a.x,a.y);c.scale(e.facing*a.scale,a.scale);
   drawFlyingGift(c,(motionTime()-e.at)/winterFlight,(b.x-a.x)*e.facing/a.scale,(b.y-a.y-b.scale*40)/a.scale);
   return;
  }
  const f=Math.min(1,Math.max(0,1-e.ttl/winterFlight));
  const offset=e.facing*Math.min(28,Math.abs(b.x-a.x)*.47);
  c.translate((a.x+offset)*(1-f)+b.x*f,(a.y-a.scale*47)*(1-f)+(b.y-b.scale*40)*f-118*f*(1-f));
  c.scale(a.scale,a.scale);c.rotate(e.facing*f*5);
  drawSnowball(c);
  return;
 }
 const p=project(e.x,e.y);
 if(e.winter==='mistHit'){
  const f=Math.max(0,1-e.ttl/.62);
  const frame=veilFrames[Math.min(veilFrames.length-1,Math.floor(f*veilFrames.length))];
  c.globalAlpha=.72*Math.sin(Math.PI*f);
  for(const side of [-1,1]){
   battleSprites.paint(c,'poison',(frame+.3)/5,p.x+side*(9+f*24)*p.scale,p.y-(20+f*38)*p.scale,72*p.scale,side<0);
  }
  return;
 }
 if(e.winter==='open'){
  const f=e.ttl/.72;
  c.translate(p.x,p.y-34*(1-f));c.scale(p.scale,p.scale);c.globalAlpha=Math.min(1,f*2);
  drawGift(c,true,68-19*f);return;
 }
 const spark=e.winter==='spark',f=Math.max(0,1-e.ttl/(spark?.6:.65));
 for(let i=0;i<20;i++){
  const angle=i*2.4,r=.65*Math.sqrt(f)*(.5+.5*(i%7)/6);
  const q=project(e.x+r*Math.cos(angle),e.y+r*Math.sin(angle));
  const x=q.x,y=q.y-q.scale*((spark?31:0)+Math.sin(f*Math.PI)*(18+(i%6)*6));
  c.globalAlpha=Math.sin(Math.PI*f);
  c.fillStyle=spark?'#ffdc79':i%2?'#f4ffff':'#8cd7ff';
  c.fillRect(x-3,y-1,7,3);c.fillRect(x-1,y-3,3,7);
 }
}

// Six hand-aligned cels. The chassis stays on the ground while the runner lifts.
// [left,top,right,bottom, axleX,axleY, contactY, inner rim radius]
const sleighCels=[
 [67,0,572,403,232,326,385,42],
 [687,0,1215,404,871,324,383,41],
 [72,414,612,791,226,711,775,42],
 [660,415,1254,797,835,707,776,44],
 [69,840,627,1235,197,1150,1221,42],
 [655,812,1230,1235,877,1154,1221,42]
];
function sleighCel(age,ride,brake){
 if(age<.12)return 0;
 if(age<.26)return 1;
 if(brake>=0)return brake<.22?5:0;
 return [2,3,4,3][Math.floor(ride/.115)%4];
}
function drawSleigh(c,frame,travel){
 const img=winterArt['nikolaus-sleigh'];
 if(!img.naturalWidth)return false;
 const [l,t,r,b,cx,cy,ground,radius]=sleighCels[frame];
 c.save();
 c.translate(-30,2);
 c.scale(.30,.30);
 c.drawImage(img,l,t,r-l,b-t,l-cx,t-ground,r-l,b-t);
 // Spin just the spokes. The tyre and suspension belong to the current cel.
 c.translate(0,cy-ground);
 c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.clip();
 c.rotate(travel*4.1);
 c.drawImage(img,cx-radius,cy-radius,2*radius,2*radius,-radius,-radius,2*radius,2*radius);
 c.restore();
 return true;
}
function drawSleighMist(c,p,age,seed,dir){
 const f=age/sleighMistLife;
 if(f<0||f>=1)return;
 c.save();
 c.translate(p.x,p.y);
 c.scale(p.scale*dir,p.scale);
 for(let i=0;i<3;i++){
  const k=i+seed*3;
  const x=-34-31*f+Math.cos(k*4.2)*f*46;
  const y=-36+Math.sin(k*2.4)*f*96-f*(15+6*(k%5));
  const size=(52+9*(k%4))*(.52+1.54*Math.sqrt(f));
  c.globalAlpha=.85*Math.min(1,(1-f)*2.6);
  const cel=veilFrames[Math.floor(f*veilFrames.length)];
  battleSprites.paint(c,'poison',(cel+.3)/5,x,y,size,k%2===0);
 }
 c.restore();
}
function previewSleigh(c,phase){
 const age=phase*2.25,ride=Math.max(0,Math.min(1.54,age-.26)),brake=age-1.8;
 const x=t=>130+152*(1-Math.cos(Math.PI*t/1.54))*.5;
 for(let i=0;i<14;i++){
  const stamp=i*.115;
  drawSleighMist(c,{x:x(stamp),y:277,scale:1.13},age-.26-stamp,i,1);
 }
 c.save();c.translate(x(ride),277);c.scale(1.33,1.33);
 c.fillStyle='#09102077';c.beginPath();c.ellipse(6,0,70,9,0,0,Math.PI*2);c.fill();
 drawSleigh(c,sleighCel(age,ride,brake),ride*5);
 c.restore();
}
