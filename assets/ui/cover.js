// A single, non-piercing projectile. Range belongs to the move, not the current gap.
// Keep ground effects, attacks appearing at the target, beams that pierce, and AoE out.
const singleProjectiles=new Set([
 'pistol','shot','support','robotShot','smg','kirin','sisterShot','snowball',
 'giftShot','eggThrow','icicle','thunderShock','lightBeam'
]);
function coverableShot(u,kind,mods=[]){
 if(u.type==='meta'||mods.includes('secret'))return false;
 if(kind==='normal')return !meleeReach(u,normalAttackRange(u))&&u.weapon!=='blaster';
 return singleProjectiles.has(kind);
}

function onBattlefield(u){return u.hp>0&&!u.ambush&&!u.faint&&!u.venomPending}
const shotRadius=.34;
function shotTarget(u,target,from=u){
 if(target.side===u.side)return target;
 const dx=target.x-from.x,dy=target.y-from.y,len2=dx*dx+dy*dy;
 if(!len2)return target;
 const wall=attackWall(u,target,from);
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
 return tacticOf(u)==='guard'&&!u.controlled&&(!u.order||u.order.kind==='select');
}
function threatTarget(enemy,candidates){
 if(enemy.controlled||enemy.stun>0||isHeld(enemy)||enemy.venomCasting||enemy.order?.kind==='move')return null;
 if(enemy.winterCast)return enemy.winterCast.kind==='general'?null:enemy.winterCast.target;
 if(enemy.haloCast)return enemy.haloCast.target;
 if(enemy.duoCast&&(enemy.duoCast.done||!duoMoves[enemy.duoCast.key].range))return null;
 const locked=enemy.chargeTarget??enemy.holdLink?.targetId??enemy.flurryCast?.targetId??
  enemy.diaryCast?.targetId??enemy.duoCast?.target;
 if(locked!=null)return candidates.find(v=>v.id===locked);
 if(wantsBox(enemy)||enemy.winterPlan==='general'||duoMoves[enemy.duoPlan?.key]?.range===0)return null;
 return orderTarget(enemy)||nearest(enemy,candidates);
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
