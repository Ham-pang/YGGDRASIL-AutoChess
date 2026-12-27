// Run with Playwright in an isolated page. No player saves or telemetry.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function main(){
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true});
 try{
  const p=await browser.newPage({offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.yggBenchmark=true;window.requestAnimationFrame=()=>0});
  await p.goto(pathToFileURL(path.resolve(__dirname,'..','index.html')).href);
  await p.evaluate(()=>{
   mode='rogue';
   sound.play=sound.scene=()=>{};
   window.setupParty=(...keys)=>{
    run={phase:'prep',level:2,losses:0,sharedFactor:0,owned:[],party:[],relics:[],positions:{},
     stage:{ids:[byKey.zeed],name:'Test',terrain:'city',shape:0}};
    for(const key of keys)gainUnit(byKey[key]);
   };
   window.check=(pass,description)=>{if(!pass)throw Error(description)};
   window.deployTest=()=>{
    run.phase='prep';prepareRoster();
    return units=roster.map(u=>battleUnit(u,settings()));
   };
   window.rollsFor=(...values)=>{
    rng=()=>{check(values.length,'extra die');return (values.shift()-.5)/6};
    return ()=>{check(values.length===0,'unused dice: '+values);rng=()=>.49};
   };
   const light=templates.filter(u=>unitStars(u)===2).map(u=>u.type).sort();
   check(light.join(',')==='badassElectroRat,carol,girl,workBot,zeed','cost 2');
   check(basics.every(i=>unitStars(templates[i])===1),'cost 1');
   setupParty('kyle','hamcel','luster','soboro','apostle');
   run.party=[0,1,2,3,4]; // Old save, including a fourth full-price PC.
   run.positions[0]={x:1,y:2};
   showRun();
   check(partyStars()===10&&run.party.join()==='0,1,2,4'&&run.owned.length===5,'migrate');
   const stars=i=>document.querySelector('.lineupCard[data-slot="'+i+'"] .starredFace img + .unitStars').textContent;
   check(stars(0)==='★★★'&&stars(3)==='★★★'&&stars(4)==='★','stars below active and reserve portraits');
   check(unitCard(byKey.zeed,()=>{}).querySelector('.cardArt img + .unitStars').textContent==='★★','two-star starter');
   const select=i=>document.querySelector('.lineupCard[data-slot="'+i+'"] .unitSelect').click();
   select(3);select(4);
   check(run.party.join()==='0,1,2,4','over-budget swap');
   check(document.querySelector('.formation .swapHint').textContent.includes('★★★以上'),'required stars');
   select(0);
   check(run.party.join()==='3,1,2,4'&&run.positions[3]?.x===1,'swap + position');
   select(3);select(0);
   check(run.party.join()==='1,2,4,0','reserve and deploy');
   setupParty(...Array(34).fill('apostle'));
   storeRun();run=readRun();
   showRun();
   check(run.owned.length===34&&run.party.length===10&&document.querySelectorAll('.lineupCard').length===34,'reserve beyond ten');
   for(const count of [10,11,17,25,30]){
    run.starUpgrades=count-10;
    run.party=fitParty(run.owned.map((_,i)=>i));
    for(const terrain of ['city','plant']){
     run.stage.terrain=terrain;
     prepareRoster();
     const team=roster.filter(u=>u.side===0);
     check(team.length===count&&team.every(u=>inDeployment(u,0)&&team.every(v=>v===u||distance(u,v)>.6)),terrain+' '+count);
     rememberPositions();
    }
   }
   check(!canExpandParty(),'deployment limit is independent of ownership');
  });
  console.log('Stars, old saves, swaps, 34 owned and 10–30 deployed OK');
  await p.evaluate(()=>{
   setupParty(...Array(10).fill('mohawk'));
   run.phase='shop';showRun();
   run.sharedFactor=4;
   document.querySelector('.shopTabs [data-page=hire]').click();
   for(const key of ['hire','randomHire'])document.querySelector('[data-shop-key='+key+']').click();
   check(!document.querySelector('.dismissDialog')&&run.sharedFactor===0&&run.owned.length===12&&run.party.length===10,'immediate hires');
   check(document.querySelector('.rosterManager strong').textContent==='所持 12人','roster heading');
   run.shop.pendingHire={i:byKey.apostle,cost:2,pickup:false};
   storeRun();run=readRun();showRun();
   run=readRun();showRun();
   check(run.owned.length===13&&run.owned[12]===byKey.apostle&&!run.shop.pendingHire&&run.sharedFactor===0,'resume paid hire once');
   document.querySelector('.rosterManager button').click();
   document.querySelector('.dismissList button:last-child').click();
   document.querySelector('.dismissActions button:last-child').click();
   check(run.owned.length===12&&run.party.length===10,'voluntary dismissal');
   for(const [i,id] of [byKey.girl,byKey.hamcel].entries()){
    run.phase='event';run.event={id:'handyman',result:{}};
    eventHire(id,'Test');
    if(i){run.event.awaitingSwap=true;storeRun();run=readRun();showRun()}
    else finishInterlude();
    check(run.phase==='route'&&run.owned.length===13+i&&run.owned.at(-1)===id&&!document.querySelector('.dismissDialog'),'event hire '+i);
   }
  });
  console.log('Unlimited shop and event hires, pending saves and voluntary dismissal OK');
  await p.evaluate(()=>{
   for(const [support,face] of [['girl',2],['carol',3],['ushiro',2]]){
    setupParty('mohawk',support);
    if(support==='ushiro')run.researchSupport=1;
    run.phase='event';run.event={id:'lostCat',line:0};showRun();
    document.querySelector('.skipEvent').click();
    const panel=document.querySelector('.alleyPanel'),select=panel.querySelector('select');
    select.value='0';
    check(panel.textContent.includes('【8以下】')&&select.selectedOptions[0].text.includes('威圧 6＋1D6')&&!select.textContent.includes('魔性'),'lost cat preview');
    const done=rollsFor(face);
    panel.querySelector('.primary').click();done();
    check(run.event.result.success===(face===2)&&run.event.result.report.includes('8以下で成功'),'inclusive goal');
    document.querySelector('.skipEvent').click();
    check(run.owned.includes(byKey.hakurato)===(face===2)&&run.relics.includes('fearsomeFace')===(face===3),'lost cat outcome');
    const normal=rollsFor(2,2,2);
    check(resolveEventSkill(0,'威圧',null,15,false,{id:'collector'}).dice===3,'magic support on other checks');
    normal();
   }
   setupParty('kagami');
   const [k]=deployTest();
   const expected={力技:7,威圧:7,観察眼:16,察知:11,知識:20,技術:18,隠密:8,俊敏:7,話術:13,読心:17,閃き:8,幸運:4};
   for(const [rage,bonus] of [[35,4],[90,8],[120,12]]){
    k.rageNow=rage;
    const checks=derive(k).exploration.checks;
    check(Object.keys(expected).every(name=>checks[name]===expected[name]),'monk skills '+rage);
    check(railSpeed(k)-enhanced(rage)===bonus,'monk initiative '+rage);
   }
  });
  console.log('Hakurato at 8 and 9, magic support, Kagami skills and initiative OK');
  await p.evaluate(()=>{
   function duel(type,kind,guard=false){
    setupParty('kagami');run.stage.ids=[byKey[type]];
    const [k,u]=deployTest();
    u.x=5;k.x=kind==='normal'?4:3;u.y=k.y=2;
    k.cd=u.cd=3;
    if(guard)u.guards=1;
    attack(u,k,false,kind);
    return {k,u,shot:effects.find(e=>e.mirrorShot)};
   }
   const {k,u,shot}=duel('officer','pistol');
   check(!k.mirrorTrap&&k.hp===k.s.hp&&u.stunKind==='mirror'&&shot?.meet>0,'ranged trap');
   check(!(u.hitUntil>time)&&u.mirrorHitAt===shot.impact&&shot.impact>shot.meet,'deferred hit');
   const hp=u.hp;
   for(let i=0;i<12;i++)tick(.05);
   check(u.hitUntil>time&&u.hp===hp&&hp<u.s.hp,'one hit on return');
   check(!duel('officer','pistol',true).shot&&effects.some(e=>e.muzzle),'guarded stop resumes the original shot');
   check(!duel('mohawk','normal').shot&&effects.some(e=>e.sprite==='mind'),'melee trap');
   check(duel('snowGolem','snowball').shot?.meet===0,'snowball returns without a second outbound flight');
  });
  console.log('Kagami shot return, hit timing, resisted stop, melee and thrown attacks OK');
  await p.evaluate(()=>{
   setupParty('kyle','hamcel','apostle');
   prepareRoster();
   units=roster.map(u=>battleUnit(u,settings()));
   startChristmasTrio(settings());
   const [kyle,hamcel,generic,enemy]=units,tony=units.find(u=>u.type==='tony');
   rng=()=>0;
   check(kyle.factorD===5&&tony.factorD===5,'initial factors');
   const startRage=kyle.rageNow;
   spendPP(kyle,5);
   check(kyle.factorD===5&&kyle.rageNow===startRage+5,'ordinary PP use');
   kyle.factorD=0;tony.pp=0;
   check(!activationReady(tony,4)&&tony.pp===2&&kyle.factorD===-2,'PPB on failure');
   tryRecoveryB(tony);
   check(kyle.factorD===-4&&tony.pp===4,'PPB with negative balance');
   critical(kyle,100);
   check(kyle.factorD===-3,'threshold reward still applies');
   hamcel.hp=5;hamcel.factorD=0;tryRecoveryB(hamcel);
   check(hamcel.hp===7&&hamcel.factorD===-2,'HPB');
   generic.hp=generic.pp=1;tryRecoveryB(generic);recoverOnPPFailure(generic);
   check(generic.hp===1&&generic.pp===1&&generic.factorD===0,'generic');
   enemy.factorD=0;hurt(enemy,enemy.hp);
   check(enemy.hp===2&&enemy.factorD===-3,'enemy revival');
   hurt(enemy,enemy.hp);
   check(enemy.hp===0&&enemy.factorD===-3,'revival limit');
   hurt(tony,tony.hp);
   check(tony.hp===2&&kyle.factorD===-6&&kyle.reviveUsed,'shared revival');
   unitCondition(0).hpMissing=5;
   check(!recoverBeforeStage(0,'hpMissing')&&run.sharedFactor===0,'no overdraft in prep');
  });
  console.log('PP spending, HPB, PPB, revival and shared factor balance OK');
  await p.evaluate(()=>{
   setupParty('hamcel','zeed','kyle','girl','soboro');
   prepareRoster();
   units=roster.map(u=>battleUnit(u,settings()));
   const [hero,zeed,kyle,girl]=units;
   Object.assign(hero,{hp:3,pp:4,factorD:-2,rageNow:87,dealt:11});
   Object.assign(zeed,{hp:0,pp:1,factorD:-1,rageNow:98});
   Object.assign(kyle,{hp:0,faint:{hp:3},pp:2,factorD:0,rageNow:60});
   Object.assign(girl,{factorD:0,rageNow:59});
   Object.assign(unitCondition(4),{hpMissing:20,ppMissing:20});
   // One shared 4, then 1+2+3+4 for the hero, 1+1 for Zeed, four reserve dice.
   const rolls=[4,1,2,3,4,1,1,1,1,1,1];
   rng=()=>{check(rolls.length,'unexpected roll');return (rolls.shift()-.5)/6};
   afterBattle(0);
   rng=()=>0;
   const [a,b,c,d,e]=run.owned.map((_,i)=>nextDeployment(i));
   check(!rolls.length&&a.hp===7&&a.pp===8&&b.hp===5&&b.pp===5&&c.hp===7&&c.pp===6,'shared recovery');
   check(d.hp===d.maxHP&&d.pp===d.maxPP&&e.c.hpMissing===20-F(templates[byKey.soboro].p[1]/3)-2,'caps and reserves');
   check(a.c.bonus===20&&a.c.factor===3&&a.c.depth===0&&hero.factorD===-2,'debt before MVP, raw record');
   check(b.c.depth===1&&b.c.bonus===0&&b.c.factor===1,'debt reaches 100%');
   check(c.c.bonus===5&&d.c.bonus===0&&a.c.haloSize===4,'no rage reduction, headcount for halo');
   check(run.restReport.some(s=>s.includes('4D6')&&s.includes('＋10％')),'penalty report');
   setupParty('aaron');
   prepareRoster();units=roster.map(u=>battleUnit(u,settings()));
   const u=units[0];u.factorD=0;
   hurt(u,u.hp);
   check(u.factorD===-3&&u.hp===2,'no spending negative remainder');
   const before=JSON.stringify(run.conditions);
   afterBattle(1);
   check(before===JSON.stringify(run.conditions),'loss restores previous state');
  });
  assert.deepEqual(errors,[]);
  console.log('Scene recovery, debt dice, carry, depth, rewards and retry OK');
  await p.evaluate(()=>{
   setupParty('zeed');
   for(const [n,cost] of [[0,3],[19,3],[20,4],[40,4],[-1,2]]){
    const [ally,enemy]=deployTest();
    for(const u of [ally,enemy]){
     u.factorD=0;
     const finish=rollsFor(...(n<0?[3,3]:[]),2,3);
     hurt(u,u.hp+n);
     finish();
     check(u.hp===(n<0?6:5)&&!u.faint&&u.factorD===-cost,'revival threshold '+n);
    }
   }
   const [ally]=deployTest();
   ally.factorD=0;ally.armor=2;
   const finish=rollsFor(2,3);
   hurt(ally,ally.hp+21,{physicalAttack:true});
   finish();
   check(ally.factorD===-3,'use damage after armor');
  });
  console.log('Both teams: revival at 0, -19, -20, below -20, faint, armor OK');
  await p.evaluate(()=>{
   setupParty('apostle','apostle','totori');
   run.positions[2]={x:2,y:3};
   const first=unitCondition(0),second=unitCondition(1);
   let [a,b]=deployTest();
   hurt(a,a.hp+20);hurt(b,b.hp+19);
   check(a.fatalHP===-20&&b.fatalHP===-19,'raw HP');
   // One die for the second patient only, then 15+2 fails, 15+2 fails, 15+3 succeeds.
   let finish=rollsFor(2,2,2,3,4);
   afterBattle(0);finish();
   check(run.owned.length===2&&unitCondition(0)===second&&!first.rescues&&second.rescues===1,'same-name patients');
   check(run.party.join()==='0,1'&&run.positions[1].y===3&&nextDeployment(0).hp===5,'slot migration');
   check(run.rescueReport.includes('蘇生成功')&&run.rescueReport.includes('ロスト'),'result');
   enterRewards();
   check(document.querySelector('#journey .rescueSummary').textContent===run.rescueReport,'shop result');
   run=readRun();
   check(unitCondition(0).rescues===1,'rescue count saved');
   [a]=deployTest();hurt(a,a.hp);
   finish=rollsFor(1,4,3); // 19 would have saved this unit last time.
   afterBattle(0);finish();
   check(run.owned.length===1&&run.owned[0]===byKey.totori,'target 20, HP exactly zero');
   setupParty('mohawk','kagami');
   run.party=[0];run.relics=['socrates'];
   [a]=deployTest();hurt(a,a.hp);
   finish=rollsFor(1,6,2,4,4,3,2,2,2,2);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&unitCondition(1).factor===1,'bench rescuer, 20+3D6, double success');
   setupParty('mohawk','tomi','saki');
   run.party=[0,1];
   [a,b]=deployTest();b.pp=5;hurt(a,a.hp+20);
   finish=rollsFor(2,3,3,3,3,3);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&nextDeployment(1).pp===3,'spend boost PP before recovery');
   setupParty('mohawk','girl','tomi');
   [a,,b]=deployTest();b.pp=4;hurt(a,a.hp+20);
   finish=rollsFor(2,2,2,4);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&nextDeployment(2).pp===8,'support dice, PP not yet recovered');
   setupParty('mohawk','kyle');
   [a,b]=deployTest();startChristmasTrio(settings());
   hurt(a,a.hp+20);b.hp=0;
   finish=rollsFor(3);
   afterBattle(0);finish();
   check(run.owned.length===1&&run.rescueReport.includes('ロスト'),'no rescuer, companions excluded');
   setupParty('mohawk');
   [a]=deployTest();hurt(a,a.hp+20);
   finish=rollsFor(3);afterBattle(0);finish();
   check(runEnding()==='lost'&&!run.owned.length,'no surviving owned unit');
   enterRewards();
   check(run.phase==='lost'&&document.querySelector('#journey .rescueSummary').textContent.includes('ロスト'),'loss report');
   for(const winner of [1,null,0]){
    setupParty('mohawk','totori');
    [a]=deployTest();a.hp=0;
    if(winner===0)a.faint={hp:3};
    finish=rollsFor(...(winner===0?[3]:[]));
    afterBattle(winner);finish();
    check(!run.rescueReport&&!unitCondition(0).rescues&&run.owned.length===2,'skip losses, draws and faints');
   }
  });
  console.log('Rescue limits, carry, modifiers, duplicates, losses and reserves OK');
  await p.evaluate(()=>{
   setupParty('kyle','hamcel','luster','apostle','zeed','mohawk');
   check(!expandParty(),'no purchases outside shop');
   run.phase='shop';showRun();
   run.sharedFactor=11;
   showRun();
   const stock=run.shop.stock.join();
   document.querySelector('.shopTabs [data-page=party]').click();
   const buy=()=>document.querySelector('[data-shop-key=expand]');
   const select=i=>document.querySelector('.shopList .lineupCard[data-slot="'+i+'"] .unitSelect').click();
   select(4);select(3);
   check(run.party.join()==='0,1,2,3','shop swap too heavy');
   buy().click();select(4);select(3);
   check(partyStars()===11&&run.sharedFactor===6&&run.party.join()==='0,1,2,4','shop expansion + swap');
   buy().click();select(5);
   check(buy().disabled&&!expandParty()&&run.sharedFactor===1&&partyStars()===12,'no unpaid expansions');
   check(run.shop.stock.join()===stock&&relicPrice()===5,'unchanged relic stock and price');
   run=readRun();showRun();
   check(run.shop.page==='party'&&partyStarLimit()===12&&partyStars()===12,'shop resume');
   run.phase='prep';showRun();
   check(partyStars()===12&&run.party.length===5,'deployment capacity retained');
   setupParty('kyle');check(partyStarLimit()===10,'new run');
  });
  console.log('Shop formation, purchases, insufficient funds, save and new run OK');
  await p.evaluate(()=>{
   let seed=77;
   rng=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
   for(const level of [4,5,6,7,8]){
    const draws=Array.from({length:50},()=>encounterOptions(level));
    const stages=draws.flat().filter(s=>s.name==='螻蛄連合');
    check(draws.every(options=>options.length===3&&options.filter(s=>s.name==='螻蛄連合').length<=1),'route count');
    check(!!stages.length===(level>=5&&level<=7),'level '+level);
    if(!stages.length)continue;
    for(const s of stages){
     const ids=s.ids.slice();
     tuneEncounter(s,level);tuneEncounter(s,level);
     check(s.ids.join()===ids.join()&&ids[0]===byKey.aaron&&ids[1]===byKey.zeed,'fixed pair and save');
     check(ids.slice(2).every(i=>basics.includes(i)&&hasAffiliation(templates[i],'世紀末覇者')),'faction');
     check(ids.reduce((n,i)=>n+unitStars(templates[i]),0)==={5:7,6:10,7:15}[level],'stage stars');
    }
    check(new Set(stages.map(s=>s.ids.join())).size>1,'random escorts');
    run.stage=stages[0];run.level=level;
    const current=run.stage.ids.slice();
    const old=current.concat(Array({5:3,6:2,7:0}[level]).fill(byKey.mohawk));
    run.stage.ids=old;
    run.routes=[run.stage];
    run.phase='prep';storeRun();
    const resumed=readRun();
    check([resumed.stage,...resumed.routes].every(s=>s.ids.join()===current.join()),'adjust existing escorts without reroll');
    run.phase='shop';storeRun();
    check(readRun().stage.ids.join()===old.join(),'keep completed battles intact');
    run=resumed;
    for(const terrain of ['city','plant']){
     run.stage.terrain=terrain;prepareRoster();
     const enemies=roster.filter(u=>u.side===1);
     check(enemies.length===run.stage.ids.length&&enemies.every(u=>enemies.every(v=>v===u||distance(v,u)>.6)),'enemy placement');
    }
   }
  });
  console.log('Alliance routes, faction, star totals and placement OK');
  await p.evaluate(()=>{
   setupParty('zeed');
   run.level=9;run.stage={...run.stage,name:'固有PC部隊',ids:pcs.slice(0,5)};
   run.routes=[run.stage];storeRun();
   const old=readRun();
   check(old.stage.name==='★２以上の部隊'&&old.routes[0].name===old.stage.name,'legacy encounter name');
   check(tuneEncounter(old.stage,9).ids.length===6,'retain legacy encounter upgrade');

   const original=templates.map(unitKey).join();
   discoveries.units=templates.map(unitKey);
   openUnitGuide();
   const root=$('guideBody'),tabs=()=>[...root.querySelectorAll('.unitPages button')];
   const cards=()=>[...root.querySelectorAll('.unitGrid:first-child tbody tr')];
   const sort=value=>{
    const select=root.querySelector('.unitSort select');
    select.value=value;select.dispatchEvent(new Event('change'));
   };
   check(root.querySelector('.unitSort select').value==='faction','default guide order');
   check(tabs().map(b=>b.dataset.category).join()==='star1,star2,star3,boss','guide tabs');
   for(const [i,tab] of tabs().entries()){
    tab.click();
    const members=templates.filter(u=>i===3?unitCategory(u)==='boss':
     !['boss','summon'].includes(unitCategory(u))&&unitStars(u)===i+1);
    const list=cards(),factions=list.map(tr=>tr.cells[2].textContent);
    check(list.length===members.length&&list.every(tr=>tr.cells[1].textContent.startsWith(unitLabel(members[0]))),'guide group '+i);
    check(factions.every((s,j)=>!j||factions[j-1].localeCompare(s,'ja')<=0),'faction order '+i);
    check(!!root.querySelector('.summonTitle')===(i===0),'separate summons');
   }
   tabs()[1].click();sort('name');
   const names=()=>cards().map(tr=>tr.querySelector('button span:last-child').textContent);
   const sorted=names(),ids=new Map(cards().map((tr,i)=>[sorted[i],tr.dataset.number]));
   check(sorted.join()===sorted.slice().sort((a,b)=>a.localeCompare(b,'ja',{numeric:true})).join(),'name order');
   cards()[0].querySelector('button').click();$('guideBack').click();
   check(tabs()[1].classList.contains('primary')&&names().join()===sorted.join(),'detail returns to same sorted tab');
   sort('number');
   check(cards().every((tr,i)=>+tr.dataset.number===i+1&&ids.get(names()[i])===tr.dataset.number),'fixed numbers');
   discoveries.units=[unitKey(templates[byKey.carol])];
   openUnitGuide();sort('unlocked');
   check(cards()[0].textContent.includes('キャロル')&&cards().slice(1).every(tr=>tr.classList.contains('locked')),'unlocked first');
   check(templates.map(unitKey).join()===original&&discoveries.units.length===1,'sorting preserves data');
   $('guide').close();
  });
  assert.deepEqual(errors,[]);
  console.log('Star tabs, summons, sorting, locked units and saved encounter names OK');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
