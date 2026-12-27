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
   const keysAt=cost=>trainingPool('star'+cost).map(i=>templates[i].weapon||templates[i].type).sort().join();
   check(keysAt(2)==='blaster,ydf','cost 2');
   check(keysAt(3)==='badassElectroRat,carol,girl,workBot,zeed','cost 3');
   check(keysAt(5)==='kyle'&&pcs.every(i=>unitStars(templates[i])===(i===byKey.kyle?5:[byKey.zeed,byKey.badassElectroRat].includes(i)?3:4)),'cost 4 and 5');
   check(basics.every(i=>unitStars(templates[i])===(templates[i].type==='ydf'?2:1)),'repeatable costs');
   setupParty('kyle','hamcel','luster','soboro','apostle');
   run.party=[0,1,2,3,4]; // Old save, including a fourth full-price PC.
   run.positions[0]={x:1,y:2};
   showRun();
   check(partyStars()===10&&run.party.join()==='0,1,4'&&run.owned.length===5,'migrate');
   const stars=i=>document.querySelector('.lineupCard[data-slot="'+i+'"] .starredFace img + .unitStars').textContent;
   check(stars(0)==='★★★★★'&&stars(3)==='★★★★'&&stars(4)==='★','stars below active and reserve portraits');
   check(unitCard(byKey.zeed,()=>{}).querySelector('.cardArt img + .unitStars').textContent==='★★★','three-star starter');
   const select=i=>document.querySelector('.lineupCard[data-slot="'+i+'"] .unitSelect').click();
   select(3);select(4);
   check(run.party.join()==='0,1,4','over-budget swap');
   check(document.querySelector('.formation .swapHint').textContent.includes('★★★★以上'),'required stars');
   select(0);
   check(run.party.join()==='3,1,4'&&run.positions[3]?.x===1,'swap + position');
   select(3);select(0);
   check(run.party.join()==='1,4,0','reserve and deploy');
   setupParty(...Array(34).fill('apostle'));
   storeRun();run=readRun();
   showRun();
   check(run.owned.length===34&&run.party.length===10&&document.querySelectorAll('.lineupCard').length===34,'reserve beyond ten');
   for(const count of [10,11,15,16,25,30]){
    run.starUpgrades=count-10;
    run.party=fitParty(run.owned.map((_,i)=>i));
    for(const terrain of ['city','plant']){
     run.stage.terrain=terrain;
     prepareRoster();
     const team=roster.filter(u=>u.side===0);
     check(team.length===Math.min(15,count)&&team.every(u=>inDeployment(u,0)&&team.every(v=>v===u||distance(u,v)>.6)),terrain+' '+count);
     rememberPositions();
    }
   }
   check(!canExpandParty(),'deployment limit is independent of ownership');
   run.party=run.owned.slice(0,30).map((_,i)=>i);
   showRun();
   check(partyStarLimit()===30&&run.party.length===15&&run.owned.length===34,'trim legacy lineups, keep reserves');
   select(15);
   check(run.party.length===15&&!run.party.includes(15)&&document.querySelector('.swapHint').textContent.includes('15体'),'full team waits for swap');
   select(1);
   check(run.party.length===15&&run.party.includes(15)&&!run.party.includes(1),'swap at unit cap with stars left');
   gainUnit(byKey.cherry);
   check(run.owned.length===35&&run.party.length===15,'new hire goes to reserves at cap');
  });
  console.log('Star limit, 15 deployed, old saves, full-team swaps and uncapped reserves OK');
  await p.evaluate(()=>{
   setupParty('ydf','blaster','ydf','blaster');
   run.stage.ids=[byKey.ydf,byKey.blaster,byKey.snowGolem];
   const [repeat,once]=shopCandidates().pickup;
   check(partyStars()===8&&run.party.length===4,'two stars each, duplicates deploy');
   check(repeat.length===2&&repeat.includes(byKey.ydf)&&repeat.includes(byKey.blaster)&&!once.length,'guards still in repeat pool');
   check(stageClearReward(run.stage)===3,'repeatable and summon-only units worth 1Rd');
   const team=deployTest().filter(u=>u.side===0);
   check(team.map(u=>u.hp).join()==='36,28,36,28'&&team.every(u=>!holdsFactors(u)),'guard HP and no personal factors');
   for(const u of team)u.hp=0;
   check(resolveRescues(team).size===4,'both guards get rescue checks');
   check(unitGroup(templates[byKey.snowGolem])==='summon'&&!basics.includes(byKey.snowGolem)&&!pcs.includes(byKey.snowGolem),'snow golem summons only');
   run.stage.ids=[byKey.nikolaus];const boss=deployTest().at(-1);
   resetWinter();summonWinter(boss,false);
   const snow=units.at(-1);
   check(snow.type==='snowGolem'&&!holdsFactors(snow)&&snow.winterOwner===boss.id,'Winter General can still summon snow golems');
  });
  console.log('YDF repeatability, HP, rewards and rescues, summon-only snow golem OK');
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
   check(tony.hp===0&&kyle.factorD===-3&&!kyle.reviveUsed,'shared revival cannot cross -5');
   kyle.factorD=-2;tony.hp=tony.s.hp;
   hurt(tony,tony.hp);
   check(tony.hp===2&&kyle.factorD===-5&&kyle.reviveUsed,'shared revival at -5');
   unitCondition(0).hpMissing=5;
   check(!recoverBeforeStage(0,'hpMissing')&&run.sharedFactor===0,'no overdraft in prep');
  });
  console.log('PP spending, HPB, PPB, revival and shared factor balance OK');
  await p.evaluate(()=>{
   setupParty('hamcel','zeed','kyle','girl','soboro');
   run.starUpgrades=5;run.party=fitParty([0,1,2,3,4]);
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
   setupParty('kyle','zeed','apostle','apostle','ydf','mohawk');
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
    if(level===5)check(stages.every(s=>s.ids.length===2),'fixed pair costs seven stars');
    else check(new Set(stages.map(s=>s.ids.join())).size>1,'random escorts');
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
   check(old.stage.name==='★３以上の部隊'&&encounterName('★２以上の部隊')===old.stage.name&&old.routes[0].name===old.stage.name,'legacy encounter name');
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
   check(tabs().map(b=>b.dataset.category).join()==='star1,star2,star3,star4,star5,boss','guide tabs');
   for(const [i,tab] of tabs().entries()){
    tab.click();
    const members=templates.filter(u=>i===5?unitCategory(u)==='boss':
     !['boss','summon'].includes(unitCategory(u))&&unitStars(u)===i+1);
    const list=cards(),factions=list.map(tr=>tr.cells[2].textContent);
    check(list.length===members.length&&list.every(tr=>tr.cells[1].textContent.startsWith(unitLabel(members[0]))),'guide group '+i);
    check(factions.every((s,j)=>!j||factions[j-1].localeCompare(s,'ja')<=0),'faction order '+i);
    check(!!root.querySelector('.summonTitle')===(i===0),'separate summons');
   }
   tabs()[2].click();sort('name');
   const names=()=>cards().map(tr=>tr.querySelector('button span:last-child').textContent);
   const sorted=names(),ids=new Map(cards().map((tr,i)=>[sorted[i],tr.dataset.number]));
   check(sorted.join()===sorted.slice().sort((a,b)=>a.localeCompare(b,'ja',{numeric:true})).join(),'name order');
   cards()[0].querySelector('button').click();$('guideBack').click();
   check(tabs()[2].classList.contains('primary')&&names().join()===sorted.join(),'detail returns to same sorted tab');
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
  await p.evaluate(()=>{
   mode='training';rng=()=>.45;time=1;
   const create=(key,id,side)=>battleUnit({...templates[byKey[key]],id,side,x:4+side,y:2},settings());
   const caster=create('meika',1,0),cherry=create('cherry',2,1),other=create('zeed',3,1);
   units=[caster,cherry];
   const hp=cherry.hp;
   function absorbed(hit){
    const before=cherry.fireCharge;
    cherry.stun=1;hit();
    check(cherry.hp===hp&&cherry.burnTurns===0&&cherry.fireCharge>before,'fire not absorbed');
   }
   absorbed(()=>attack(caster,cherry,true,'fireShow'));
   absorbed(()=>attack(caster,cherry,true,'fireShow',0,false,['fireRing']));
   absorbed(()=>attack(caster,cherry,true,'fireSwim'));
   const trap={owner:caster,kind:'puddle',x:5,y:2};
   absorbed(()=>tickPuddle(trap));
   const before=cherry.fireCharge;
   cherry.x=8;tickPuddle(trap);cherry.x=5;
   absorbed(()=>tickPuddle(trap));tickPuddle(trap);
   check(cherry.fireCharge===before+3,'one absorption on reentry');
   refreshRoundBuff(cherry,'psychicJam');
   cherry.stun=1;attack(caster,cherry,true,'fireSwim');
   check(cherry.hp<hp&&cherry.fireCharge===before+3,'jammed immunity');
   units=[caster,other];other.hp=900;
   for(const kind of ['fireShow','fireSwim']){
    other.stun=1;attack(caster,other,true,kind);
    check(!other.burnTurns,'unmodified moves must not ignite');
   }
   other.stun=1;attack(caster,other,true,'fireShow',0,false,['fireRing']);
   check(other.burnTurns>0&&other.burnDamage===3,'fire ring burn');
  });
  console.log('Meika fire immunity, charge, puddle re-entry, jamming and ignition OK');
  await p.evaluate(()=>{
   mode='rogue';rng=()=>.45;
   setupParty('zeed','ydf','kyle');run.level=1;
   prepareRoster();start();
   const [zeed,guard,kyle,enemy]=units,tony=units.find(u=>u.type==='tony');
   const [blue,red]=battleMorale;
   check(tony&&blue.size===3&&blue.points===150&&red.size===1&&red.points===50,'opening forces');
   const {pp,rageNow}=zeed;
   const margin=value=>(dice=0,con=0)=>value+dice*3.5+con;
   check(boost(zeed,'命中',margin(0))===1&&blue.points===147&&zeed.pp===pp&&zeed.rageNow===rageNow,'AE paid in morale');
   hurt(guard,guard.hp+50);settleMoraleDowns();updateMoraleBars();
   check(blue.points===132&&red.points===55&&$('blueMorale').getAttribute('aria-valuenow')==='44','loss and kill');
   tony.reviveUsed=true;hurt(tony,tony.hp+50);settleMoraleDowns();
   check(blue.points===132&&red.points===55,'extra member excluded');
   hurt(enemy,enemy.hp);settleMoraleDowns();
   check(enemy.hp>0&&blue.points===132&&red.points===55,'immediate revival excluded');
   changeMorale(0,36);
   time=.99;updateMoraleTime();check(moralePercent(blue)===80,'wait for whole second');
   time=1;updateMoraleTime();check(moralePercent(blue)===77,'10% of gap');
   time=3;updateMoraleTime();check(moralePercent(blue)===73,'catch up with floor');
   changeMorale(0,-23.5);time=4;updateMoraleTime();
   check(moralePercent(blue)===50&&moralePercent(red)===51,'minimum step, no overshoot');
   const odds=[12,6,0,-6,-12].map(gap=>aeChance(zeed,.2,gap));
   check(odds.every((v,i)=>Math.abs(v-[.02,.1,.2,.3,.4][i])<1e-9),'opposed rates');
   check(rollAE(zeed,.5,margin(-8.5),1)&&!rollAE(zeed,.5,margin(-9),1),'parity cutoff');
   const stats=opposedInputs(zeed,enemy,'normal',[],false,0,false);
   const predict=()=>expectedContest(zeed,enemy,'normal',[],false,stats,0);
   const normal=predict();
   check(normal.aim()===-normal.evade()&&normal.aim(1)-normal.aim()===3.5,'same contest, no opponent AE');
   check(normal.evade(0,3)-normal.evade()===3&&normal.aim(0,3)-normal.aim()===3,'concentration');
   const restricted={...stats,aimDice:1};
   zeed.foreseenUntil=time+1;
   const foreseen=expectedContest(zeed,enemy,'normal',[],false,restricted,0);
   check(foreseen.aim(1)===foreseen.aim(),'foreseen dice floor');
   zeed.foreseenUntil=0;
   zeed.symptoms.push('記憶異常');
   check(predict().aim(1)-predict().aim()===1.75,'memory penalty affects benefit');
   zeed.symptoms.pop();
   check(rollBoostLevel(zeed,1,1,margin(-15.5))===3&&rollBoostLevel(zeed,1,1,margin(-16))===0,'combined boost cutoff');
   changeMorale(0,200);
   check(blue.points===300&&aeChance(zeed,.5,0)===.75&&aeChance(zeed,.9,-6)===1,'high morale and cap');
   check(!boost(zeed,'命中',margin(-9))&&blue.points===300,'unwinnable boost');
   check(!allyYell(kyle,'命中',{},margin(-13))&&blue.points===300,'unwinnable support');
   check(allyYell(kyle,'命中',{},margin(-12))===2&&blue.points===297,'support paid once');
   zeed.pp=0;zeed.factorD=-5;
   check(!activationReady(zeed,3)&&blue.points===297,'skills never spend morale');
   check(boost(zeed,'回避',margin(0))===1&&blue.points===294&&zeed.pp===0,'morale without PP');
   changeMorale(0,-200);
   check(blue.points===0&&aeChance(zeed,.5,0)===.25,'low morale and floor');
   zeed.pp=7;blue.points=2;
   check(declareAE(zeed,'test',3)&&blue.points===2&&zeed.pp===4,'full PP fallback');
   zeed.hp=1;zeed.pp=1;
   const done=rollsFor(5);passForPP(zeed);done();
   check(zeed.hp===6&&zeed.pp===6&&zeed.factorD===-5,'single die for HP and PP');
   zeed.factorD=-4;recoverOnPPFailure(zeed);
   check(zeed.pp===6&&zeed.factorD===-4,'PPB floor');
   zeed.factorD=-3;applyRecoveryB(zeed,'pp');
   check(zeed.factorD===-5,'PPB exactly at floor');
   zeed.factorD=-4;zeed.hp=1;applyRecoveryB(zeed,'hp');
   const cappedHP=zeed.hp;applyRecoveryB(zeed,'hp');
   check(zeed.factorD===-5&&zeed.hp===cappedHP&&cappedHP>1,'HPB floor');
  });
  await p.evaluate(()=>{
   setupParty('zeed','apostle');run.level=1;run.party=[0];rng=()=>.45;
   unitCondition(1).ppMissing=999;
   unitCondition(0).ppMissing=nextDeployment(0).maxPP;
   prepareRoster();
   check($('blueMorale').getAttribute('aria-valuenow')==='25','preview excludes reserves');
   start();
   check(battleMorale[0].base===25,'fatigue matches preview');
   const enemy=units.find(u=>u.side===1);
   enemy.reviveUsed=true;hurt(enemy,enemy.hp+50);tick(.05);
   check(state==='done'&&run.won&&run.morale===55&&readRun().morale===55,'victory after final kill and save');
   unitCondition(0).hpMissing=0;unitCondition(0).ppMissing=0;
   deployTest();startMorale();
   check(battleMorale[0].base===55&&battleMorale[1].base===50,'blue carry only');
   mode='training';startMorale();
   check(battleMorale[0].base===50,'training reset');
  });
  console.log('Morale, recovery, down effects, AE choices, PP fallback, carry and training reset OK');
  await p.evaluate(()=>{
   const links=(...keys)=>moraleLinks(keys.map(k=>templates[byKey[k]]));
   check(links('meika','roland','electroRat','badassElectroRat').affiliation===0,'freelance and unaffiliated excluded');
   check(moraleLinks(templates.filter(isDuo)).affiliation===0,'unknown affiliation excluded');
   check(links('jiro','meika').affiliation===0&&links('jiro','luster').affiliation===2,'all affiliations respects excluded tags');
   check(links('seer','tomi').affiliation===2&&links('soboro','luster').affiliation===2,'squad and secondary affiliation');
   check(links('apostle','kyle').affiliation===2,'multiple tags count once per ally');
   check(links('aiou','seer','viznar','luster','taroman','salt').relationships===-18,'negative links');
   check(links('aaron','zeed').relationships===3&&links('aaron','hamcel').relationships===-1,'directed links');
   mode='rogue';setupParty('cherry','hakurato','mina','ia');run.starUpgrades=2;run.party=[0,1,2];
   showRun();
   const preview=document.querySelector('.partyMorale');
   check(preview.textContent.includes('57.3')&&preview.title.includes('所属関係 ＋2％'),'preview excludes reserve');
   prepareRoster();start();
   const m=battleMorale[0];
   check(m.size===3&&m.affiliation===6&&m.relationships===16&&m.points===172&&m.base===172/3,'raw morale before display rounding');
   check($('blueMorale').getAttribute('aria-valuenow')==='57.3','in-battle preview matches');
   run.morale=99;
   check(startingMorale(0,roster,true).points===300,'upper clamp after bonuses');
   run.morale=0;
   check(startingMorale(0,['seer','salt'].map(k=>({...templates[byKey[k]],side:0})),true).points===0,'lower clamp after penalties');
  });
  console.log('Affiliations, directional relationships, percentage preview and clamping OK');
  await p.evaluate(()=>{
   mode='rogue';rng=()=>.45;
   setupParty('luster','ham');run.level=1;
   run.stage.ids=[byKey.ham];
   run.party=[0];showRun();
   check(document.querySelector('.partyMorale').textContent.includes('55％'),'reserve Ham gives no bonus');
   run.party=[0,1];showRun();
   check(document.querySelector('.partyMorale').title.includes('スキル ＋10％'),'two morale skills in preview');
   prepareRoster();start();
   const [luster,ham,enemy]=units,[blue,red]=battleMorale;
   check(blue.base===60&&blue.points===120&&red.base===55&&red.points===55,'five percentage points per starter on either team');
   check(!guardStatus(ham,'炎上')&&guardStatus(luster,'炎上')&&luster.guards===1,'only Ham loses defensive instinct');
   const sheet=u=>{const el=node('div');showUnitSheet(u,el,derive(u),false,true);return el.textContent};
   check(sheet(ham).includes('闘争本能')&&!sheet(ham).includes('防衛本能')&&sheet(luster).includes('士気基準値＋5％'),'skill sheets');
   luster.pp-=3;
   for(let i=0;i<20;i++)tick(.05);
   check(luster.pp===luster.s.pp-2,'Luster keeps passive PP recovery');
   // Current morale is 25%, below the 50% floor. A failed roll must not repeat every tick.
   blue.points=50;
   Object.assign(ham,{cd:0,controlled:true,burnTurns:2,bleedTurns:1,venomTicks:2,winterFogUntil:time+5});
   let rolls=0;
   rng=()=>{rolls++;return .50};
   tryHamInstinct(ham);tryHamInstinct(ham);
   check(rolls===1&&ham.controlled&&ham.burnTurns===2,'strict probability boundary, once per turn');
   beginAction(ham);ham.cd=.03;
   ham.confused=true;ham.symptoms.push('聴覚異常');
   refreshRoundBuff(ham,'quakeConfusion');refreshRoundBuff(ham,'doubleEvadePenalty');
   rng=()=>.499;
   tick(.05);
   check(ham.actions===2&&!ham.controlled&&!ham.confused&&!hasRoundBuff(ham,'quakeConfusion')&&!hasLingeringStatus(ham),'purge before forced or confused attack');
   check(blue.points===50&&has(ham,'聴覚異常')&&hasRoundBuff(ham,'doubleEvadePenalty'),'no morale cost or removal of unrelated penalties');
   red.points=0;enemy.cd=0;enemy.stun=2;
   rng=()=>.499;tryHamInstinct(enemy);
   check(!enemy.stun,'zero morale still has 50 percent cleanse chance');
   enemy.actions++;red.points=100;rng=()=>.9999;
   enemy.holdLink=luster.holdLink={holderId:luster.id,targetId:enemy.id,next:time+1};
   tryHamInstinct(enemy);
   check(!enemy.stun&&!enemy.holdLink&&!luster.holdLink&&!guardStatus(enemy,'出血'),'full morale clears both ends of hold without granting immunity');
   luster.bleedTurns=2;resolveTsukkomi(luster);
   check(!luster.bleedTurns&&hasRoundBuff(luster,'tsukkomi'),'existing partner cleanse retains its own immunity');
  });
  console.log('Luster and Ham morale, PP recovery, turn-based cleansing and status protections OK');
  await p.evaluate(()=>{
   mode='training';time=1;rng=()=>.49;
   const make=(key,id,side=id)=>battleUnit({...templates[byKey[key]],side,id,x:4+side*.7,y:3},settings());
   const trio=['luster','ham','gaston'].map((key,id)=>make(key,id,0));
   const m=startingMorale(0,trio);
   check(m.size===3&&m.skillBonus===15&&m.points===195+m.affiliation+m.relationships,'three morale skills add 45 raw points');
   const copy=make('ushiro',0);
   units=[copy,make('gaston',1)];startMorale();startUshiro(copy);
   check(emperor(copy)&&battleMorale[0].base===55&&battleMorale[1].base===55,'copied Emperor raises own team morale');
   const gaston=trio[2],target=make('ydf',1);
   units=[gaston,target];startMorale();
   const margin=(d=0)=>d*3.5;
   for(const [a,b,level] of [[.149,.15,1],[.15,.149,2],[.149,.149,3],[.15,.15,0]]){
    const rolls=[a,b];rng=()=>rolls.shift()??.49;
    battleMorale[0].points=50;
    const pp=gaston.pp;
    check(boost(gaston,'回避',margin)===0&&boost(gaston,'命中',margin)===level,'independent 15% aim rolls '+level);
    check(gaston.pp===pp&&battleMorale[0].points===50-3*level,'Gaston pays morale first');
   }
   // Equal dice on both sides. An extra D6 rolls a 3 against a fixed deficit of 6.
   const punch=(lv1,lv2,gap=6)=>{
    rng=()=>.49;
    const u=make('gaston',0),t=make('ydf',1);
    units=[u,t];startMorale();battleMorale[0].points=50;
    t.s.evade=u.s.hit+gap;t.s.dice=1;
    const rolls=[lv1,lv2];rng=()=>rolls.shift()??.49;
    attack(u,t,false,'normal');
    return [50-battleMorale[0].points,u.s.hp-u.hp,!!u.emperorUsed,t.hp<t.s.hp].join();
   };
   check(punch(.1,.49)==='3,3,true,true','Emperor pays only the final deficit');
   check(punch(.49,.1)==='6,0,false,true','tie after AE saves Emperor');
   check(punch(.49,.49)==='0,6,true,true','Emperor after no AE');
   check(punch(.1,.1,22)==='0,0,false,false','neither AE nor Emperor when out of reach');
   gaston.hp=20;
   check(!emperorPay(gaston,target,20)&&!emperorPay(gaston,gaston,1)&&!gaston.emperorUsed,'no lethal or uncertain tie payment');
   gaston.hp=21;
   check(emperorPay(gaston,target,20)&&gaston.hp===1&&gaston.emperorUsed,'pay up to 20 and keep one HP');
   gaston.hp=45;
   check(!emperorPay(gaston,target,1),'Emperor once per battle');
   const aiou=make('aiou',0),outlaw=make('mohawk',1),guard=make('nightstick',1);
   units=[aiou,outlaw];startMorale();
   const aim=(t,ss=false)=>opposedInputs(aiou,t,'rod',[],ss,0,false).aimDice;
   check(aim(outlaw)===aim(guard)+1&&aim(outlaw,true)===aim(guard,true),'just cause adds one hit die, not SS');
   check(hasJustCause(aiou,make('jiro',1))&&!hasJustCause(gaston,outlaw),'all affiliations and attacker check');
   for(const kind of ['rod','counterRod']){
    const deal=t=>attackPower(aiou,t,false,kind,0,[]);
    check(deal(outlaw)===deal(guard)+6,'two just cause damage dice '+kind);
   }
  });
  console.log('Gaston boosts, Emperor limits and priority, morale stacking and Aiou criminal bonuses OK');
  await p.evaluate(()=>{
   trainingMode();
   let seed=472;
   rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
   for(const key of ['L','R']){
    check([...$('size'+key).options].filter(o=>!o.disabled).at(-1).value==='15','training size options');
    for(const kind of ['star1','star2','star3','star4','star5','boss',...(key==='R'?['summon']:[])]){
     document.querySelector('input[name="category'+key+'"][value="'+kind+'"]').click();
     const options=[...$('preset'+key).options];
     check(options.length>0&&options.every(o=>unitGroup(templates[+o.value])===kind),'picker '+key+kind);
    }
   }
   const set=(id,n)=>{$(id).value=String(n);$(id).dispatchEvent(new Event('change'))};
   set('autoStar2',15);$('autoAlly').click();
   check(roster.filter(u=>u.side===0&&u.type==='ydf').length===15,'repeatable training guards');
   set('autoGeneric',15);set('autoStar2',2);set('autoStar3',3);set('autoStar4',3);set('autoStar5',1);
   check(trainingTotal()===15&&Number($('autoGeneric').value)===6,'limit auto selection');
   for(const terrain of ['city','plant']){
    $('terrain').value=terrain;
    $('autoAlly').click();set('autoSize',15);$('autoEnemy').click();
    const blue=roster.filter(u=>u.side===0);
    check([1,2,3,4,5].map(n=>blue.filter(u=>unitStars(u)===n).length).join()==='6,2,3,3,1','auto star split');
    check(roster.length===30&&validTrainingRoster(roster)&&roster.every((u,i)=>roster.slice(0,i).every(v=>distance(v,u)>.6)),'15 vs 15 '+terrain);
    check($('addL').disabled&&$('addR').disabled,'manual add disabled');
    check(!validTrainingRoster([...blue,blue[0]]),'per-team validation');
   }
   $('save').click();set('sizeL',1);set('sizeR',1);
   check(roster.length===2,'reduce teams');
   $('load').click();
   check(roster.length===30&&validTrainingRoster(roster),'save and load 15 per side');
   start();
   check(state==='running'&&battleMorale.every(m=>m.size===15),'full training teams start');
  });
  console.log('Training star filters, auto formation, 15 per side and save / load OK');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
