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
const hamBlastRadius=3;
function hamBlastCount(u,aim){
 let count=0;
 for(const v of units)if(hostilePair(u,v)&&onBattlefield(v)&&distance(aim,v)<=hamBlastRadius&&!attackWall(u,v,aim))count++;
 return count;
}
function hamDebrisTarget(u,preferred,enemies){
 const focus=orderedEnemy(u,enemies);
 let best=null,count=1;
 for(const aim of focus?[focus]:enemies){
  if(!directlyTargetable(aim)||distance(u,aim)>u.srange||attackWall(u,aim))continue;
  const n=hamBlastCount(u,aim);
  if(n>count||n===count&&best&&aim===preferred){best=aim;count=n}
 }
 return best;
}
function launchHamDebris(u,t){
 // 攻撃用の乱数は演出に使わない。振り抜きで物体を飛ばし、ハンマーは消耗しない。
 const variant=u.debrisVariant??0;
 u.debrisVariant=(variant+1)%3;
 beginAttackPose(u,t,'hamDebris');
 grenades.push({owner:u,kind:'hamDebris',variant,from:{x:u.x,y:u.y},x:t.x,y:t.y,targetId:t.id,start:time+hamImpactSeconds});
 sound.play(hasNailHammer(u)?'hammer':'forcePunch');
 log(team(u)+' 殲滅の一撃 → '+t.name);
}
function landHamDebris(g,wall){
 const center=wall||g;
 effects.push({hamDebris:true,x:center.x,y:center.y,variant:g.variant,ttl:hamCrashSeconds});
 sound.play('forcePunch');
 resolveEnemyBlast(g,wall,hamBlastRadius);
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
 const motions=[['idle','静止'],['walk','歩行'],['charge','突進'],['attack','粉砕の一撃',null,960],['hit','被弾'],['down','ダウン']];
 return [...motions,...['車','壁','瓦礫'].map((name,i)=>['attack','殲滅の一撃・'+name,'debris'+i,2300]),['discard','ハンマー破損',null,2240],
  ...motions.map(([key,name,,duration])=>[key,'素手・'+name,'bare',duration])];
}
// 着弾時の破片は同じ色・形を使い、軽いものほど遠くまで飛ばす。
const hamCrashSeconds=.43;
function drawHamCar(c){
 const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const ink='#171622',red='#bc333e',light='#ff8762',shadow='#702136';
 rect(ink,-22,-3,44,11);rect(ink,-19,-5,37,4);
 rect(ink,-14,-8,25,4);rect(ink,-12,-11,20,3);
 rect(red,-21,-2,42,8);rect(red,-19,-4,34,3);rect(red,-13,-7,23,4);rect(red,-11,-10,18,4);
 rect(light,-10,-10,16,1);
 for(const [x,w] of [[-11,6],[-3,11]]){
  rect(ink,x,-9,w,6);rect('#49708b',x+1,-8,w-2,4);
  rect('#a0dbe0',x+1,-8,w-3,1);rect('#88bacb',x+1,-7,2,2);
  rect('#7cb1ca',x+3,-7,1,1);rect('#55819a',x+2,-6,1,2);
 }
 rect(light,-20,-2,40,1);rect(shadow,-20,3,40,3);
 rect('#ebd8b8',-21,1,42,1);rect(shadow,-5,-2,1,7);
 rect('#7c1e35',-18,2,34,1);rect('#e45b4f',-4,3,9,1);
 rect('#47223b',-7,5,13,1);rect('#ff795a',9,-3,6,1);
 rect(ink,-3,-1,3,1);rect(ink,6,-1,1,6);
 rect('#ffdde1',-21,-1,3,2);rect('#fff7a8',17,-1,4,3);
 rect('#9dabbf',-22,5,5,2);rect('#d3d4dc',16,5,6,2);
 for(const x of [-13,12]){
  rect(shadow,x-4,1,8,2);rect(ink,x-5,4,10,5);rect(ink,x-4,3,8,7);rect(ink,x-3,2,6,9);
  rect('#414055',x-3,4,6,5);rect('#b6bec9',x-2,4,4,5);rect('#7e899c',x-3,5,6,3);
  rect('#383952',x-1,5,2,3);rect('#fff8e2',x-2,4,3,1);
 }
}
function drawHamChunk(c,variant){
 if(variant===1){
  c.fillStyle='#412331';c.fillRect(-5,-3,10,6);
  c.fillStyle='#a44a39';c.fillRect(-4,-2,8,4);
  c.fillStyle='#eb9662';c.fillRect(-4,-2,8,1);
  c.fillStyle='#773043';c.fillRect(-4,1,8,1);c.fillRect(2,-1,2,2);
  c.fillStyle='#d77351';c.fillRect(-3,-1,3,1);c.fillRect(1,0,1,1);
 }else{
  c.fillStyle='#272335';c.fillRect(-4,-2,9,5);c.fillRect(-2,-4,5,8);
  c.fillStyle=variant===0?'#9b3240':'#70687a';c.fillRect(-3,-1,7,3);c.fillRect(-2,-3,4,5);
  c.fillStyle=variant===0?'#ff9671':'#cac2b7';c.fillRect(-2,-3,4,1);c.fillRect(-3,-2,2,2);
  c.fillStyle='#423849';c.fillRect(1,1,3,2);c.fillRect(3,-1,1,2);
  c.fillStyle='#928a94';c.fillRect(-2,-2,3,1);c.fillRect(-3,0,2,1);
  c.fillStyle='#524956';c.fillRect(1,-2,1,2);c.fillRect(-2,2,3,1);
 }
}
function drawHamDebris(c,variant,a,b,age){
 const t=Math.max(0,Math.min(1,age/grenadeFlight)),dir=Math.sign(b.x-a.x)||1;
 const lift=4*t*(1-t),scale=a.scale*(1-t)+b.scale*t;
 const x=(a.x+dir*70*a.scale)*(1-t)+b.x*t;
 const y=(a.y-28*a.scale)*(1-t)+(b.y-14*b.scale)*t-scale*lift*[64,42,89][variant];
 c.save();c.translate(x,y);c.scale(dir*scale,scale);
 if(t>0){
  c.save();c.globalAlpha*=lift*.8;
  c.rotate(Math.atan2((b.y-a.y)/scale+(t*2-1)*240,Math.abs(b.x-a.x)/scale+1));
  for(let i=0;i<5;i++){
   c.fillStyle=i%2?'#ffe1ab':'#fffcdf';
   c.fillRect(-40-i%3*16,-19+i*9,32+i%3*10,2);
  }
  c.restore();
 }
 if(variant===0){
  c.rotate(5.7*t);c.scale(2.55,2.55);drawHamCar(c);
 }else{
  const brick=variant===1;
  for(let i=0;i<(brick?12:7);i++){
   const dx=brick?((i%3)-1)*20+Math.floor(i/3)%2*7-4:Math.cos(i*2.4)*21;
   const dy=brick?16-Math.floor(i/3)*12:Math.sin(i*2.4)*12;
   c.save();c.translate(dx*(1+lift*.7),dy*(1+lift)+lift*Math.sin(i*11)*12);
   c.rotate((i%2?1:-1)*t*(4+i));const s=brick?2:1.1+i%3*.52;
   c.scale(s,s);drawHamChunk(c,variant);c.restore();
  }
  if(!brick){c.rotate(-t*5);c.scale(4.5,4.5);drawHamChunk(c,variant)}
 }
 c.restore();
}
function drawHamCrash(c,variant,p,t){
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);
 c.globalAlpha*=Math.min(1,2*(1-t));
 for(let i=0;i<18;i++){
  const angle=i*2.4,d=(20+Math.sqrt(t)*(66+i%5*12)),x=Math.cos(angle)*d,y=Math.sin(angle)*d*.27;
  const size=(8+i%4*4)*(1+t);
  c.fillStyle=i%2?'#ab8e7688':'#d9c0a588';
  c.fillRect(x-size,y-size*.65,size*2,size*.65);c.fillRect(x-size*.65,y-size,size*1.3,size*.4);
  c.fillStyle='#fff4d266';c.fillRect(x-size*.55,y-size,size,.16*size);
  c.save();c.translate(x,y-4*t*(1-t)*(20+i%7*11));c.rotate(angle+t*12);
  const s=(1+i%4*.45)*(1-t);c.scale(s,s);drawHamChunk(c,variant);c.restore();
 }
 c.restore();
}
function previewHamDebris(c,u,variant,age){
 const a={x:90,y:282,scale:1.55},b={x:310,y:276,scale:1.25},flight=age-hamImpactSeconds;
 const swing=age<hamSwingSeconds;
 c.save();c.translate(a.x,a.y);c.scale(a.scale,a.scale);
 drawMohawk(c,u,swing?'attack':'idle',age,swing?hamAttackFrame(age):gridIdle);c.restore();
 if(flight<grenadeFlight)drawHamDebris(c,variant,a,b,flight);
 else drawHamCrash(c,variant,b,Math.min(1,(flight-grenadeFlight)/hamCrashSeconds));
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
