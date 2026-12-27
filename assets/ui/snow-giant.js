'use strict';

const snowGiantTemplate={
 name:'スノージャイアント',type:'snowGiant',category:'summon',
 p:Array(7).fill(24),atk:[3,8],power:[3,8],range:1,srange:1,skill:'none',rage:0,spec:12,accuracy:24
};
const snowWall={def:120,res:24};
function snowBody(u){return u.type==='snowGolem'||u.type==='snowGiant'}
function lanternBonus(u){return u.type==='snowGiant'&&u.s&&!u.lanternBroken?1:0}
function snowGiantSheet(section,add){
 add('剛拳・雪雪崩','射程1 ／ 両拳で敵1体に3D6＋8。着弾地点から半径3の敵全員に、さらに低温3D6＋8の雪崩。敵ごとに命中・回避を判定し、防御を適用。雪崩はステージギミックのため倍差回避のペナルティ・反撃は発生しない。');
 section('パッシブ能力');
 add('雪の身体','低温による状態異常を無効化し、低温ダメージを半減。高温ダメージは1.2倍。');
 add('スノーランタン','精神攻撃・カウンター・倍差命中のダメージ判定で頭部が壊れる。その一撃の処理後にスノーワールドとスノーウォールを失う。');
 add('スノーワールド','頭部が健在な間、自身の各判定＋1D6。全域に吹雪を起こし、'+dotInterval+'秒ごとに自身を含む敵味方全員に低温ダメージ4。吹雪は個体ごとに重複する。');
 add('スノーウォール','頭部が健在な間、防御＋'+snowWall.def+'、抵抗＋'+snowWall.res+'。');
}
function breakLantern(u){
 if(!lanternBonus(u))return;
 u.lanternBroken=true;
 u.lanternBreakAt=time;
 u.s.def-=snowWall.def;
 u.s.res-=snowWall.res;
 const frame=snowGiantFrame('attack',time-u.fistAt);
 const [dx,dy]=({8:[24,-102],9:[4,-128],10:[-3,-133],11:[12,-129],12:[39,-104],13:[30,-116]})[frame]??[-31,-146];
 effects.push({winter:'lantern',x:u.x,y:u.y,dx:dx*(u.facing||(u.side?-1:1)),dy,ttl:snowBurstLife});
 popup(u,'頭部破壊','#ffd377',196);
 log(team(u)+' スノーランタン破壊。吹雪とスノーウォールが消滅');
}
function tickSnowWorld(){
 // Snapshot simultaneous pulses so two giants due at the same instant both contribute.
 const storms=[];
 for(const g of units){
  if(!lanternBonus(g))continue;
  if(g.hp<=0||g.venomPending){g.nextBlizzard=time+dotInterval;continue}
  g.nextBlizzard??=dotInterval;
  if(time+1e-8<g.nextBlizzard)continue;
  g.nextBlizzard+=dotInterval;
  storms.push(g);
 }
 for(const g of storms){
  log(team(g)+' スノーワールド　全域に低温ダメージ4');
  for(const v of units.slice()){
   if(v.hp<=0||v.venomPending||v.faint)continue;
   const n=hurt(v,snowBody(v)?snowDamage(4,false,'snowWorld'):4,{source:g,showHit:false,attackKind:'snowWorld'});
   if(g.side!==v.side)g.dealt+=n;
  }
 }
}

const snowFistImpact=.44,snowFistDuration=.88;
function beginSnowFist(u,t){
 u.intent='剛拳・雪雪崩';
 u.facing=Math.sign(t.x-u.x)||u.facing;
 u.winterCast={kind:'snowFist',target:t,at:time};
 u.fistAt=time;
 u.swingUntil=time+snowFistDuration;
 popup(u,u.intent,'#d2f3ff',196);
}
function advanceSnowFist(u){
 const {at,target}=u.winterCast;
 if(time+1e-8<at+snowFistImpact)return;
 delete u.winterCast;
 // Lock the ground point before knockback, cover, the original target's defeat or a counter.
 const point={x:target.x,y:target.y};
 const victims=units.filter(v=>v.hp>0&&v.side!==u.side&&distance(v,point)<=3);
 effects.push({...point,winter:'avalanche',ttl:.7});
 sound.play('forcePunch');
 if(target.hp>0)attack(u,target,false,'snowFist');
 sound.play('blizzard');
 for(const v of victims)if(v.hp>0)attack(u,v,false,'avalanche',0,false,[],null,new Set(),point);
 if(u.hp>0)resonate(u,target);
 burnAfterAction(u);
}

// Each form has a complete 4 × 4 sheet. Preserve the current frame when the lantern breaks.
function snowGiantAtlas(u){
 return u.lanternBroken?winterArt.snowGiantBroken:winterArt.snowGiant;
}
// Keep the plate steady while walking and make room for both raised fists.
function snowGiantBrokenTop(u){
 const now=motionTime(),age=now-u.fistAt;
 const raised=age>=0&&age<.64?Math.min(1,age/.20,(.64-age)/.24):0;
 const settling=u.lanternBreakAt==null?0:Math.max(0,1-(now-u.lanternBreakAt)/.35);
 const f=Math.max(raised,settling);
 return 138+(spriteTop.snowGiant-138)*f*f*(3-2*f);
}
function snowGiantGuidePoses(){
 const motions=[['idle','静止'],['walk','歩行'],['attack','剛拳・雪雪崩',null,1500],['hit','被弾'],['down','ダウン']];
 return [...motions,['break','頭部破壊',null,1450],
  ...motions.map(([pose,label,,duration])=>[pose,'頭部なし・'+label,'headless',duration])];
}
function snowGiantWalk(travel){
 return 1+Math.floor(travel/.30+1e-6)%6;
}
function snowGiantFrame(pose,age){
 if(pose==='down')return age<.23?14:15;
 if(pose==='hit')return 7;
 if(pose!=='attack'||!(age>=0))return 0;
 if(age<.105)return 8;
 if(age<.205)return 9;
 if(age<.375)return 10;
 if(age<snowFistImpact)return 11;
 if(age<.64)return 12;
 return age<.82?13:0;
}
function snowGiantBattleFrame(u,pose,clip,now){
 if(pose==='walk'){
  if(state==='done')return 0;
  clip.travel=(clip.travel??0)+Math.hypot(u.x-(clip.x??u.x),u.y-(clip.y??u.y));
  clip.x=u.x;clip.y=u.y;
  return snowGiantWalk(clip.travel);
 }
 return snowGiantFrame(pose,motionTime(now)-(pose==='attack'?u.fistAt:clip.start));
}
function drawSnowGiant(c,u,index){
 const sheet=snowGiantAtlas(u);
 if(!sheet.naturalWidth)return;
 // 400 × 336 cells share the same planted foot at (180,304).
 c.drawImage(sheet,index%4*400,Math.floor(index/4)*336,400,336,-115,-195,256,215);
}
const snowBurstLife=.48;
function drawLanternBurst(c,age){
 if(age<0||age>=snowBurstLife||!winterArt.snowGiantEffects.naturalWidth)return;
 const f=age/snowBurstLife,w=86+68*(1-(1-f)**2);
 c.save();
 c.globalAlpha*=1-f*f;
 c.drawImage(winterArt.snowGiantEffects,0,0,290,248,-w/2,-w*.43-50*f+72*f*f,w,w*.86);
 c.restore();
}
function drawSnowWave(c,phase,dist){
 if(!winterArt.snowGiantEffects.naturalWidth)return;
 const f=1-(1-phase)**2;
 c.globalAlpha*=Math.min(1,(1-phase)*3);
 for(const dir of [-1,1]){
  c.save();c.scale(dir,1);
  for(let i=0;i<3;i++){
   const a=Math.max(0,f-.16*i);
   const w=(62+48*Math.sin(phase*Math.PI))*(1-.17*i),h=w*238/339;
   c.drawImage(winterArt.snowGiantEffects,300,0,339,238,a*dist-w/2,5+i*4-h,w,h);
  }
  c.restore();
 }
}
function drawSnowEffect(c,e){
 const p=project(e.x,e.y);
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);
 if(e.winter==='lantern'){c.translate(e.dx,e.dy);drawLanternBurst(c,snowBurstLife-e.ttl)}
 else{
  const span=Math.abs(project(e.x+3,e.y).x-p.x)/p.scale;
  drawSnowWave(c,1-e.ttl/.7,span);
 }
 c.restore();
}
function drawSnowWorld(c){
 let count=0;
 for(const u of units)if(u.hp>0&&!u.venomPending&&lanternBonus(u))count++;
 if(!count)return;
 // The playfield transform already scales these coordinates to the screen and pixel ratio.
 const t=motionTime(),w=1200,h=600;
 c.save();c.fillStyle='rgba(155,210,255,.13)';c.fillRect(0,0,w,h);
 // Moving veils of windblown snow. No rolls from the combat RNG.
 const gust=c.createLinearGradient(0,0,130,200);
 gust.addColorStop(0,'#def5ff00');gust.addColorStop(.5,'#def5ff2b');gust.addColorStop(1,'#def5ff00');
 for(let i=0;i<4;i++){
  c.save();c.translate(0,(i*276+115*t)%1100-330);c.fillStyle=gust;
  c.fillRect(0,-200,w,h);c.restore();
 }
 c.fillStyle='#effcff';
 for(let i=0;i<182+Math.min(count,4)*40;i++){
  const drift=160+i%11*33;
  const x=w-(i*281+t*drift+Math.sin(t*3+i)*13+w)%w,y=(i*197+t*(54+i%9*11))%h;
  c.globalAlpha=.29+.1*(i%6);
  c.fillRect(Math.round(x),Math.round(y),3+i%6,2);
  if(i%3===0)c.fillRect(Math.round(x-4),Math.round(y+2),5,2);
  if(i%9===0)c.fillRect(Math.round(x-10),Math.round(y+4),7,2);
 }
 c.restore();
}
function previewSnowGiant(c,unit,pose,local,phase){
 const breaking=pose==='break',smash=pose==='attack';
 const burstAge=local-.46;
 if(breaking)pose=burstAge<-.1||burstAge>.32?'idle':'hit';
 const age=smash?phase*1.15:pose==='down'?phase*.72:local;
 const frame=pose==='walk'?snowGiantWalk(local*movementSpeed(baseStats(unit,settings()).agi,unit)):snowGiantFrame(pose,age);
 c.save();c.translate(smash?174:210,304);c.scale(1.48,1.48);
 drawSnowGiant(c,unit,frame);
 if(breaking&&unit.lanternBroken){c.translate(-31,-146);drawLanternBurst(c,burstAge)}
 if(smash&&age>=snowFistImpact&&age<snowFistImpact+.7){
  c.translate(62,0);drawSnowWave(c,(age-snowFistImpact)/.7,58);
 }
 c.restore();
}
