// A single, non-piercing projectile. Range belongs to the move, not the current gap.
// Keep ground effects, attacks appearing at the target, beams that pierce, and AoE out.
const singleProjectiles=new Set([
 'urushiScratch','urushiClaw',
 'pistol','shot','support','robotShot','smg','kirin','sisterShot','snowball',
 'giftShot','eggThrow','icicle','thunderShock','lightBeam'
]);
function coverableShot(u,kind,mods=[]){
 if(u.type==='meta'||mods.includes('secret'))return false;
 if(kind==='normal')return !meleeReach(u,normalAttackRange(u))&&u.weapon!=='blaster';
 return singleProjectiles.has(kind);
}

// 飛翔中の弾や扇状の射撃は味方の壁を通る。着弾後の爆風などは両軍の壁で遮る。
const shotFans=new Set(['hayatoFan','metalBurst','tiger','eggFire','eggIce','superStrike','inkWave','eruption']);
function rayWall(u,t,origin,kind,mods,profile=attackProfile(u,kind,mods)){
 const shot=shotFans.has(kind)||(profile?.tags.includes('遠隔')&&!profile.checks?.includes('範囲'));
 return shot?shotWall(u,t,origin):attackWall(u,t,origin);
}

// 射手は射程内で一方的に撃てる場所を維持。近接役は標的に近づく経由点だけを使う。
function coverPosition(u,target,range,melee,enemies){
 if(!iceWalls.length||u.order||u.controlled||target.side==null||target.side===u.side||
    (tacticOf(u)??'auto')!=='auto'||u.counterQueue?.length||soboroFleeing(u))return;
 if(!iceWalls.some(w=>w.ownerSide===u.side))return;
 const gap=distance(u,target);
 if(melee){
  if(gap<=range+.45||u.wallTarget&&iceWalls.includes(u.wallTarget))return;
 }else if(gap>range+2||!hasRangedAttack(u)||equipped(target,'wallMaster'))return;

 // 接近時は敵の射手を基準に選ぶ。敵の壁はその射手を遮らない。
 let threat=target;
 if(melee){
  let bestDistance=Infinity;
  for(const v of enemies){
   const d=distance(u,v);
   if(d>=bestDistance||!hasRangedAttack(v)||equipped(v,'wallMaster'))continue;
   threat=v;bestDistance=d;
  }
  if(bestDistance===Infinity)return;
 }
 if(!melee&&gap<=range&&!shotWall(u,target)&&shotWall(threat,u)?.ownerSide===u.side)return u;
 let best,score=Infinity;
 for(const wall of iceWalls){
  if(wall.ownerSide!==u.side||Math.abs(u.x-wall.x)>2.5)continue;
  const dir=Math.sign(threat.x-wall.x);
  if(!dir||dir*(u.x-wall.x)>=0)continue;
  const x=wall.x-dir*.46;
  // 接近中は壁際に着いたら通常の迂回に戻す。壁の両端にも射撃位置を設ける。
  if(melee&&Math.abs(u.x-wall.x)<.55)continue;
  const lo=wall.lo+.18,hi=wall.hi-.18;
  for(const y of [Math.max(lo,Math.min(hi,u.y)),wall.y,lo,hi]){
   const p={x,y},walk=distance(u,p),remaining=distance(p,target);
   if(walk>2||!inField(p)||!clearFooting(u,p)||blockedWall(u,p))continue;
   if(melee){
    if(remaining>gap-.3||walk+remaining>gap+.65)continue;
   }else if(remaining>range||shotWall(u,target,p))continue;
   if(shotWall(threat,p)!==wall||units.some(v=>v!==u&&onBattlefield(v)&&distance(v,p)<.55))continue;
   const cost=melee?walk+remaining:walk;
   if(cost<score){best=p;score=cost}
  }
 }
 return best;
}

function onBattlefield(u){return u.hp>0&&!u.ambush&&!u.faint&&!u.venomPending}
const shotRadius=.34;
function shotTarget(u,target,from=u){
 if(target.side===u.side)return target;
 const dx=target.x-from.x,dy=target.y-from.y,len2=dx*dx+dy*dy;
 if(!len2)return target;
 const wall=shotWall(u,target,from);
 let first=target,limit=wall?(wall.x-from.x)/dx:1;
 for(const v of units){
  if(v===target||v.side===u.side||!onBattlefield(v))continue;
  const x=v.x-from.x,y=v.y-from.y;
  const k=(x*dx+y*dy)/len2;
  // Strictly between the muzzle and the target (or the intervening wall).
  if(k<=0||k>limit||k===limit&&(first===target||v.id>=first.id))continue;
  if((x-k*dx)**2+(y-k*dy)**2>shotRadius**2)continue;
  first=v;limit=k;
 }
 return first;
}

const coverRange=3;
function hasCovering(u){return u.type==='hamcel'||u.type==='hakurato'||u.type==='luster'}

// One snapshot per simulation step. Never ask another unit to run its tactic while
// deciding whom to protect. A redirected shot is not an intention for the next step.
const guardPlans=new Map();
function guarding(u){
 return tacticOf(u)==='guard'&&!u.controlled&&!soboroFleeing(u)&&(!u.order||u.order.kind==='select');
}
// みかたをまもれとスニーク・アタックで同じ標的を参照する。作戦の実行や再抽選は行わない。
function threatTarget(enemy,candidates){
 if(enemy.controlled||enemy.stun>0||enemy.eruptionFlight||isHeld(enemy)||enemy.venomCasting)return null;
 const replyTo=pendingCounter(enemy);
 if(replyTo)return replyTo;
 const fleeing=soboroFleeing(enemy);
 if(!fleeing&&enemy.order?.kind==='move')return null;
 if(enemy.type==='taroman')return taroAttackPlan(enemy).target;
 if(enemy.winterCast)return enemy.winterCast.kind==='general'?null:enemy.winterCast.target;
 if(enemy.haloCast)return enemy.haloCast.target;
 if(enemy.stolenShot)return enemy.stolenShot.target;
 if(enemy.duoCast&&(enemy.duoCast.done||!duoMoves[enemy.duoCast.key].range))return null;
 candidates??=attackCandidates(enemy);
 const locked=enemy.chargeTarget??enemy.holdLink?.targetId??enemy.flurryCast?.targetId??
  enemy.diaryCast?.targetId??enemy.duoCast?.target;
 if(locked!=null)return candidates.find(v=>v.id===locked);
 if((!fleeing&&wantsBox(enemy))||enemy.winterPlan==='general'||duoMoves[enemy.duoPlan?.key]?.range===0)return null;
 return attackTarget(enemy,candidates);
}
function refreshGuardPlans(){
 guardPlans.clear();
 const guards=units.filter(v=>onBattlefield(v)&&guarding(v));
 if(!guards.length)return;
 // Only the player team can set tactics. Enemies use their committed target or
 // the same nearest-target rule as an ordinary turn, including decoys.
 const side=guards[0].side;
 const allies=units.filter(v=>v.side===side&&onBattlefield(v)).map(decoyFor).filter(directlyTargetable);
 const threats=[];
 for(const enemy of units){
  if(enemy.side===side||!onBattlefield(enemy)||!directlyTargetable(decoyFor(enemy)))continue;
  const ally=threatTarget(enemy,allies);
  if(ally&&ally.side===side&&ally.ownerId==null&&onBattlefield(ally))threats.push({ally,enemy});
 }
 for(const u of guards){
  let best,dist=Infinity,gap=Infinity;
  for(const pair of threats){
   if(pair.ally===u)continue;
   const d=distance(u,pair.ally),reach=distance(pair.ally,pair.enemy);
   if(d<dist||d===dist&&reach<gap){best=pair;dist=d;gap=reach}
  }
  if(best)guardPlans.set(u,best);
 }
}
function guardPlan(u){
 const pair=guardPlans.get(u);
 if(!pair||!guarding(u)||pair.ally.side!==u.side||pair.enemy.side===u.side)return null;
 if(!onBattlefield(pair.enemy)||!onBattlefield(pair.ally))return null;
 return pair;
}
function activeTactic(u){
 if(!u.controlled&&soboroFleeing(u))return 'flee';
 const choice=tacticOf(u);
 return choice==='guard'&&!guardPlan(u)?'auto':choice;
}

// Get between the two bodies, remaining in covering range when possible.
// Only select walkable positions; the regular steering code routes around walls and over stairs.
function guardPosition(u,ally,enemy,range){
 const gap=distance(ally,enemy);
 if(!gap)return {x:ally.x,y:ally.y};
 const margin=Math.min(.65,gap/2);
 const max=hasCovering(u)?Math.min(gap-margin,coverRange-.15):gap-margin;
 const dx=(enemy.x-ally.x)/gap,dy=(enemy.y-ally.y)/gap;
 // Keep the enemy identity for third-party movement penalties during the approach.
 const point=d=>({x:ally.x+dx*d,y:ally.y+dy*d,id:enemy.id,side:enemy.side});
 // Enter the line by the shortest path first, then close to attack range along it.
 const projected=(u.x-ally.x)*dx+(u.y-ally.y)*dy;
 const closest=Math.max(margin,Math.min(max,projected));
 const offset=distance(u,point(closest))>shotRadius
  ?closest:Math.min(max,Math.max(closest,gap-range*.88));
 for(let d=offset;d>0;d-=.2){
  const p=point(d);
  if(inField(p)&&!blockedWall(ally,p)&&(!hasCovering(u)||clearFooting(ally,p)))return p;
 }
 return {x:ally.x,y:ally.y};
}
