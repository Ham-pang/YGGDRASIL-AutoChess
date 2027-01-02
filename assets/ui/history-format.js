'use strict';

// The browser and the collection Worker accept the same file format.
globalThis.yggHistoryFormat=(()=>{
 const schema='ygg-play-v2',maxRows=24,maxBytes=192*1024;
 const isId=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
 const token=v=>typeof v==='string'&&v.length<=128;
 const tokens=v=>Array.isArray(v)&&v.length<=128&&v.every(token);
 const routeOk=v=>token(v?.name)&&token(v.terrain)&&tokens(v.enemies)&&tokens(v.extra);
 const profileOk=v=>token(v?.key)&&Number.isInteger(v.member)&&Number.isFinite(v.hp)&&Number.isFinite(v.pp);
 const rd=n=>Number.isSafeInteger(n)&&n>=0;
 const optionalRd=n=>n===undefined||rd(n);
 const fundsPair=(v,min)=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isSafeInteger(n)&&n>=min);
 const usageKeys=['hpBurstRd','ppBurstRd','reviveBurstRd','earnedRd'];
 const campOk=v=>tokens(v?.relics)&&optionalRd(v.funds)&&Array.isArray(v.roster)&&v.roster.every(profileOk);
 // v2 records written before the split have a single, unclassified damage total.
 const hasDamageBreakdown=u=>[u.friendlyDamage,u.selfDamage].every(n=>Number.isFinite(n)&&n>=0);
 const combatantOk=u=>token(u?.key)&&[u.damage,u.healing,u.hpEnd].every(Number.isFinite)&&
  [u.burstDebt,u.haloFunds,u.haloFundsEnd].every(optionalRd)&&
  (u.haloFundsEnd??0)<=(u.haloFunds??0)&&
  (hasDamageBreakdown(u)||u.friendlyDamage===undefined&&u.selfDamage===undefined);
 function valid(r){
  if(r?.schema!==schema||!isId(r.id)||!token(r.version)||!Number.isSafeInteger(r.at)||r.at<0||r.at>8640000000000000)return false;
  if(r.mode==='rogue'){
   if(!Number.isInteger(r.level)||r.level<1||r.level>10||!isId(r.runId))return false;
  }else if(r.mode!=='training'||r.level!==0||r.kind!=='battle')return false;
  if(r.unit&&!profileOk(r.unit))return false;
  if(!optionalRd(r.funds)||r.kind==='eventEnd'&&!optionalRd(r.cost))return false;
  // 第3陣営はステージ固有の増援だけ。初期編成の2陣営には含めない。
  const teamMember=u=>combatantOk(u)&&(u.side===0||u.side===1);
  const reinforcement=u=>teamMember(u)||(u?.side===2&&combatantOk(u)&&(
   (r.terrain==='duchamp'&&u.key==='goldHam/')||(r.terrain==='sumaHome'&&u.key==='suma/')));
  switch(r.kind){
   case 'battle':
    return (r.openingFunds===undefined&&r.closingFunds===undefined||fundsPair(r.openingFunds,0)&&fundsPair(r.closingFunds,-5))&&
     ['win','loss','draw'].includes(r.result)&&Number.isFinite(r.seconds)&&r.seconds>=0&&
     token(r.stage)&&token(r.terrain)&&tokens(r.relics)&&Array.isArray(r.members)&&r.members.length<=50&&
     [0,1].every(s=>r.members.some(u=>u?.side===s))&&r.members.every(teamMember)&&
     (r.reinforcements==null||Array.isArray(r.reinforcements)&&r.reinforcements.every(reinforcement))&&
     r.members.concat(r.reinforcements||[]).every(m=>hasDamageBreakdown(m)===hasDamageBreakdown(r.members[0]))&&
     r.members.concat(r.reinforcements||[]).every(m=>usageKeys.every(k=>r.members[0].hpBurstRd===undefined?m[k]===undefined:rd(m[k])))&&
     (!r.before||campOk(r.before))&&(!r.after||campOk(r.after))&&(!r.options||Array.isArray(r.options)&&r.options.every(routeOk));
   case 'allocate':return Number.isSafeInteger(r.delta)&&r.delta!==0&&rd(r.funds)&&rd(r.balance)&&
    rd(r.funds-r.delta)&&rd(r.balance+r.delta);
   case 'starter':return tokens(r.options);
   case 'routes':return campOk(r)&&Array.isArray(r.options)&&r.options.every(routeOk);
   case 'choice':return campOk(r)&&routeOk(r.stage);
   case 'shop':return campOk(r)&&tokens(r.stock)&&tokens(r.pickup);
   case 'leave':case 'event':case 'eventEnd':return campOk(r);
   case 'buy':return token(r.relic);
   case 'hire':case 'hireDecision':case 'invitation':return token(r.key);
   case 'pick':case 'transfer':case 'boost':case 'treat':case 'dismiss':case 'check':return profileOk(r.unit);
   default:return false;
  }
 }

 // Project onto game fields only. A new local field is never uploaded implicitly.
 const common='schema id kind mode version level runId seq phase balance funds afterBattle choice attempt purchases price hirePrice treatPrice boostPrice key relic cost nextPrice random pickup pending accepted delta stat amount hp pp depth event ambush skill difficulty below total certain doubleSuccess terrain plan seconds result ending';
 const profile='slot member key hp pp maxHP maxPP rage depth factor deployed';
 const member='key side id x y tactic orders hp pp factor rage depth unlimitedPP slot member joined hpEnd ppEnd rageEnd factorEnd status damage friendlyDamage selfDamage healing actions finalTactic transformedDamage burstDebt haloFunds haloFundsEnd '+usageKeys.join(' ');
 function pick(source,keys){
  const out={};
  for(const k of keys.split(' ')){
   const v=source[k];
   if(typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=128||v===null)out[k]=v;
  }
  return out;
 }
 function camp(v){
  return {...pick(v,'funds'),balance:Number.isFinite(v.balance)?v.balance:null,relics:v.relics,roster:v.roster.map(u=>pick(u,profile))};
 }
 function route(s){
  return {...pick(s,'name terrain shape reinforcement'),enemies:s.enemies,extra:s.extra};
 }
 function fighter(u){
  const result={...pick(u,member),stats:pick(u.stats||{},'hp pp def res agi ss hit evade dice hitDice evadeDice')};
  for(const key of ['params','attack']){
   if(Array.isArray(u[key])&&u[key].length<=7&&u[key].every(Number.isFinite))result[key]=u[key];
  }
  return result;
 }
 function forCloud(r){
  if(r?.mode!=='rogue'||!Number.isSafeInteger(r.seq)||r.seq<1||!valid(r))return null;
  const out=pick(r,common);
  // Preserve the calendar day in Japan, without disclosing the play time.
  out.at=Math.floor((r.at+9*3600000)/86400000)*86400000;
  out.dayOnly=true;
  if(r.unit)out.unit=pick(r.unit,profile);
  if(['routes','choice','shop','leave','event','eventEnd'].includes(r.kind))Object.assign(out,camp(r));
  switch(r.kind){
   case 'starter':out.options=r.options;break;
   case 'routes':out.options=r.options.map(route);break;
   case 'choice':out.stage=route(r.stage);break;
   case 'shop':
    if(!tokens(r.available))return null;
    Object.assign(out,{stock:r.stock,available:r.available,pickup:r.pickup});break;
   case 'eventEnd':
    out.options=pick(r.options||{},'choice part action skill method target contact ending passed found helping relic success refused outcome ignored');
    break;
   case 'battle':
    if(!tokens(r.triggered)||!tokens(r.events)||!campOk(r.before)||!campOk(r.after))return null;
    if(r.ending!=null&&!['lost','clear'].includes(r.ending))return null;
    if(r.openingFunds){
     out.openingFunds=r.openingFunds.slice();
     out.closingFunds=r.closingFunds.slice();
    }
    out.settings=pick(r.settings||{},'base mul interval agility');
    Object.assign(out,{stage:r.stage,relics:r.relics,events:r.events,triggered:r.triggered,
     before:camp(r.before),after:camp(r.after),options:r.options?.map(route),
     members:r.members.map(fighter),reinforcements:(r.reinforcements||[]).map(fighter),
     reward:r.reward?pick(r.reward,'level halo overflow sharedAwards'):null});
    break;
  }
  return valid(out)?out:null;
 }
 return {schema,valid,isId,forCloud,maxRows,maxBytes,hasDamageBreakdown};
})();
