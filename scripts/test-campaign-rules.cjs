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
   check(keysAt(5)==='ham,kyle,luster'&&pcs.every(i=>unitStars(templates[i])===([byKey.ham,byKey.kyle,byKey.luster].includes(i)?5:[byKey.zeed,byKey.badassElectroRat].includes(i)?3:4)),'cost 4 and 5');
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
   const checkLoss=cost=>Math.abs(moralePercent(blue)-(49-50*cost/14))<1e-8&&Math.abs(moralePercent(red)-(50+50*cost/14))<1e-8;
   check(blue.totalCost===14&&blue.costs.size===5&&checkLoss(2)&&$('blueMorale').getAttribute('aria-valuenow')==='41.9','weighted loss and kill');
   tony.reviveUsed=true;hurt(tony,tony.hp+50);settleMoraleDowns();
   check(checkLoss(5),'companion counts for three stars');
   const extra=summonedUnit({...templates[byKey.officer],side:0,id:nextId++,x:2,y:4},settings());
   hurt(extra,extra.hp+50);settleMoraleDowns();
   check(checkLoss(5),'summon excluded');
   hurt(enemy,enemy.hp);settleMoraleDowns();
   check(enemy.hp>0&&checkLoss(5),'immediate revival excluded');
   blue.points=80*blue.size;red.points=55*red.size;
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
   check(state==='done'&&run.won&&run.morale===100&&readRun().morale===100,'victory after final kill and save');
   unitCondition(0).hpMissing=0;unitCondition(0).ppMissing=0;
   deployTest();startMorale();
   check(battleMorale[0].base===100&&battleMorale[1].base===50,'blue carry only');
   mode='training';startMorale();
   check(battleMorale[0].base===50,'training reset');
  });
  console.log('Morale, recovery, down effects, AE choices, PP fallback, carry and training reset OK');
  await p.evaluate(()=>{
   const links=(...keys)=>moraleLinks(keys.map(k=>templates[byKey[k]]));
   check(links('meika','roland','electroRat','badassElectroRat').affiliation===0,'freelance and unaffiliated excluded');
   check(moraleLinks(templates.filter(isDuo)).affiliation===0,'unknown affiliation excluded');
   check(links('jiro','meika').affiliation===0&&links('jiro','luster').affiliation===2.5,'all affiliations respects excluded tags');
   check(links('seer','tomi').affiliation===2&&links('soboro','luster').affiliation===2.5,'squad and secondary affiliation');
   check(links('apostle','kyle').affiliation===1.6,'multiple tags count once per ally');
   check(links('aaron','zeed').affiliation===1.5,'four and three stars');
   const officer=templates.find(u=>u.type==='officer'),squad=templates.find(u=>u.type==='ydf');
   check(moraleLinks([officer,squad]).affiliation===.35,'one and two stars');
   const team=Array.from({length:10},()=>({...officer,side:1}));
   const officers=startingMorale(1,team,true);
   check(officers.size===10&&officers.points===509&&officers.base===50.9,'low-star bonus only changes affiliation');
   check(moraleLinks(templates.filter(isDragon)).affiliation===6,'boss affinity unchanged');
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
   check(document.querySelector('.partyMorale').textContent.includes('60％'),'reserve Ham gives no bonus');
   run.party=[0,1];showRun();
   check(document.querySelector('.partyMorale').title.includes('スキル ＋20％'),'two morale skills in preview');
   prepareRoster();start();
   const [luster,ham,enemy]=units,[blue,red]=battleMorale;
   check(ham.hp===70&&ham.s.hp===70&&enemy.hp===70,'Cage 70 HP on both teams');
   check(blue.base===70&&blue.points===140&&red.base===60&&red.points===60,'ten percentage points per starter on either team');
   check(!guardStatus(ham,'炎上')&&guardStatus(luster,'炎上')&&luster.guards===1,'only Ham loses defensive instinct');
   const sheet=u=>{const el=node('div');showUnitSheet(u,el,derive(u),false,true);return el.textContent};
   check(sheet(ham).includes('闘争本能士気基準値＋10％')&&!sheet(ham).includes('防衛本能')&&sheet(luster).includes('士気基準値＋10％'),'skill sheets');
   for(const [percent,bonus] of [[0,-5],[10,-4],[40,-1],[40.5,0],[50,0],[59.5,0],[60,1],[100,5],[70,2]]){
    blue.points=blue.size*percent;
    check(railSpeed(ham)===bonus&&noiseAgility(ham)===ham.s.agi+bonus,'morale initiative '+percent);
    check(railSpeed(enemy)===1&&enemy.s.agi===1&&ham.s.agi===1,'independent enemy morale and unchanged base');
    const expected=(1+(ham.s.agi+bonus)*settings().agility)/(1+ham.s.agi*settings().agility);
    check(Math.abs(cooldownSpeed(ham)-expected)<1e-9,'live turn rate '+percent);
   }
   check(moraleAgility(undefined)===0,'no morale adjustment for independent units');
   run.fatigue=true;blue.points=0;
   check(ham.s.agi+railSpeed(ham)===-9,'fatigue and low morale retain negative initiative');
   check(Math.abs(ham.cd/cooldownSpeed(ham)-5)<1e-9,'fatigue and low morale cap opening wait at 5 seconds');
   run.fatigue=false;
   check(Math.abs(ham.cd/cooldownSpeed(ham)-3.75)<1e-9,'low morale alone retains the normal 3.75 second wait');
   blue.points=blue.base*blue.size;
   updateMoraleBars();
   check($('blueMorale').title.includes('行動値＋2')&&$('redMorale').title.includes('行動値＋1'),'initiative in morale tooltips');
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
   mode='training';state='running';time=1;rng=()=>.49; // all dice show 3
   grenades=[];iceWalls=[];drums=[];effects=[];trainingBattleRelics=[];
   const make=(key,id,side,x)=>battleUnit({...templates[byKey[key]],side,id,x,y:3},settings());
   const h=make('ham',0,0,2),a=make('mohawk',1,1,6),b=make('mohawk',2,1,9);
   const friend=make('mohawk',3,0,5),outside=make('mohawk',4,1,9.1);
   units=[h,a,b,friend,outside];
   const sheet=node('div');showUnitSheet(h,sheet,h.s,true,true);
   check(sheet.textContent.includes('通常攻撃5D6+0能力攻撃1D6+3')&&sheet.textContent.includes('粉砕の一撃')&&sheet.textContent.includes('殲滅の一撃'),'Cage sheet');
   for(const v of units){v.cd=10;v.hp=v.s.hp=200;v.s.def=v.s.res=0;v.s.evade=9}
   h.cd=0;h.s.hit=18;startMorale();
   const blue=battleMorale[0],points=blue.points,pp=h.pp;
   const rolls=[],originalRoll=rollCheck;
   try{
    rollCheck=(u,...args)=>{rolls.push(u.id);return originalRoll(u,...args)};
    tick(.01);
    check(grenades.length===1&&grenades[0].kind==='hamDebris'&&h.chargeTarget==null,'group attack before rush');
    time+=hamImpactSeconds+grenadeFlight+.01;landGrenades();
   }finally{rollCheck=originalRoll}
   check(rolls.join()==='0,1,2','one aim and two evades, radius inclusive');
   check(a.hp===185&&b.hp===185&&outside.hp===200&&friend.hp===200,'5D6 once per enemy only');
   check(h.hp===200&&h.pp===pp&&blue.points===points&&h.hammerBreakAt==null,'no drugs, break or attack concentrate on debris');
   a.x=8;b.x=9;units=[h,a,b];
   check(hamDebrisTarget(h,a,[a,b])===a,'debris reach includes distance six');
   a.x=8.01;
   check(hamDebrisTarget(h,a,[a,b])===null,'no debris beyond six');
   a.x=6;b.s.evade=21;
   launchHamDebris(h,a);time+=hamImpactSeconds+grenadeFlight+.01;landGrenades();
   check(a.hp===170&&b.hp===185,'individual evasion against shared aim');
   a.hp=185;
   units=[h,a];a.x=2.8;h.s.hit=40;h.cd=0;tick(.01);
   check(h.chargeTarget===a.id,'rush against a lone enemy');
   for(let i=0;i<20;i++)tick(.01);
   check(a.hp===138&&h.hp===198&&blue.points===points-10,'smash gets 5D6 + drugs + concentrate + 2D6+10 and recoil');
   a.s.hit=a.s.ss=20;h.s.evade=h.s.ss=12;a.atk=a.power=[5,0];
   attack(a,h,false,'normal');attack(a,h,true,'mental');
   check(blue.points===points-20&&h.pp===pp&&h.hp===178,'DEF and RES concentrate each spend 5 morale and mitigate 5');
   blue.points=0;attack(a,h,false,'normal');
   check(h.pp===pp-5&&h.hp===168,'DEF concentrate falls back to PP');
   check(normalAttackRange(h)===2,'hammer reach');
   h.hammerBreakAt=0;
   check(normalAttackRange(h)===1&&h.srange===6,'bare fist only loses melee reach');
  });
  console.log('Cage group aim, attack selection, smash and defensive AEs OK');
  await p.evaluate(()=>{
   mode='training';state='running';time=0;rng=()=>.49;
   const interval=$('interval'),agility=$('agility'),saved=[interval.value,agility.value];
   try{
    interval.value=10;agility.value=.3;
    const cfg=settings(),make=side=>battleUnit({...templates[byKey.ham],side,id:side,x:3+side,y:3},cfg);
    const h=make(0),enemy=make(1);
    units=[h,enemy];startMorale();enemy.cd=30;
    battleMorale[0].base=0;battleMorale[0].points=0;
    for(let i=0;i<50;i++)tick(.05);
    check(h.actions===0,'low initiative cannot trigger an early action');
    battleMorale[0].base=50;battleMorale[0].points=50;
    for(let i=0;i<49;i++)tick(.05);
    check(h.actions===0,'still waiting at 4.95 seconds');
    tick(.05);
    check(h.actions===1,'first turn at exactly 5 seconds even after morale changes');
    check(Math.abs(h.cd/cooldownSpeed(h)-5)<1e-9,'subsequent neutral turns also capped');
    const spirit=paintSpirit(enemy,cfg);
    check(Math.abs(spirit.cd-cfg.interval/(1+spirit.s.agi*cfg.agility))<1e-9,'summon opening wait uses its full initiative');
   }finally{[interval.value,agility.value]=saved}
  });
  console.log('One-round wait cap, live morale changes and summoned initiative OK');
  await p.evaluate(()=>{
   mode='rogue';setupParty('kyle','officer');
   const keys=['melee','ranged','ability','hit','evade','speed','speedStar','max'];
   run.relics=keys;
   const cfg=settings();
   for(const [type,stars] of [['officer',1],['ydf',2],['zeed',3],['hamcel',4],['ham',5],
      ['kyle',3],['tony',3],['rain',3],['luster',5],['nikolaus',5],['vishival',5],['snowGolem',1]]){
    const u={...templates[byKey[type]],side:0};
    check(u.type===type&&battleStars(u)===stars,'relic stars '+type);
    const base=derive(u,cfg),s={...base};prepareBattleStats(u,s);
    check(s.agi===base.agi+stars&&s.hit===base.hit+2*stars&&s.evade===base.evade+2*stars,'speed, aim and dodge '+type);
    check(s.ssHitBonus===2*stars&&s.ssEvadeBonus===2*stars&&s.ss===base.ss,'opposed SS '+type);
    check(s.hp===base.hp+10&&s.pp===base.pp+10,'maximum stays flat '+type);
    check(attackRelics({...u,range:6},'strike')===2*stars,'misfire ability stacking '+type);
   }
   for(const x of templates){
    const unit={...x,side:0},profiles=attackByUnit.get(attackUnitKey(x));
    if(x.type==='beckoningCat')continue;
    check(profiles?.size,'missing attack profile '+x.name);
    for(const [kind,p] of profiles){
     const stars=battleStars(unit);
     let total=0;
     for(const [key,tag] of [['melee','接触'],['ranged','遠隔'],['ability','異能']]){
      run.relics=[key];
      const bonus=p.tags.includes(tag)?stars:0;
      total+=bonus;
      for(const range of [1,3,6]){
       check(attackRelics({...unit,range,srange:range},kind)===bonus,'relic '+key+' '+x.name+' '+kind+' range '+range);
      }
     }
     run.relics=keys;
     check(attackRelics(unit,kind)===total&&!attackRelics({...unit,side:1},kind),'attribute stacking '+x.name+' '+kind);
    }
   }
   run.relics=['ability'];
   const bonus=(type,kind,weapon)=>attackRelics({...templates[byKey[type]],side:0,weapon},kind);
   check(bonus('mohawk','normal','flamer')===1&&bonus('mohawk','normal')===0,'flamer variant');
   check(!bonus('kuon','drugGun')&&!bonus('carol','drugGun')&&!bonus('yagi','stomp')&&!bonus('waku','fullbox'),'damage table flag does not confer ability');
   check(bonus('family','smg')===1&&bonus('hamcel','diamond')===4,'ability combined with physical damage');
   const officer={...templates[byKey.officer],side:0};
   run.relics=['ranged'];
   check(attackRelics(officer,'pistol')===1,'mid-range pistol gets scope without navigation');
   check(!attackRelics({...templates[byKey.urushi],side:0},'urushiScratch'),'range 6 without remote tag');
   check(attackRelics({...templates[byKey.waku],side:0},'fullbox')===4,'fullbox gets scope alone');
   run.relics=['melee'];
   check(attackRelics({...templates[byKey.mom],side:0},'victoria')===5,'range 3 contact hammer');
   check(attackRelics({...templates[byKey.ia],side:0},'sesame')===4,'contact mental damage');
   run.relics=keys;
   const red={...officer,side:1,range:6},stats=derive(red,cfg),before={...stats};prepareBattleStats(red,stats);
   check(stats.hit===before.hit&&stats.evade===before.evade&&stats.agi===before.agi&&!attackRelics(red,'strike'),'enemy gets no blue relics');
   run.relics=[...keys,'nav'];
   const u=battleUnit(officer,cfg);
   check(u.range===6&&attackRelics(u,'pistol')===1,'navigation does not change scope bonus');
   const kuro={...templates[byKey.kuro],side:0};
   const cat=summonedUnit(kuro,cfg),regular=battleUnit(kuro,cfg);
   check(battleStars(cat)===1&&battleStars(regular)===4&&cat.s.agi===regular.s.agi-3,'summoning changes only the summoned copy');
   run.party=[0,1];prepareRoster();start();
   check(christmasTrio.every(v=>unitStars(v)===5)&&partyStars()===6,'five stars before deployment');
   check(units.filter(v=>isTrio(v)&&unitStars(v)===3&&v.s.agi===11).length===3,'Kyle and both companions get three points');
   check(units.find(v=>v.type==='officer').s.hit===derive(officer,cfg).hit+2,'party keeps individual bonuses');
   mode='training';state='setup';
   const saved=trainingRelics;trainingRelics=keys;
   try{
    const boss=battleUnit({...templates[byKey.nikolaus],side:0},settings());
    check(boss.s.agi===25&&boss.s.hit===22&&boss.s.evade===34,'training boss gets five per relic');
   }finally{trainingRelics=saved}
  });
  console.log('Relic star scaling, summons, companions, training bosses and flat maximum OK');
  await p.evaluate(()=>{
   mode='training';time=1;rng=()=>.49;
   const make=(key,id,side=id)=>battleUnit({...templates[byKey[key]],side,id,x:4+side*.7,y:3},settings());
   const trio=['luster','ham','gaston'].map((key,id)=>make(key,id,0));
   const m=startingMorale(0,trio);
   check(m.size===3&&m.skillBonus===25&&m.points===225+m.affiliation+m.relationships,'three morale skills add 75 raw points');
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
  const waitForSpectra=n=>p.waitForFunction(count=>visibleSpectra.size===count,n,{polling:25,timeout:3000});
  await waitForSpectra(2);
  await p.setViewportSize({width:320,height:720});
  await waitForSpectra(0);
  await p.evaluate(()=>{
   const frameBefore=spectrumFrame;
   for(const value of [0,37.5,100]){
    for(const m of battleMorale)m.points=value*m.size;
    updateMoraleBars();animateMorale(frameBefore+100);
    for(const meter of document.querySelectorAll('.moraleReadout')){
     check(meter.style.getPropertyValue('--morale')===value+'%'&&meter.getAttribute('aria-valuenow')===String(value),'compact gauge matches morale');
     check(getComputedStyle(meter,'::after').content!=='none'&&meter.scrollWidth===meter.clientWidth,'compact gauge fits');
    }
   }
   check(spectrumFrame===frameBefore,'no animated spectrum on mobile');
  });
  await p.setViewportSize({width:1280,height:800});
  await waitForSpectra(2);
  console.log('Compact morale gauges, no mobile animation and desktop restoration OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';rng=()=>.49;
   for(const key of ['luster','hamcel','omerta','totori'])add(0,byKey[key]);
   add(1,byKey.officer);start();
   for(const u of units){u.cd=999;u.favorUsed=true;u.hp=u.s.hp=999;u.factorD=-5}
   const party=units.slice(0,4),enemy=units[4],initial=party.map(v=>v.pp),cost=[4,3,4,5];
   const stepTo=t=>{time=t-.05;tick(.05)};
   for(const end of [4.9,5,5.1,10,15]){
    stepTo(end);
    check(party.every((v,i)=>v.pp===initial[i]-cost[i]*Math.floor(end/5)),'round payment '+end);
   }
   for(const v of party)v.pp=0;
   stepTo(20);
   check(party.every(v=>v.upkeepFailed),'insufficient PP stops all four skills');
   for(const v of party)v.pp=10;
   stepTo(24.9);
   check(party.every(v=>v.upkeepFailed),'restoring PP waits for next boundary');
   stepTo(25);
   check(party.every((v,i)=>!v.upkeepFailed&&v.pp===10-cost[i]),'retry payment');
   party[1].pp=0;party[1].factorD=0;
   stepTo(30);
   check(party[1].upkeepFailed&&party[1].factorD<0&&party[1].pp>0,'normal PP burst on failure');
   Object.assign(enemy,{x:5,y:2,atk:[10,0]});enemy.s.hit=25;
   for(const v of party){
    units=[v,enemy];v.s.evade=18;
    Object.assign(v,{x:4,y:2,retries:0,defenseRiseUses:0,rageNow:30,pp:20});
    const strike=off=>{
     v.upkeepFailed=off;
     const before=v.hp;
     attack(enemy,v,false,'normal');
     return before-v.hp;
    };
    const active=strike(false),inactive=strike(true);
    check(v.pp===20,'no on-hit cost '+v.type);
    check(v.type==='omerta'?active===0&&inactive>0:inactive-active===({luster:10,hamcel:5,totori:15})[v.type],'skill effect '+v.type);
   }
  });
  console.log('Round upkeep, activation, PP burst and reactivation OK');
  await p.evaluate(()=>{
   mode='rogue';setupParty('officer');run.party=[0];
   check(shopRelics.includes('omikuji')&&enemyRelicPool.length===22&&!enemyRelicPool.includes('omikuji'),'shop and enemy relic pools');
   for(const level of [7,8,10,9]){
    run.level=level;nextLevel();
    const n=level===8?3:level===9?5:0;
    for(const route of run.routes){
     const keys=route.enemyRelics??[];
     check(keys.length===n&&new Set(keys).size===n&&keys.every(k=>enemyRelicPool.includes(k)),'enemy relics at stage '+level);
    }
   }
   const keys=run.routes[0].enemyRelics.join();
   document.querySelector('.enemyRoute .relicButton').click();
   check($('relicPanel').open&&run.phase==='route'&&$('relicName').textContent===relicBook[run.routes[0].enemyRelics[0]][0],'inspect without choosing');
   $('closeRelic').click();
   document.querySelector('.enemyRoute .cardAction').click();
   check(run.phase==='prep'&&run.stage.enemyRelics.join()===keys,'route to prep');
   run=readRun();showRun();
   check(run.stage.enemyRelics.join()===keys,'resume keeps enemy relics');
   run.phase='route';run.losses=1;showRun();
   check(run.routes[0].enemyRelics.join()===keys,'retry keeps enemy relics');
   run.level=8;nextLevel('ydfStop');
   check(run.routes.every(r=>r.ydfStop&&r.enemyRelics.length===3),'special routes get enemy relics');
   setupParty('officer');run.party=[0];run.level=9;run.stage.ids=[byKey.officer];
   const fight=keys=>{run.stage.enemyRelics=keys;prepareRoster();start()};
   fight(['hit','speed','max','nav','scout']);
   const [a,b]=units,base=derive(a);
   check(b.s.hit===base.hit+1&&a.s.hit===base.hit-3&&b.s.agi===base.agi+1&&b.range===6&&b.s.hp===base.hp+10,'red bonuses and reversed scouting');
   run.relics=['hp'];
   fight(['hp','ydf','catFood','free','raider']);
   check(units.filter(v=>v.side===1).length===5&&units.length===6,'red opening summons');
   check(triggerRelic(units[1],'hp')&&!spentRelics.size&&triggerRelic(units[0],'hp')&&!triggerRelic(units[1],'hp'),'one use per team');
   rng=()=>.49;
   fight(['hp','box','pp','rage','revive']);
   check(units[1].hp===units[0].hp+20&&triggerRelic(units[1],'hp'),'red Pandora and per-battle reset');
  });
  console.log('Enemy relic draws, inspection, saves, summons and side-specific effects OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';
   add(0,byKey.officer);add(1,byKey.doe);start();
   const [a,boss]=units,m=battleMorale[1];
   check(!activeRelics(1).length&&boss.spec==='∞'&&m.base===100&&moralePercent(m)===100&&sharedAgilityBonus(boss)===5,'Charisma opening');
   rng=()=>.49;
   const corrosionAt=hp=>{
    boss.hp=hp;
    const physical=opposedInputs(boss,a,'normal',[],false,0,false);
    const defense=opposedInputs(a,boss,'normal',[],false,0,false);
    const ss=opposedInputs(boss,a,'normal',[],true,0,false);
    return [physical.hit,defense.evade,attackDamage('eruption',[6,0],boss),railSpeed(boss),releaseCheck(boss,'end',30,1,a),ss.hit];
   };
   const high=corrosionAt(126),low=corrosionAt(125);
   check(low.every((v,i)=>v-high[i]===(i===5?0:5)),'Doe half HP bonuses exclude SS');
   const sheet=node('div');showUnitSheet(boss,sheet,boss.s,true);
   const order=['ミスト・ペイン','ペイン・ベノム','パッシブ能力','全てを蝕むもの','蝕まれた身体','ペイン・ヴェール'];
   check(order.every((name,i)=>sheet.textContent.indexOf(name)>(i?sheet.textContent.indexOf(order[i-1]):-1)),'Doe skill order');
   check(corrosionAt(1).join()===low.join()&&corrosionAt(boss.s.hp).join()===high.join(),'Doe threshold reversible');
   changeMorale(1,-20);
   check(m.base===100&&moralePercent(m)===80&&sharedAgilityBonus(boss)===3,'current morale can fall');
   a.cd=boss.cd=999;time=4.90;tick(.05);
   check(units.length===2,'no early summon');
   tick(.05);check(units.length===3,'one at 5s');
   time=9.95;tick(.05);check(units.length===4,'one at 10s');
   rng=()=>.999;
   for(let i=0;i<18;i++)bossSummon(boss,settings());
   const allies=units.filter(v=>v.commander===boss.id),unique=allies.filter(v=>v.type!=='enforcer');
   check(allies.length===20&&unique.length>0&&new Set(unique.map(v=>v.type)).size===unique.length,'no cap or duplicate named units');
   const ally=allies.find(v=>v.type==='enforcer');
   check(charismaDice(boss)===1&&charismaDice(ally)===1&&!charismaDice(a),'Charisma sides');
   rng=()=>.49;
   const rolls=()=>[opposedInputs(ally,a,'normal',[],false,0,false).aimDice,opposedInputs(a,ally,'normal',[],true,0,false).dodgeDice,attackDamage('normal',[1,0],ally)];
   const buffed=rolls();
   boss.hp=0;settleMoraleDowns();
   check(m.base===m.normalBase&&!charismaDice(ally)&&rolls().every((v,i)=>buffed[i]-v===[1,1,3][i]),'Charisma loss on down');
   boss.hp=1;settleMoraleDowns();
   check(m.base===100&&charismaDice(ally)===1,'Charisma returns on revival');
  });
  console.log('Doe summons, Charisma morale, opposed rolls and damage OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';
   add(0,byKey.ham);add(1,byKey.doe);add(1,byKey.totori);start();
   const [opponent,boss,starter]=units,cfg=settings();
   const summon=()=>bossSummon(boss,cfg);
   // Keep every named option on the field. The only choices after one falls
   // are the repeatable enforcer and that character.
   rng=()=>.999;
   for(let i=0;i<5;i++)summon();
   const cage=units.find(v=>v.type==='ham'&&v.side===1);
   const guard=units.find(v=>v.type==='enforcer');
   check(cage?.summoned&&guard&&battleStars(cage)===1,'summoned Cage and repeatable enforcer');
   const count=units.length;
   for(const v of [starter,cage,cage]){
    const {id,x,y,summoned}=v;
    Object.assign(v,{pp:7,rageNow:51,reviveUsed:true,factorD:2,dealt:13});
    hurt(v,500);
    check(v.hp===0&&mohawkPose(v)==='down','fallen before draw');
    const next=nextId;
    summon();
    check(units.length===count&&nextId===next&&units.find(w=>w.id===id)===v&&v.summoned===summoned,'revive original instance');
    check(v.hp===Math.floor(v.s.hp/2)&&v.x===x&&v.y===y&&!v.faint&&v.cd>0&&mohawkPose(v)!=='down','stand up in place at half HP');
    check(v.pp===7&&v.rageNow===51&&v.reviveUsed&&v.factorD===2&&v.dealt===13,'retained resources, uses and damage');
   }
   check(opponent.hp===opponent.s.hp,'opposing namesake unaffected');
   hurt(guard,500);summon();
   check(guard.hp===0&&units.length===count+1&&units.at(-1).type==='enforcer','enforcer still spawns a new unit');
   for(const state of ['venomPending','leftBattle']){
    cage.hp=0;cage[state]=true;summon();
    check(!cage.hp&&units.at(-1).type==='enforcer'&&units.filter(v=>v.type==='ham'&&v.side===1).length===1,'no duplicate during '+state);
    delete cage[state];
   }
  });
  console.log('Doe revives starters and named reinforcements in place, preserving resources OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';rng=()=>.49;
   add(0,byKey.officer);add(1,byKey.doe);add(1,byKey.officer);
   const setup=()=>{
    start();
    const [target,boss,ally]=units;
    for(const v of units){v.cd=999;v.move=999;v.reviveUsed=true;v.y=2}
    target.x=5;boss.x=6;boss.hp=35;ally.x=2;
    return [target,boss,ally];
   };
   for(const frames of [60,276]){
    const [target,boss]=setup();
    target.hp=9;target.cd=0;
    attack(boss,target,true,'painVenom',0,true);
    for(let i=0;i<frames;i++)tick(1/60);
    check(target.venomPending&&boss.venomCasting&&target.actions===0,'seized before interruption');
    hurt(boss,500);
    check(!venomGrabs.length&&!target.venomPending&&!boss.venomCasting&&target.hp===9&&mohawkPose(target)==='idle','release on Doe down');
    tick(1/60);
    check(target.actions===1&&state==='running','released unit can act');
    time=5.1;advancePainVenom();
    check(target.hp===9&&!boss.dealt,'no delayed damage');
   }
   const [victim,actor]=setup();
   victim.hp=9;beginPainVenom(actor,victim,'test');time=5;advancePainVenom();
   check(!venomGrabs.length&&!victim.hp&&actor.dealt===9,'completed execution');
   const [target,boss,ally]=setup();
   applyDoeGas(boss,target,'coldSleep',90);
   check(target.stun===5,'sleep lasts one round');
   for(let i=0;i<59;i++)tickStun(target,1/60);
   check(target.stunAccuracy===90,'no early contest');
   tickStun(target,1/60);
   check(target.stunAccuracy==null&&sleepingFromGas(target),'one-second failed contest');
   for(let i=0;i<239;i++)tickStun(target,1/60);
   check(sleepingFromGas(target),'sleep still active before five seconds');
   tickStun(target,1/60);
   check(!sleepingFromGas(target),'sleep expires at five seconds');
   applyDoeGas(boss,target,'coldSleep',0);tickStun(target,1);
   check(!target.stun,'early release on successful contest');
   applyStun(target,boss,'lightning');
   check(target.stun===2,'other stun durations unchanged');
   ally.x=7;const hp=target.hp,friendHP=ally.hp;
   tickPainVeils(2.49);
   check(target.hp===hp&&ally.hp===friendHP,'no early veil damage');
   tickPainVeils(.01);
   check(target.hp===hp-5&&ally.hp===friendHP-2&&boss.hp===35,'veil per side');
   tickPainVeils(2);target.x=1;tickPainVeils(.25);target.x=5;tickPainVeils(.25);
   check(target.hp===hp-5&&ally.hp===friendHP-4,'leaving veil resets only that target');
  });
  console.log('Doe interruption, normal execution, sleep duration and veil exposure OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='eclipse';
   let seed=510;
   rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
   const seen=new Set();
   for(let n=0;n<50;n++){
    const stages=encounterOptions(10);
    check(new Set(stages.map(s=>s.terrain)).size===3,'3 distinct venues');
    for(const s of stages){
     seen.add(s.terrain);
     if(s.terrain==='eclipse'){
      check(s.ids.join()===[byKey.vishnul,byKey.brahmal,byKey.vishival].join(),'head lineup');
      check(s.name==='愛と憎しみの果て'&&encounterName('ギドラビシュナ竜')===s.name,'encounter');
      check(battleMaps.eclipse.name==='終極警察犬領域ビシュナル　終点'&&deploymentLabel(s)==='床全域に配置可能','map');
     }
    }
   }
   check(seen.size===5&&!standardTerrains.includes('eclipse'),'5 stage 10 choices');
   for(const type of ['vishnul','brahmal','vishival']){
    check(trainingPool('boss').includes(byKey[type]),'training '+type);
    add(1,byKey[type]);
   }
   for(let i=0;i<3;i++)add(0,byKey.mohawk);
   start();
   const [l,m,r,a,b,d]=units;
   check([l,m,r].every(h=>h.hp===108&&h.pp===Infinity&&h.rageNow===70&&h.s.dice===2&&h.s.def===4&&h.s.res===1&&h.s.ss===19&&h.s.hit===22&&h.s.evade===24&&stationary(h)),'fixed bosses');
   check(reactionBonus(l)===3&&isSensory(m)&&enhancement(r)===3&&!enhancement(l)&&!enhancement(m),'3 activation types');
   rng=()=>.25;
   for(const h of [l,m,r]){
    groundStep(h,1,1);
    h.cd=0;dragonTurn(h,a);
   }
   rng=()=>.49;
   check(grenades.length===3&&l.x===0&&m.x===5.5&&m.y===0&&r.x===11,'fixed missile launchers');
   const shot=grenades.find(g=>g.owner===r);
   grenades=[shot];Object.assign(shot,{x:0,y:2});
   for(const [i,v] of [a,b,d].entries()){
    v.hp=v.s.hp=120;v.x=[0,3,3.01][i];v.y=2;v.s.evade=i===1?5:15;v.s.def=2;
   }
   const rolls=[],orig=rollCheck;
   try{
    rollCheck=(u,...args)=>{rolls.push(u.type);return orig(u,...args)};
    time=shot.start+grenadeFlight+.01;landGrenades();
   }finally{rollCheck=orig}
   check(rolls.filter(t=>t===r.type).length===1&&rolls.filter(t=>t===a.type).length===2,'one hit, two dodges '+rolls);
   // 全出目3。右藤の10D6＋3を半減後に防御2、倍差は共通ボーナス1D6込みで等倍。
   check(a.hp===106&&b.hp===86&&d.hp===120&&l.hp===108,'normal / double hit / radius / allies '+[a.hp,b.hp,d.hp,l.hp]);
   for(const h of [l,m,r]){
    hurt(h,200,{source:a});tick(.05);
    check(h.hp===0&&state===(h===r?'done':'running'),'defeat '+h.type);
   }
   check($('result').textContent.includes('青チームの勝利'),'all three heads required');
  });
  console.log('Three heads, five routes, deployment, shared missile roll and victory OK');
  await p.evaluate(async()=>{
   await Promise.all([dragonAtlas,dragonDownAtlas,missileAtlas].map(a=>a.decode()));
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='eclipse';
   for(const side of [0,1]){
    for(const x of [0,5.5,11])check(inDeployment({x,y:4},side),'whole rooftop');
    check(!inDeployment({x:5,y:7},side),'off rooftop');
   }
   for(const h of dragonHeads)add(1,byKey[h.type]);
   for(let i=0;i<3;i++)add(0,byKey.mohawk);
   start();
   const [l,m,r,a,b,d]=units;
   for(const h of [l,m,r]){
    check(['ミュータント','ビシュナル'].every(tag=>categoryTags(h).has(tag)),'head tags');
    const frame=dragonFrame(h,0),cast=dragonFrame({...h,missileAt:0},.32),down=dragonFrame({...h,hp:0,dragonDownAt:0},2);
    for(const f of [cast,down])check(f.cel!==frame.cel&&!f.breath&&['x','y','pitch','scale'].every(k=>frame[k]===f[k]),'fixed sprites');
    const cycle=Array.from({length:18},(_,i)=>dragonFrame(h,i/6+.01));
    check(new Set(cycle.map(f=>f.breath)).size===5&&dragonFrame(h,3).breath===frame.breath,'breathing loop');
    for(const preview of [false,true]){
     const f=dragonFrame(h,0,preview),c=document.createElement('canvas').getContext('2d');
     let painted=false;
     const fallenCels=new Set();
     c.drawImage=(tile,...args)=>{
      const [,,w,height]=args.slice(-4),[sw,sh]=args.length===8?args.slice(2,4):[tile.width,tile.height];
      if(tile===dragonDownAtlas){
       check(args[1]===(h===l?0:h===m?285:570)+(preview?855:0),'down sprite row');
       fallenCels.add(args[0]);
      }
      const transform=c.getTransform();
      check(!transform.b&&!transform.c&&!c.imageSmoothingEnabled,'no rotated screen pixels');
      check(w/sw===height/sh&&Number.isInteger(w/sw),'square pixel grid');
      painted=true;
     };
     paintDragon(c,f,preview);check(painted,'dragon painted');
     check(dragonTile(f,preview)===dragonTile(f,preview),'cached sprite');
     const fallen={...h,hp:0,dragonDownAt:0};
     const first=dragonFrame(fallen,0,preview),last=dragonFrame(fallen,1,preview);
     check(first.fall===0&&last.fall===6&&dragonFrame(fallen,9,preview).fall===6,'fall settles and holds');
     check(!last.breath&&last.cel===(h===r?4:3),'down expression');
     for(const [i,age] of [.14,.28,.38,.46,.63,.78].entries()){
      const step=dragonFrame(fallen,age,preview);
      check(step.fall===i+1&&dragonFrame(fallen,age+.065,preview).fall===step.fall,'held fall pose '+i);
      paintDragon(c,step,preview);
     }
     check(fallenCels.size===6,'six baked poses');
    }
   }
   for(const v of [a,b,d]){v.s.hp=v.hp=300;v.s.def=100;v.s.evade=18}
   rng=()=>.5;d.s.evade=100;
   for(const h of [l,m]){h.cd=0;dragonTurn(h,a)}
   rng=()=>.75;
   const stake=grenades.find(g=>g.kind==='dragonSpike'),screen=document.createElement('canvas').getContext('2d');
   const cels=new Set();
   const draws=[];
   screen.drawImage=(tile,...args)=>{
    const m=screen.getTransform();
    check(!m.b&&!m.c&&!screen.imageSmoothingEnabled,'projectiles keep square pixels');
    if(tile===missileAtlas){
     cels.add(args.slice(0,4).join());
     draws.push([...args,screen.globalAlpha]);
    }else cels.add(tile);
   };
   for(let i=0;i<12;i++)drawDragonSkill(screen,stake,grenadeFlight*i/12);
   check(cels.size>=7,'flash and animated stake');
   cels.clear();
   for(const head of [l,m,r]){
    const mouth=dragonFrame(head,dragonRelease).mouth;
    const frames=new Set();
    for(let i=0;i<120;i++){
     draws.length=0;
     drawDragonMissile(screen,mouth,{x:660,y:490},grenadeFlight*i/120);
     frames.add(JSON.stringify(draws));
    }
    check(frames.size===8,'missile and smoke hold the same eight frames');
   }
   check(cels.size>=12&&cels.has('27,784,9,9'),'animated missiles, directional sprites and smoke');
   const rolls=[],orig=rollCheck;
   try{
    rollCheck=(u,...args)=>{rolls.push(u.id);return orig(u,...args)};
    time=dragonRelease+grenadeFlight+.01;landGrenades();
   }finally{rollCheck=orig}
   check(effects.some(e=>e.stakeImpact),'stake impact');
   check(a.hp===250&&b.hp===300&&d.hp===300,'piercing stake and no spell damage');
   check(rolls.filter(id=>id===m.id).length===1&&rolls.filter(id=>id===a.id||id===b.id||id===d.id).length===4,'one spell roll, individual dodges');
   check(applyEvadePenalty(a,15)===7&&hasRoundBuff(b,'delattante')&&!hasRoundBuff(d,'delattante'),'only hit enemies slowed');
   time+=roundSeconds;check(applyEvadePenalty(a,15)===15,'slow expires');
   Object.assign(a,{x:5,y:2.5});a.s.def=0;b.y=d.y=0;
   for(const cars of [2,3,4]){
    const before=a.hp;
    r.cd=0;dragonTurn(r,a);
    const train=trains[0];train.y=a.y;
    check(train.cars===cars&&train.dir===-1,'longer train');
    for(let j=0;j<40;j++){time+=.05;advanceTrains()}
    check(!trains.length&&train.checked.size===1&&train.checked.has(a.id)&&a.ky&&l.hp===108,'one enemy contact and push');
    check(before-a.hp===25*(cars-1)+3,'train power');
   }
   rng=()=>.49;a.s.hit=0;a.atk=[0,80];a.failSafeUses=1;
   attack(a,l,false,'normal',0,false,['fireRing','control']);
   attack(a,m,false,'dragonMissile');
   attack(a,r,false,'selection');
   check(l.hp===72&&m.hp===92&&!l.burnTurns&&!l.controlled&&!r.bleedTurns&&a.failSafeUses===1,'giant halves before defense, no riders');
   check(!hasRoundBuff(a,'doubleEvadePenalty'),'giant prevents double evasion');
   for(let i=0;i<2;i++){
    hurt(r,200,{source:a});
    time+=2*roundSeconds-.05;reviveDragonHeads();check(!r.hp,'too soon');
    time+=.05;reviveDragonHeads();check(r.hp===18&&r.trainCars===4,'repeat 6D6 revival at 2R');
   }
   hurt(l,200,{source:a});time+=2*roundSeconds-.05;
   r.cd=0;dragonTurn(r,a);check(grenades.length===1,'missile still pending');
   hurt(r,200,{source:a});hurt(m,200,{source:a});tick(.05);
   check(state==='done'&&!l.hp&&$('result').textContent.includes('青チームの勝利'),'wipe takes precedence over revival and pending missiles');
  });
  console.log('Rooftop, dragon sprites, special attacks, giant, revival and simultaneous defeat OK');
  await p.evaluate(async()=>{
   await magtoughArt.decode();
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='eclipse';
   for(const h of dragonHeads)add(1,byKey[h.type]);
   for(let i=0;i<3;i++)add(0,byKey.mohawk);
   start();
   const [l,m,r,a,b,d]=units,red=battleMorale[1];
   rng=()=>.25;
   check(red.dragonFixed&&red.base===50&&red.points===150,'only three heads');
   check(!startingMorale(1,[l,m]).dragonFixed&&!startingMorale(1,[l,m,l]).dragonFixed&&
    !startingMorale(1,[l,m,r,{...a,side:1}]).dragonFixed,'partial, duplicate or mixed lineup');
   changeMorale(1,20);check(red.points===150,'no morale gain');
   changeMorale(1,-15);check(declareAE(l,'テスト',3)&&red.points===150,'no morale cost');
   for(const v of [a,b,d]){v.s.hp=v.hp=300;v.s.def=1;v.s.evade=18;v.s.ss=10;v.y=2}
   a.x=3;b.x=7.01;d.x=9;d.s.ss=100;m.hp=45;
   rng=()=>.85;l.cd=m.cd=0;dragonTurn(l,a);dragonTurn(m,a);
   const rain=grenades.filter(g=>g.kind==='magtoughRain');
   check(rain.length===10&&rain.every(g=>g.target===a)&&grenades.length===11,'ten draws with replacement, only within radius four');
   const ctx=document.createElement('canvas').getContext('2d'),drops=[];
   ctx.drawImage=(img,sx,sy,sw,sh,x,y)=>drops.push([x,y]);
   drawDragonSkill(ctx,rain[0],.10);a.x++;
   drawDragonSkill(ctx,rain[0],.48);a.x--;
   check(drops.length===10&&drops.slice(0,5).every(([x,y],i)=>x===drops[i+5][0]&&y<drops[i+5][1]),'five vertical cans per hit even if target moves');
   const old=rollCheck,counts={};
   try{
    rollCheck=(v,...args)=>{counts[v.id]=(counts[v.id]||0)+1;return old(v,...args)};
    rng=()=>.49;time=3;landGrenades();
   }finally{rollCheck=old}
   check(counts[l.id]===10&&counts[m.id]===1&&counts[a.id]===11&&counts[b.id]===1&&counts[d.id]===1,'rain rolls independently, third eye shares SS');
   check(a.hp===280&&b.hp===300&&d.hp===300&&m.hp===75&&l.healed===30,'ten physical hits after defense, heal per hit');
   check(a.confused&&b.confused&&!d.confused&&!l.confused&&loseMainAction(a)&&!a.confused,'only enemies losing SS are confused for next action');
   a.s.evade=100;landDragonSkill(rain[0]);check(l.healed===30,'miss gives no healing');
   rng=()=>.01;healFromMagtough(l);
   check(m.hp===76&&l.hp===108&&l.healed===31,'full HP caster skipped');
   m.hp=108;healFromMagtough(l);check(l.healed===31,'no healing when all full');
   l.hp=107;healFromMagtough(l);check(l.hp===108&&l.healed===32,'caster eligible if damaged');
   hurt(r,200,{source:a});updateMoraleTime();
   check(r.hp<=0&&red.base===50&&red.points===150,'head down preserves opening lock');
  });
  console.log('Dragon morale, Magtough rain and Third Eye OK');
  await p.evaluate(()=>{
   for(const [key,moves] of attackByUnit){
    for(const {kind,tags,checks} of moves.values()){
     const ranged=checks.includes('物理')&&!tags.includes('接触')&&!checks.some(c=>/反動|継続|領域/.test(c));
     check(tags.includes('遠隔')===ranged,key+' ranged '+kind);
    }
   }
   check(forcedRanged.tags.includes('遠隔')&&!forcedMelee.tags.includes('遠隔')&&misfireProfile.tags.includes('遠隔'),'forced attack tags');
   for(const u of templates){
    const sheet=document.createElement('section');
    showUnitSheet(u,sheet,derive(u),false,true);
    for(const [title,items] of attackByHeading.get(attackUnitKey(u))||[]){
     const action=[...sheet.querySelectorAll('.actionItem')].find(e=>e.querySelector('strong').textContent===title);
     check(action?.querySelectorAll('.attackTags').length===items.length,u.name+' tags '+title);
     action.querySelectorAll('.attackTags').forEach((line,i)=>{
      const actual=[...line.querySelectorAll('.attackType')].map(tag=>tag.textContent);
      check(actual.join(' ')===items[i].tags.join(' '),u.name+' attributes '+title);
     });
    }
   }
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';rng=()=>.49;
   add(0,byKey.eggra);add(0,byKey.ia);add(1,byKey.mohawk);add(1,byKey.mohawk);start();
   const [e,s,a,b]=units;
   for(const v of units){v.y=2;v.x=v.side?5:4;v.s.dice=1;v.s.hp=v.hp=150;v.s.evade=16;v.s.ss=10;v.s.hit=20;v.s.def=20;v.s.res=1}
   e.s.hit=0;e.s.ss=30;b.s.ss=100;
   resolveDuoMove(e,{key:'eggDance',target:a.id,from:e});
   b.armor=4;b.mentalArmor=2;s.s.ss=0;
   attack(s,b,true,'sesame');
   check(a.confused&&!b.confused&&a.hp===150,'dance uses SS, deals no damage');
   check(b.hp<150&&b.armor===4&&b.mentalArmor===1,'key uses hit vs dodge and mental damage');
  });
  console.log('Attack attributes, dance and key OK');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
