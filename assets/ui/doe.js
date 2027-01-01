'use strict';

// John Doe starts the encounter with two distinct PCs. Reinforcements have their own pool and timer.
function doeEncounterIds(){
 const candidates=pcs.filter(i=>hasAffiliation(templates[i],'テセウス'));
 return [byKey.doe,...sample(candidates,2)];
}
const bossSummonInterval=5;
function doeCorrosion(u){
 return u?.type==='doe'&&u.hp>0&&u.hp*2<=u.s?.hp?5:0;
}
function activeCharisma(v){
 return v.type==='doe'&&!v.leftBattle&&!v.faint&&!v.venomPending&&(v.hp==null||v.hp>0);
}
function charismaDice(u,lineup=units){
 // Look up the living source at the roll, including for units that just joined or changed sides.
 return Number(!!u&&lineup.some(v=>v.side===u.side&&activeCharisma(v)));
}

let doeClouds=[];
const gasSpeed=1.9,gasSpread=Math.PI/8,gasContact=.48,doeGasRange=6,veilRadius=2;
const eruptionRange=4,eruptionArc=Math.PI/3,eruptionDuration=.92;
const drugItems=new Set(['hp','pp','rage','revive','max','drug','box']);
const toxicAttacks=new Set(['drugGun','mistPain','coldSleep','venomTicks','painVeil','painVenom']);
function doeImmune(u,kind){return u.type==='doe'&&toxicAttacks.has(kind)}
function doeAction(u,t,enemies){
 const d=distance(u,t);
 if(d<=normalAttackRange(u)&&clearFooting(u,t)&&!attackWall(u,t)){
  const venom=u.hp<=u.s.hp*.30&&rng()<.30;
  u.intent=venom?'ペイン・ベノム':'通常攻撃';
  attack(u,t,venom,venom?'painVenom':'doePunch');
 }else if(d<=attackRange(u,eruptionRange)&&rng()<.5){
  u.intent='イラプション';
  doeEruption(u,t,enemies);
 }else castDoeGas(u,t,d<=2.5||rng()<.5?'mistPain':'coldSleep');
}

// Keep the five-second execution on the battle clock. A seized unit drops out
// immediately, but none of the on-defeat callbacks may run before the burst.
const venomDuration=5,venomBurstAt=4.35;
// Tie the grip, four injection strokes and burst to the same clock as the sprites.
const venomCues=[
 [.19,'forcePunch'],[.8,'gas'],[1,'drugGun'],[1.74,'drugGun'],[2.48,'drugGun'],[3.22,'drugGun'],
 [3.96,'strike'],[venomBurstAt,'grenade'],[venomBurstAt+.12,'stomp']
];
let venomGrabs=[];
function beginPainVenom(actor,target,score){
 const face=Math.sign(target.x-actor.x)||actor.facing||1;
 const gap=distance(actor,target);
 const dx=gap?(target.x-actor.x)/gap:face,dy=gap?(target.y-actor.y)/gap:0;
 venomGrabs.push({actor,target,face,dx,dy,start:time,hp:target.hp,cue:0});
 actor.venomCasting=true;
 actor.intent='ペイン・ベノム';
 actor.facing=face;
 actor.kx=actor.ky=target.kx=target.ky=0;
 target.venomPending=true;
 target.hp=0;
 target.intent='ペイン・ベノム';
 releaseHold(target,'ペイン・ベノム');
 droppedFromBattle(target);
 cancelAmbushTarget(target);
 target.haloCast=target.diaryCast=target.duoCast=target.superCast=target.flurryCast=target.chargeTarget=target.grenadeAt=null;
 target.swingUntil=target.walkUntil=target.throwUntil=time;
 log(team(actor)+' ペイン・ベノム → '+target.name+' 命中（'+score+'）');
}
function endPainVenom(grab,interrupted){
 const index=venomGrabs.indexOf(grab);
 if(index<0)return;
 venomGrabs.splice(index,1);
 const {actor,target,hp}=grab;
 delete actor.venomCasting;
 if(actor.intent==='ペイン・ベノム')actor.intent='';
 delete target.venomPending;
 if(!units.includes(target))return;
 // 拘束中のHP0は一時退場用。中断なら被ダメージ・戦闘不能・復活の処理を通さない。
 target.hp=hp;
 target.intent='';
 if(interrupted){
  target.hitUntil=0;
  target.flash=0;
  log(team(actor)+' ペイン・ベノム中断 → '+target.name+' が戦闘に復帰');
  return;
 }
 log(team(actor)+' ペイン・ベノム炸裂 → '+target.name+' HP0');
 hurt(target,hp,{source:actor,attackKind:'painVenom',showHit:false});
}
function advancePainVenom(){
 if(!venomGrabs.length)return;
 // 炸裂への反撃で、同時進行中の別の拘束が中断されることもある。
 for(const grab of venomGrabs.slice()){
  const {actor,target,start,dx,dy}=grab,age=time-start;
  if(!target.venomPending)continue;
  if(actor.hp<=0||actor.faint||actor.leftBattle||!units.includes(actor)){
   endPainVenom(grab,true);
   continue;
  }
  while(grab.cue<venomCues.length&&age+1e-8>=venomCues[grab.cue][0]){
   sound.play(venomCues[grab.cue++][1],{priority:true});
  }
  if(!grab.burst&&age+1e-8>=venomBurstAt){
   grab.burst=true;
   // Follow the same floor boundaries as other knockbacks, including the plant stairs.
   groundStep(target,dx*2.3,dy*2.3);
  }
  if(age+1e-8>=venomDuration)endPainVenom(grab,false);
 }
}

const eruptionFlightTime=.45,eruptionPush=2.5;
function launchEruption(source,target){
 const gap=distance(source,target);
 const dx=gap?(target.x-source.x)/gap:source.facing||1,dy=gap?(target.y-source.y)/gap:0;
 releaseHold(target,'イラプション');
 target.eruptionFlight={start:time,dx,dy};
 target.hitUntil=time+eruptionFlightTime;
 target.kx=target.ky=0;
 target.walkUntil=time;
 target.flash=.18;
 target.intent='吹き飛ばし';
}
function eruptionHeight(u){
 const p=Math.min(1,(motionTime()-u.eruptionFlight.start)/eruptionFlightTime);
 return 30*4*p*(1-p);
}
function advanceEruptionFlight(u,dt){
 const {start,dx,dy}=u.eruptionFlight,age=time-start;
 if(age<=0)return;
 const prev=Math.max(0,(age-dt)/eruptionFlightTime),p=Math.min(1,age/eruptionFlightTime);
 const step=eruptionPush*((1-prev)**2-(1-p)**2);
 groundStep(u,dx*step,dy*step);
 u.kx=u.ky=0;
 u.flash=Math.max(0,u.flash-dt);
 // Pause wind-ups and multi-hit actions so they cannot resolve while airborne.
 for(const cast of [u.duoCast,u.superCast,u.winterCast])if(cast)cast.at+=dt;
 if(u.flurryCast){u.flurryAt+=dt;u.swingUntil+=dt}
 if(age+1e-8>=eruptionFlightTime){
  delete u.eruptionFlight;
  if(u.intent==='吹き飛ばし')u.intent='';
 }
}
function doeEruption(u,t,enemies){
 const range=attackRange(u,eruptionRange);
 const near=enemies.filter(v=>v.side!==u.side&&!v.ambush&&distance(u,v)<=range);
 const fan=fanTargets(u,near,eruptionArc,t),angle=fanCenter(u,fan,t);
 beginDoeMotion(u,'eruption',Math.cos(angle));
 sound.play('grenade');
 effects.push({eruption:true,range,x:u.x,y:u.y,angle,at:time,ttl:eruptionDuration+doeRelease.eruption});
 igniteSector(u,range,eruptionArc,angle);
 const strike=prepareAreaAttack(u,true,'eruption',{center:t});
 for(const v of areaTargets(u,fan,true,'eruption')){
  if(u.hp<=0)break;
  if(v.hp>0||v.ownerId!=null)strike(v);
 }
 // One recoil roll for the cast, even when every attack misses.
 if(u.hp>0){
  const recoil=takeRecoil(u,die());
  log(team(u)+' イラプション：反動で'+recoil+'ダメージ');
 }
}

// A narrow ignition line opens into a fan of rising flame columns, tallest on the centreline.
function drawEruption(c,e,screen=project){
 const age=e.at==null?eruptionDuration-e.ttl:motionTime()-e.at-doeRelease.eruption,bursts=[];
 if(age<0)return;
 function burst(r,side,height,lag=0){
  const phase=(age-r*.36-lag)/.55;
  if(phase<0||phase>=1)return;
  const a=e.angle+side*eruptionArc/2,d=r*(e.range??eruptionRange);
  const x=e.x+d*Math.cos(a),y=e.y+d*Math.sin(a);
  if(screen===project&&(x<-.45||x>11.45||y<-.45||y>5.45))return;
  const p=screen(x,y);
  bursts.push({p,phase,height,dir:Math.sign(Math.cos(a))||1});
 }
 burst(.12,0,132);burst(.35,0,188);
 for(const sign of [-1,1]){
  burst(.46,.75*sign,152,sign*.02);
  burst(.7,.45*sign,203,-sign*.018);
  burst(.88,.94*sign,168,sign*.015);
  burst(.95,.46*sign,225,sign*.012);
 }
 burst(.64,0,251);burst(1,0,287);
 bursts.sort((a,b)=>a.p.y-b.p.y);
 for(const {p,phase,height,dir} of bursts){
  const h=p.scale*height;
  battleSprites.paint(c,'quake',phase*1.7,p.x,p.y,h*.68,dir<0);
  c.save();c.translate(p.x,p.y);c.transform(.78,0,-dir*.26,1.14,0,0);
  battleSprites.paint(c,'fire',phase,0,0,h,dir<0);
  c.globalCompositeOperation='lighter';c.globalAlpha*=.69;
  battleSprites.paint(c,'fire',phase*1.25,0,0,h*.69,dir>0);
  c.restore();
 }
}

function gasLabel(kind){return kind==='mistPain'?'ミスト・ペイン':'コールド・スリープ'}
function castDoeGas(u,t,kind){
 const heading=Math.atan2(t.y-u.y,t.x-u.x),checks=new Map(),accuracy=u.accuracy+checkModifier(u);
 const origin={x:u.x,y:u.y},mist=kind==='mistPain';
 beginDoeMotion(u,kind,t.x-u.x);
 u.intent=gasLabel(kind);
 sound.play('gas');
 log(team(u)+' '+u.intent+'：'+(mist?'毒':'麻酔')+'ガスを3方向に発射');
 for(let lane=-1;lane<=1;lane++){
  const a=heading+lane*gasSpread;
  doeClouds.push({kind,owner:u,side:u.side,origin,...origin,dx:Math.cos(a),dy:Math.sin(a),
   remaining:attackRange(u,doeGasRange),start:time+doeRelease[kind],lane,checks,accuracy});
 }
}

// Reuse the result when lanes overlap. A hit stops that cloud, a dodge lets it travel on.
function advanceDoeClouds(dt){
 if(!doeClouds.length)return;
 doeClouds=doeClouds.filter(g=>{
  if(time<=g.start)return true;
  const step=Math.min(g.remaining,gasSpeed*Math.min(dt,time-g.start));
  const next={x:g.x+step*g.dx,y:g.y+step*g.dy};
  if(attackWall(g.owner,next,g))return false;
  g.x=next.x;g.y=next.y;g.remaining-=step;
  if(g.x<-.5||g.x>11.5||g.y<-.5||g.y>5.5)return false;
  const contacts=units.filter(v=>v.side!==g.side&&v.hp>0&&!v.ambush&&distance(g,v)<=gasContact
   &&distance(g.origin,v)<=attackRange(g.owner,doeGasRange)+1e-8&&!attackWall(g.owner,v,g));
  contacts.sort((a,b)=>distance(g.origin,a)-distance(g.origin,b));
  for(const v of contacts){
   if(!g.checks.has(v.id)){
    // Test the wall locally, but compute the hit penalty from the firing position.
    const hit=attack(g.owner,v,true,g.kind,0,false,[],null,new Set(),g,g.origin);
    g.checks.set(v.id,!!hit);
   }
   if(g.checks.get(v.id))return false;
  }
  return g.remaining>1e-8;
 });
}

// Status resistance can prevent the effect even when the projectile connected.
function applyDoeGas(owner,v,kind,accuracy){
 const mist=kind==='mistPain';
 if(v.hp<=0||doeImmune(v,kind)||guardStatus(v,mist?'継続／猛毒':'制止／睡眠'))return;
 if(mist){
  // Refresh the duration without postponing the next damage tick.
  if(!v.venomTicks)v.venomAt=time+dotInterval;
  v.venomTicks=die();v.venomSource=owner.id;
  popup(v,'猛毒','#eca0ff');
  log(team(owner)+' ミスト・ペイン → '+v.name+'（猛毒・5ダメージ×'+v.venomTicks+'回）');
 }else{
  applyStun(v,owner,'coldSleep',accuracy);
  popup(v,'睡眠','#9aefff');
  log(team(owner)+' コールド・スリープ → '+v.name+'（制止／睡眠）');
 }
}

// Continuous exposure belongs to a particular veil, not to the target's status timers.
function tickPainVeils(dt){
 for(const boss of units){
  if(boss.type!=='doe')continue;
  if(boss.hp<=0){boss.veilContacts?.clear();continue}
  const contacts=boss.veilContacts??=new Map();
  for(const v of units){
   if(v.type==='doe'||v.hp<=0||v.ambush||distance(boss,v)>veilRadius){
    contacts.delete(v.id);continue;
   }
   const elapsed=(contacts.get(v.id)||0)+dt;
   if(elapsed+1e-8<dotInterval){contacts.set(v.id,elapsed);continue}
   contacts.set(v.id,elapsed-dotInterval);
   const n=hurt(v,v.side===boss.side?2:5,{source:boss,attackKind:'painVeil',showHit:false});
   if(n)log(team(boss)+' ペイン・ヴェール → '+v.name+' に'+n+'ダメージ');
   if(boss.hp<=0)break;
  }
 }
}

// Frame 2 shows a skull. Reserve it for the travelling poison and keep the veil wispy.
const veilFrames=[0,1,1,3,3,4];
function drawPainVeil(c,boss,age,screen=project){
 c.save();
 for(let i=0;i<16;i++){
  const phase=(age*(.48+.09*(i%4))+i*.381966)%1;
  const angle=i*2.4+age*(i%2?-.23:.27);
  const r=veilRadius*(.22+.73*((i*.618)%1));
  const p=screen(boss.x+Math.cos(angle)*r,boss.y+Math.sin(angle)*r);
  const frame=veilFrames[Math.floor(phase*veilFrames.length)];
  c.globalAlpha=.59*Math.sin(Math.PI*phase);
  battleSprites.paint(c,'poison',(frame+.25)/5,p.x,p.y-(7+phase*(44+6*(i%5)))*p.scale,
   (85+13*(i%3))*p.scale,i%2===0);
 }
 c.restore();
}

// A separate eight-frame blue cloud keeps the sleeping gas distinct from the toxic skull.
const sleepFrames=[];
function sleepFrame(frame){
 if(sleepFrames[frame])return sleepFrames[frame];
 const cel=document.createElement('canvas');
 cel.width=42;cel.height=34;
 const c=cel.getContext('2d'),phase=frame*Math.PI/4;
 const puffs=[[13,21,7],[22,19,9],[30,19,7],[26,12,6],[16,13,7],[8,18,5],[19,19,7]];
 for(const [i,[x,y,r]] of puffs.entries()){
  const cx=Math.round(x+2*Math.cos(phase+i*1.6)),cy=Math.round(y+1.8*Math.sin(phase+i));
  for(const [color,off,rad] of [['#5956ad',0,r],['#7797de',-1,r-1],['#97e3ff',-2,r-2],['#e8ffff',-3,r-4]]){
   c.fillStyle=color;
   for(let row=-rad;row<=rad;row++){
    const side=Math.round(Math.sqrt(rad*rad-row*row));
    c.fillRect(cx-side+Math.floor(off/2),cy+off+row,side*2+1,1);
   }
  }
 }
 c.fillStyle='#f3fdff';
 for(const [x,y] of [[6,10],[34,22],[23,4]]){
  const h=y+Math.round(2*Math.sin(phase+x));
  c.fillRect(x-1,h,3,1);c.fillRect(x,h-1,1,3);
 }
 return sleepFrames[frame]=cel;
}
function sleepPuff(c,x,y,size,age){
 c.save();c.translate(x,y);c.scale(size,size);
 c.imageSmoothingEnabled=false;c.globalAlpha*=.91;
 c.shadowColor='#4b7fe4';c.shadowBlur=9;
 c.drawImage(sleepFrame(Math.floor(age*12)%8),-39,-31,78,63);
 c.shadowBlur=0;
 sleepMarks(c,age);
 c.restore();
}
function sleepMarks(c,age){
 c.fillStyle='#f3ffff';c.strokeStyle='#294475';c.lineWidth=3;c.font='bold 16px monospace';
 const h=Math.sin(age*5)*4;
 c.strokeText('Z',3,-12+h);c.fillText('Z',3,-12+h);
 c.font='bold 11px monospace';c.strokeText('z',-6,-6+h);c.fillText('z',-6,-6+h);
}
function gasPuff(c,kind,x,y,scale,age){
 if(kind==='coldSleep'){sleepPuff(c,x,y,scale,age);return}
 // Stagger the two animated puffs so the cloud is still legible as the outer vapour dissipates.
 const phase=age*1.55%1;
 c.save();c.globalAlpha*=.72;
 battleSprites.paint(c,'poison',(phase+.5)%1,x-6*scale,y-7*scale,74*scale,true);
 c.restore();
 battleSprites.paint(c,'poison',phase,x,y,94*scale);
}
function drawDoeClouds(c){
 for(const g of doeClouds){
  const age=motionTime()-g.start;
  if(age<0)continue;
  const p=project(g.x,g.y),unfold=Math.min(1,age/.24);
  gasPuff(c,g.kind,p.x,p.y-(29+38*(1-unfold))*p.scale,p.scale*(.35+.65*unfold),age+(1+g.lane)*.22);
 }
}
function sleepingFromGas(u){return u.stunKind==='coldSleep'&&u.stun>0}
function tintGasStatus(c,u,now){
 if(!sleepingFromGas(u)&&!u.venomTicks)return;
 const tint=sleepingFromGas(u)?'hue-rotate(154deg)':'hue-rotate(236deg)';
 const glow=sleepingFromGas(u)?'#7eeaff':'#d95cff';
 c.filter='sepia(1) saturate(3) '+tint+' brightness('+(1.06+.12*Math.sin(now*7))+') drop-shadow(0 0 4px '+glow+')';
}
function drawGasStatus(c,u,now){
 if(sleepingFromGas(u)){
  c.save();c.translate(2,-32);c.scale(1.26,1.26);
  sleepMarks(c,now);c.restore();
 }
 if(u.venomTicks){
  const phase=(now+(u.id%5)*.16)%1;
  battleSprites.paint(c,'poison',phase,-19,-27-phase*37,42);
 }
}
// The eight-column atlas is anchored at the feet. Timings are in battle seconds.
// A single clock drives the body, the projectile leaving the hand and the flash.
const doeRelease={doePunch:.15,eruption:.32,mistPain:.17,coldSleep:.14};
const doeClips={
 idle:{frames:[0],ends:[Infinity]},
 walk:{first:4,step:.095,count:8},
 down:{frames:[12,13,14,15],ends:[.08,.165,.255,Infinity]},
 doePunch:{frames:[16,17,18,19,20,21,22,23],ends:[.035,.08,.12,doeRelease.doePunch,.21,.295,.385,.48]},
 eruption:{frames:[24,25,26,27,28,29,30,31,24],ends:[.055,.11,.17,.27,doeRelease.eruption,.39,.50,.60,.68]},
 mistPain:{frames:[32,33,34,35,36,35,34,37],ends:[.035,.08,.135,doeRelease.mistPain,.28,.34,.39,.44]},
 coldSleep:{frames:[44,45,46,47,48,49,45],ends:[.025,.065,doeRelease.coldSleep,.195,.30,.415,.5]}
};
function beginDoeMotion(u,kind,dx){
 u.facing=Math.sign(dx)||u.facing;
 u.doeAt=time;
 u.weaponPose=doeRelease[kind]!=null?kind:'doePunch';
 u.swingUntil=time+doeClips[u.weaponPose].ends.at(-1);
}
function doeFrame(kind,age){
 const clip=doeClips[kind]||doeClips.idle;
 age=Math.max(0,age||0);
 if(!clip.ends)return clip.first+Math.floor(age/clip.step)%clip.count;
 const i=clip.ends.findIndex(end=>age+1e-8<end);
 return clip.frames[i]??0;
}
function drawDoe(c,i){
 c.scale(.31,.31);
 c.drawImage(doeAtlas,i%8*432,Math.floor(i/8)*368,432,368,-184,-350,432,368);
}
function previewDoe(c,unit,variant,local){
 if(variant==='painVenom')return previewPainVenom(c,local);
 const cast=doeRelease[variant]!=null;
 const age=cast?local*.72:variant==='down'?local*.42:local;
 const x=cast?115:210;
 if(variant==='painVeil')drawPainVeil(c,{x:0,y:0},age,(a,b)=>({x:x+90*a,y:286+25*b,scale:1.5}));
 c.save();c.translate(x,298);c.scale(2.12,2.12);
 drawMohawk(c,unit,cast?'attack':variant==='painVeil'?'idle':variant,local,doeFrame(variant,age));c.restore();
 if(!cast)return;
 const elapsed=age-doeRelease[variant];
 if(elapsed<0)return;
 if(variant==='coldSleep'||variant==='mistPain'){
  const p=elapsed/1.06;
  for(let k=-1;k<=1;k++)gasPuff(c,variant,x+70+215*p,145+72*p+93*p*k,Math.min(1,p*9)*1.35,age+(k+1)*.22);
 }else if(variant==='eruption'){
  drawEruption(c,{x:0,y:0,angle:0,ttl:eruptionDuration-elapsed},(a,b)=>({x:x+51*a,y:291+22*b,scale:.64}));
 }else if(variant==='doePunch')battleSprites.paint(c,'hit',elapsed/.22,x+181,145,168);
}

// Frame pivots are at the feet. The second point tracks the glove so that
// the victim, the injector flash and the particles stay together on each cel.
const venomAtlas=new Image();
venomAtlas.src='assets/images/sprites/doe-venom.webp?v=2';
const venomCels=[
 [165,310,176,176], [519,310,673,183], [880,310,1031,166], [1245,310,1388,131],
 [165,688,305,457], [529,689,642,422], [895,689,983,392], [1256,690,1344,394],
 [165,1069,244,765], [520,1069,671,840], [880,1068,1044,874], [1255,1067,1350,954]
];
function venomFrame(age){
 if(age<.1)return 0;
 if(age<.19)return 1;
 if(age<.34)return 2;
 if(age<.48)return 3;
 if(age<.64)return 4;
 if(age<.81)return 5;
 if(age<1)return 6;
 if(age<3.96)return (age-1)%.74<.18?6:7;
 if(age<venomBurstAt)return 8;
 if(age<4.48)return 9;
 if(age<4.76)return 10;
 return 11;
}
function drawVenomCel(c,i){
 const [x,y]=venomCels[i],sx=(i%4)*362,sy=Math.floor(i/4)*362;
 c.save();c.scale(.39,.39);
 c.drawImage(venomAtlas,sx,sy,362,362,sx-x,sy-y,362,362);
 c.restore();
}
function drawInjection(c,age,power){
 const pulse=.5+.5*Math.sin(8.49*age);
 c.save();
 c.globalAlpha*=Math.min(1,(age-.2)*4);
 const r=18+power*34+pulse*8;
 const haze=c.createRadialGradient(0,0,0,0,0,r);
 haze.addColorStop(0,'#fbdbff');haze.addColorStop(.14,'#ca65ffbc');
 haze.addColorStop(.56,'#7512c15c');haze.addColorStop(1,'#35046500');
 c.fillStyle=haze;c.fillRect(-r,-r,2*r,2*r);
 // Black-violet drops curl in toward the fingertips before detonation.
 for(let i=0;i<18;i++){
  const f=(age*1.28+i*.618)%1,a=i*2.4+age*3.5+f*1.5;
  const dist=(1-f)*(27+power*33);
  const x=Math.cos(a)*dist,y=Math.sin(a)*dist;
  const size=(1.8+power*3.6)*Math.sin(f*Math.PI);
  c.fillStyle=i%3?'#261239':'#d987ff';c.strokeStyle='#b564fc';c.lineWidth=.7;
  c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fill();c.stroke();
 }
 c.globalAlpha*=.32+.24*power;
 battleSprites.paint(c,'poison',venomSmokePhase(age*1.32%1),2,-11,48+power*40);
 c.restore();
}
// The middle frame marks a status with a skull. Use just the four smoke frames here.
function venomSmokePhase(phase){return phase*.8+(phase<.5?0:.2)}
function drawVenomBurst(c,age){
 const f=age/(venomDuration-venomBurstAt);
 if(f<0||f>=1)return;
 c.save();
 c.globalAlpha*=1-f*f;
 // Ragged clouds followed by heavy drops of venom.
 for(let i=0;i<9;i++){
  const a=i*2.4,r=(20+i*11)*Math.sqrt(f);
  battleSprites.paint(c,'poison',venomSmokePhase(f*1.15-i*.034),Math.cos(a)*r,Math.sin(a)*r-f*22,118+i*6,i%2===0,a);
 }
 // Thin jets break into droplets and fall as the cloud spreads.
 for(let i=0;i<28;i++){
  const a=i*2.4+.46*Math.sin(i*7),r=(83+(i*47)%107)*Math.sqrt(f);
  const x=Math.cos(a)*r,y=Math.sin(a)*r+87*f*f-32*f;
  const size=(1-f)*(1.2+i%4);
  c.save();c.translate(Math.round(x),Math.round(y));c.rotate(a+f*Math.cos(a));
  c.fillStyle=i%3?'#34133f':'#8f41b2';
  c.beginPath();c.ellipse(0,0,size*(3-2*f),size,0,0,Math.PI*2);c.fill();
  c.fillStyle=i%3?'#ab54d0':'#ffb9fb';c.fillRect(0,-size*.72,size,size*.65);
  c.restore();
 }
 c.restore();
}
function drawVenomSequence(c,age,target,dx,dy,scale,showActor){
 const i=venomFrame(age),[ox,oy,gx,gy]=venomCels[Math.min(8,i)];
 const x=(gx-ox)*.39,y=(gy-oy)*.39;
 const grip=Math.min(1,age/.19),power=Math.max(0,Math.min(1,(age-.8)/3.4));
 const flight=Math.max(0,Math.min(1,(age-venomBurstAt)/(venomDuration-venomBurstAt)));
 const held=grip*(1-flight*(2-flight)),shake=power*(1-flight);
 const height=(spriteTop[target.type]??86)*(target.transformed?2.05:unitScale[target.type]??1)*.52;
 // Rotate around the torso. Draw the gloved hand in front of the seized sprite.
 c.save();
 c.translate(dx+(x+10-dx)*held+shake*2*Math.sin(age*59),
  (dy-height*scale)*(1-held)+held*y-4*flight*(1-flight)*35+shake*2*Math.cos(age*64));
 c.rotate(held*(.27+power*.14)+Math.sin(Math.PI*flight)*1.22);
 c.scale(-scale,scale);c.translate(0,height);
 if(age>.23){
  const glow=1+.25*power+(age>=venomBurstAt?1.9*(1-flight)**5:0);
  c.filter='sepia(.9) saturate(3) hue-rotate(235deg) brightness('+glow+') drop-shadow(0 0 4px #b440ff)';
 }
 drawMohawk(c,{...target,facing:1,hitUntil:age+.08},age<.1?'idle':'hit',age,gridIdle);
 c.restore();
 if(age>=.2&&age<venomBurstAt){
  c.save();c.translate(x+6,y);drawInjection(c,age,power);c.restore();
 }
 if(showActor&&venomAtlas.naturalWidth)drawVenomCel(c,i);
 if(age>=venomBurstAt){
  c.save();c.translate(50,-91);drawVenomBurst(c,age-venomBurstAt);c.restore();
 }
}
function drawVenomGrab(c,{actor,target,start,face}){
 const a=projectUnit(actor),b=projectUnit(target);
 c.save();c.translate(a.x,a.y);c.scale(face*a.scale,a.scale);
 drawVenomSequence(c,Math.max(0,motionTime()-start),target,face*(b.x-a.x)/a.scale,(b.y-a.y)/a.scale,b.scale/a.scale,actor.hp>0);
 c.restore();
}
function previewPainVenom(c,age){
 c.save();c.translate(120,302);c.scale(1.75,1.75);
 drawVenomSequence(c,age,templates[byKey.mohawk],age<venomBurstAt?69:135,0,1,true);
 c.restore();
}
