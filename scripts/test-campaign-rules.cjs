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
     stage:{ids:[byKey.zeed],name:'Test',terrain:'city',shape:0,enemyRelics:[]}};
    for(const key of keys)gainUnit(byKey[key]);
   };
   window.check=(pass,description)=>{if(!pass)throw Error(description)};
   beginRun();
   check(run.sharedFactor===5&&readRun().sharedFactor===5,'new run starts with 5 shared Rd');
   document.querySelector('#journey .unitChoice').click();
   const initial=5+recruitBudget(runMember(0));
   check(run.phase==='route'&&run.sharedFactor===initial&&$('sharedBalance').textContent===initial+'Rd','opening balance after starter selection');
   run.sharedFactor=0;storeRun();run=readRun();showRun();
   check(run.sharedFactor===0,'resume preserves spent balance');
   for(const u of templates){
    for(const baseOnly of [true,false]){
     const tags=categoryTags(u,[],baseOnly);
     check(['男性','女性','性別不詳'].filter(k=>tags.has(k)).length===1&&tags.has(genderTag(u)),'gender tag '+u.name);
     check(tags.has('女性？')===['salt','meika'].includes(u.type),'additional gender '+u.name);
     if(['salt','meika','viznar','jill','luster','vishnul','brahmal','vishival'].includes(u.type))check(tags.has('男性'),'male tag '+u.name);
     check(genderTags(u).every(k=>!hasAffiliation(u,k)),'gender is not an affiliation '+u.name);
    }
   }
   const partyMember=templates[byKey.frontMember];
   discover('units',unitKey(partyMember));
   const expectedGender=look=>['frontWolf','frontGoat','frontLizard','frontMoth'].includes(look)?'男性':'女性';
   for(const grigoriLook of grigoriLooks)check(genderTag({...templates[byKey.grigori],grigoriLook})==='女性','grigori '+grigoriLook);
   const doubleTagged=templates.filter(u=>['salt','meika'].includes(u.type));
   doubleTagged.forEach(u=>discover('units',unitKey(u)));
   openTagBook();
   for(const k of ['男性','女性','性別不詳','女性？']){
    document.querySelector('.tagIndex button[data-id="3:'+k+'"]').click();
    const includesParty=k==='男性'||k==='女性';
    const expected=templates.filter(u=>u!==partyMember&&genderTags(u).includes(k)).length+Number(includesParty);
    check(document.querySelectorAll('.tagResults .unitGrid tbody tr').length===expected,'gender roster '+k);
    const matches=[...document.querySelectorAll('.tagResults button')].filter(b=>b.textContent.includes(partyMember.name));
    check(matches.length===Number(includesParty),'one matching entry '+k);
    for(const u of doubleTagged){
     const entry=[...document.querySelectorAll('.tagResults button')].find(b=>b.textContent.includes(u.name));
     check(!!entry===(k==='男性'||k==='女性？'),'tag search '+k+u.name);
     if(entry){
      entry.click();
      const badges=[...document.querySelectorAll('.guideDetail .identity .tags [data-group="3"]')];
      check(badges.map(b=>b.textContent).join()==='男性,女性？','both badges '+u.name);
      $('guideBack').click();
     }
    }
    if(!matches.length)continue;
    [...document.querySelectorAll('.tagResults button')].find(b=>b.textContent.includes(partyMember.name)).click();
    const badge=()=>document.querySelector('.guideDetail .identity .tags [data-group="3"]').textContent;
    check(badge()===k&&genderTag(guidePreview.unit)===k,'detail starts on matching look');
    const buttons=[...document.querySelectorAll('.grigoriLooks button')];
    check(buttons.length===8&&buttons[k==='男性'?0:4].getAttribute('aria-pressed')==='true','selected look '+k);
    for(const [i,b] of buttons.entries()){
     b.click();
     check(badge()===expectedGender(memberLooks[i])&&categoryTags(guidePreview.unit).has(badge()),'gender switch '+memberLooks[i]);
    }
    $('guideBack').click();
   }
   $('guide').close();
   setupParty();
   for(const look of memberLooks)gainUnit(byKey.frontMember,look);
   run.stage.balanceRevision=118; // Keep the eight test members without a random ninth enemy.
   run.stage.ids=memberLooks.map(()=>byKey.frontMember);
   run.stage.frontMemberLooks=memberLooks.slice().reverse();
   showRun();run=readRun();
   check(memberLooks.every((look,i)=>genderTag(ownedUnit(i))===expectedGender(look)),'individual gender after save');
   check(['男性','女性'].every(k=>document.querySelector('.enemySummary').textContent.includes('（'+k+'） ×4')),'mixed enemy summary');
   prepareRoster();
   const mixedUnits=startingUnits(settings()).filter(u=>u.type==='frontMember');
   check(mixedUnits.length===16&&mixedUnits.every(u=>categoryTags(u).has(expectedGender(u.memberLook))),'both teams use individual looks');
   check(!partyMember.memberLook,'template not mutated');
   setupParty('mohawk','mina');run.party=[0,1];run.level=8;run.sharedFactor=7;
   nextLevel('factoryCart');
   run.losses=1;
   const choicesBefore=JSON.stringify(run.routes);
   chooseRoute(0);
   allocateFunds(3);
   document.querySelector('.enemySummary .routeBack').click();
   check(run.phase==='route'&&!run.stage&&run.losses===1&&JSON.stringify(run.routes)===choicesBefore,'return without rerolling encounters or relics');
   run=readRun();showRun();
   document.querySelectorAll('.routeCard .cardAction')[1].click();
   check(run.stage===run.routes[1]&&run.funds===3&&run.sharedFactor===4&&run.party.join()==='0,1','resume and change route without resetting party or funds');
   openDeployment();
   const firstPos=roster[0].x,selectedPositions=deploymentPositions();
   $('runBrief').querySelector('.routeBack').click();
   check(run.phase==='route'&&selectedPositions[0]?.x===firstPos&&JSON.stringify(run.routes)===choicesBefore,'return from placement and remember positions');
   chooseRoute(2);openDeployment();start();
   check(state==='running'&&!$('runBrief').querySelector('.routeBack')&&run.stage===run.routes[2],'lock final enemy choice at start');
   window.deployTest=()=>{
    run.phase='prep';prepareRoster();
    return units=startingUnits(settings());
   };
   window.rollsFor=(...values)=>{
    rng=()=>{check(values.length,'extra die');return (values.shift()-.5)/6};
    return ()=>{check(values.length===0,'unused dice: '+values);rng=()=>.49};
   };
   const keysAt=cost=>trainingPool('star'+cost).map(i=>templates[i].weapon||templates[i].type).sort().join();
   check(keysAt(2)==='blaster,clap,ydf','cost 2');
   check(keysAt(3)==='badassElectroRat,carol,girl,suma,workBot,zeed','cost 3');
   check(keysAt(5)==='aaron,ham,kyle,luster,shunya,taroman'&&pcs.every(i=>unitStars(templates[i])===([byKey.aaron,byKey.ham,byKey.kyle,byKey.luster,byKey.shunya,byKey.taroman].includes(i)?5:[byKey.zeed,byKey.badassElectroRat,byKey.suma].includes(i)?3:4)),'cost 4 and 5');
   check(basics.every(i=>unitStars(templates[i])===([byKey.ydf,byKey.blaster,byKey.clap].includes(i)?2:1)),'repeatable costs');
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
     check(team.length===Math.min(10,count)&&team.every(u=>inDeployment(u,0)&&team.every(v=>v===u||distance(u,v)>.6)),terrain+' '+count);
     rememberPositions();
    }
   }
   check(!canExpandParty(),'deployment limit is independent of ownership');
   run.party=run.owned.slice(0,30).map((_,i)=>i);
   showRun();
   check(partyStarLimit()===30&&run.party.length===10&&run.owned.length===34,'trim legacy lineups, keep reserves');
   select(15);
   check(run.party.length===10&&!run.party.includes(15)&&document.querySelector('.swapHint').textContent.includes('10体'),'full team waits for swap');
   select(1);
   check(run.party.length===10&&run.party.includes(15)&&!run.party.includes(1),'swap at unit cap with stars left');
   gainUnit(byKey.cherry);
   check(run.owned.length===35&&run.party.length===10,'new hire goes to reserves at cap');
  });
  console.log('Star limit, 10 deployed, old saves, full-team swaps and uncapped reserves OK');
  await p.evaluate(()=>{
   const original=rng;
   setupParty('taroman','suma','ham','mohawk');
   run.party=[0,1,2,3];run.relics=['collector'];
   const costs=[0,5];
   rng=()=>costs.length?(costs.shift()+.5)/6:.42;
   nextLevel();
   check(run.phase==='route'&&run.taroman.ally===0&&run.taroman.enemy===5&&partyStars()===9,'draw on route entry, not prep');
   check(run.party.length===4&&$('journey').textContent.includes('出撃コスト　★0'),'visible free cost');
   check(collectorReward([0])===5&&uniqueMember(byKey.taroman)&&!canJoinLineup(byKey.taroman,run.owned),'collector and uniqueness use five stars');
   check(unitGroup(templates[byKey.taroman])==='star5'&&unitGroup(templates[byKey.suma])==='star3','guide stars');
   chooseRoute(0);
   check(document.querySelector('.lineupCard[data-slot="0"] .unitStars').textContent==='★0','zero star marker');
   const taro=deployTest().find(u=>u.type==='taroman'&&u.side===0);
   check(deploymentCost(taro)===0&&battleStars(taro)===5&&hasBurstAccess(taro),'combat is always five');
   run=readRun();run.phase='route';run.losses=1;showRun();chooseRoute(1);
   check(run.taroman.ally===0&&run.taroman.enemy===5&&partyStars()===9,'stable redraw, retry and reload');
   run.level++;costs.push(5,0);nextLevel();
   check(run.party.join()==='0,1,3'&&partyStars()===9,'new cost keeps party order and skips an oversized unit');
   run.routes[0].ids=[byKey.taroman,byKey.suma];showRun();
   check(enemyStarTotal(run.routes[0])===3&&stageClearReward(run.routes[0])===6,'enemy zero cost and Suma reward');
   check(document.querySelector('.enemyEntry').textContent.includes('タローマン ★0'),'enemy draw shown on route');
   chooseRoute(0);
   const foe=deployTest().find(u=>u.type==='taroman'&&u.side===1);
   check(deploymentCost(foe)===0&&battleStars(foe)===5,'enemy combat is five');
   for(let cost=0;cost<=5;cost++){
    const finish=rollsFor(cost+1,6-cost);
    run.level++;stageCosts();stageCosts();finish();
    check(run.taroman.ally===cost&&run.taroman.enemy===5-cost,'independent draws '+cost);
    rng=()=>0;
    const ids=drawStarBudget([byKey.taroman,byKey.mohawk],8,8,cost);
    check(ids[0]===byKey.taroman&&ids.length===9-cost&&enemyStarTotal({ids,taromanCost:cost})===8,'count enemy star budget '+cost);
   }
   rng=original;
  });
  console.log('Taroman ally/enemy costs, stage transition, zero stars, guide, combat and rewards OK');
  await p.evaluate(()=>{
   const original=rng,t=byKey.taroman;
   let seed=1367;
   rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   setupParty('suma');
   for(let cost=0;cost<=5;cost++){
    const low=cost<=2;
    run.taroman={level:1,ally:5-cost,enemy:cost};
    run.level=1;
    const seen=new Set();
    function found(ids){
     check(ids.filter(i=>i===t).length<=1,'never duplicate Taroman');
     return ids.includes(t);
    }
    for(let n=0;n<100;n++){
     for(const stage of encounterOptions(1)){
      check(stage.taromanCost===cost,'same stage roll on every route');
      if(found(stage.ids))seen.add('early');
     }
     for(const stage of encounterOptions(3,cost)){
      const highCount=stage.ids.filter(i=>deploymentCost(templates[i],cost)>=3).length;
      check(highCount<=1,'single high slot in mixed formation');
      if(found(stage.ids)&&highCount)seen.add('mixed');
     }
     const ydf=tuneEncounter({name:'YDF軍団',ids:[],taromanCost:cost},6);
     check(enemyStarTotal(ydf)>=10&&enemyStarTotal(ydf)<=12,'YDF budget including Taroman');
     if(found(ydf.ids))seen.add('YDF');
     const stop=ydfStopIds(cost);
     check(stop.length===10,'YDF event team size');
     if(found(stop))seen.add('stop');
     const elite=tuneEncounter({name:eliteEncounter,ids:[],taromanCost:cost},9);
     check(enemyStarTotal(elite)>=20&&enemyStarTotal(elite)<=25,'elite budget');
     if(found(elite.ids))seen.add('elite');
    }
    check(seen.has('early')===low&&seen.has('YDF')===low&&seen.has('elite')===!low,'star pools '+cost+' '+[...seen]);
    check(seen.has('mixed')&&seen.has('stop'),'mixed and YDF event '+cost);
    const luna=tuneEncounter({name:'LUNA隊',ids:[],taromanCost:cost},8);
    check(found(luna.ids),'fixed LUNA member '+cost);
   }
   rng=original;
  });
  console.log('Taroman rolls choose early, mixed, YDF and elite slots without duplicates OK');
  await p.evaluate(()=>{
   setupParty('ydf','blaster','ydf','blaster');
   run.stage.ids=[byKey.ydf,byKey.blaster,byKey.snowGolem];
   const [repeat,once]=shopCandidates().pickup;
   check(partyStars()===8&&run.party.length===4,'two stars each, duplicates deploy');
   check(repeat.length===2&&repeat.includes(byKey.ydf)&&repeat.includes(byKey.blaster)&&!once.length,'guards still in repeat pool');
   check(enemyStarTotal(run.stage)===5&&stageClearReward(run.stage)===7,'two two-star guards, one summon and stage 2');
   check(enemyStarTotal({ids:['mohawk','clap','zeed','mina','kyle'].map(k=>byKey[k])})===15,'pre-battle stars only, no Kyle companions');
   check(enemyStarTotal({ids:[byKey.vishnul,byKey.brahmal,byKey.vishival]})===15,'three bosses at five stars each');
   const team=deployTest().filter(u=>u.side===0);
   check(team.map(u=>u.hp).join()==='36,28,36,28'&&team.every(u=>!hasBurstAccess(u))&&battleFunds[0]===0,'guard HP and no star grants');
   for(const u of team)u.hp=0;
   check(resolveRescues(team).size===4,'both guards get rescue checks');
   check(unitGroup(templates[byKey.snowGolem])==='summon'&&!basics.includes(byKey.snowGolem)&&!pcs.includes(byKey.snowGolem),'snow golem summons only');
   run.stage.ids=[byKey.nikolaus];const boss=deployTest().at(-1);
   resetWinter();summonWinter(boss,false);
   const snow=units.at(-1);
   check(snow.type==='snowGolem'&&!hasBurstAccess(snow)&&snow.winterOwner===boss.id,'Winter General can still summon snow golems');
  });
  console.log('YDF repeatability, HP, rewards and rescues, summon-only snow golem OK');
  await p.evaluate(()=>{
   setupParty('mohawk','ydf','kyle');
   run.party=[0,1];run.relics=['collector'];
   check(run.sharedFactor===5,'Kyle join bonus once');
   unitCondition(0).factor=5;unitCondition(1).factor=3;unitCondition(1).haloSize=2;
   prepareRunEconomy();prepareRunEconomy();
   check(run.sharedFactor===13&&!('factor' in unitCondition(0))&&!('haloSize' in unitCondition(1)),'old factors migrated once');
   check(allocateFunds(4)&&run.sharedFactor===9&&run.funds===4,'allocate before first battle');
   const [one,two]=deployTest();
   const base=stageClearReward(run.stage);
   check(collectorReward(run.party)===2&&collectorReward([0,1,2])===5,'highest deployed, excludes bench, Kyle at five');
   check(battleFunds.join()==='4,2'&&!('factorD' in one),'no opening grant, stage level for enemy');
   one.dealt=99;two.dealt=1;
   afterBattle(0);
   check(run.clearPay.collector===2&&run.clearPay.base===base+2&&run.sharedFactor===base+11&&run.funds===4,'collector, budget and carry');
   run.phase='shop';
   check(!allocateFunds(-5)&&!allocateFunds(0)&&!allocateFunds(.5)&&!allocateFunds(run.sharedFactor+1),'reject invalid allocations');
   check(allocateFunds(-4)&&run.funds===0&&run.sharedFactor===base+15,'withdraw all in shop');
   run.phase='prep';
   check(allocateFunds(6)&&allocateFunds(-1)&&run.funds===5&&run.sharedFactor===base+10,'reallocate before battle');
   run.phase='prep';run.party=[2];run.stage.ids=[byKey.doe,byKey.snowGolem];
   const [kyle,boss,snow]=deployTest();
   startChristmasTrio(settings());
   const helper=summonedUnit({...templates[byKey.ham],side:0},settings());
   check(battleFunds.join()==='5,2'&&units.filter(isTrio).length===3,'no companion or boss grants');
   check(!canSpendBurst(helper,1)&&!canRevive(helper),'summoned five-star has no combat bursts');
   helper.pp=0;recoverOnPPFailure(helper);
   hurt(helper,helper.hp+50);
   check(!helper.pp&&!helper.hp&&battleFunds[0]===5,'summon spends no funds');
   afterBattle(0);
   check(run.clearPay.collector===5,'collector uses deployed Kyle, not trio battle cost');
   mode='training';
   roster=['mohawk','ydf','zeed','mina','kyle'].map((key,i)=>({...templates[byKey[key]],id:nextId++,side:i%2,x:i+1,y:1}));
   $('trainingFundsL').value=8;$('trainingFundsR').value=4;
   units=startingUnits(settings());
   check(battleFunds.join()==='8,4','training funds on both sides');
   const small=units.filter(u=>battleStars(u)<=2);
   check(small.length===2&&units.filter(u=>battleStars(u)>=3).every(hasBurstAccess),'combat burst star threshold');
   for(const v of small){
    v.hp=1;v.pp=0;
    tryRecoveryB(v);applyRecoveryB(v,'hp');recoverOnPPFailure(v);
    check(!hasBurstAccess(v)&&!canRevive(v)&&!canSpendBurst(v,1)&&v.hp===1&&!v.pp,'no recovery or PP fallback '+v.name);
    hurt(v,100);
    check(!v.hp&&!v.reviveUsed&&!v.burstDebt&&battleFunds.join()==='8,4','no revival or fund use '+v.name);
   }
   setupParty('mohawk','ydf');run.sharedFactor=2;
   unitCondition(0).hpMissing=7;unitCondition(1).ppMissing=7;
   check(recoverBeforeStage(0,'hpMissing')===5,'one-star prep HPB');
   run.phase='shop';
   check(recoverBeforeStage(1,'ppMissing')===5&&run.sharedFactor===0,'two-star shop PPB');
   $('trainingFundsL').value=$('trainingFundsR').value=0;
   mode='rogue';
  });
  console.log('Budget migration, collector, carry, allocation and exclusions OK');
  await p.evaluate(()=>{
   setupParty('hamcel','suma');
   run.funds=14;run.sharedFactor=6;
   showRun();run=readRun();showRun();
   check(run.funds===10&&run.sharedFactor===10,'return excess from old save once');
   check(allocateFunds(-1),'withdraw at limit');
   showRun();
   const panel=document.querySelector('.fundControls'),[max,apply]=panel.querySelectorAll('button');
   max.click();
   check(panel.querySelector('input').value==='1','only space up to limit available');
   apply.click();
   check(run.funds===10&&run.sharedFactor===10,'prep maximum transfer');
   const team=deployTest(),hero=team[0],foe=team.find(u=>u.side===1);
   gainBattleFunds(hero,1,'test');
   check(hero.earnedRd===0&&battleFunds[0]===10&&hero.haloFunds===2,'full shared funds, private reserve separate');
   gainBattleFunds(foe,12,'test');
   check(foe.earnedRd===8&&battleFunds[1]===10,'partial income only counts actual gain');
   battleFunds[0]--;
   gainBattleFunds(hero,1,'test');
   check(hero.earnedRd===1&&battleFunds[0]===10,'earn again after spending');
  });
  console.log('Shared fund cap, migration, prep and both battle sides OK');
  await p.evaluate(()=>{
   const previous=rng,collector=journeyEvents.find(e=>e.id==='collector');
   for(const [limit,skill,payout] of [[10,null,5],[15,'威圧',7],[16,null,8],[15,'話術',0]]){
    setupParty('omerta',...(skill?[skill==='話術'?'ushiro':'mohawk']:[]));
    run.starUpgrades=limit-initialPartyStars;
    run.phase='event';run.sharedFactor=1;
    run.event={id:collector.id,line:99,helping:!!skill,skill};
    rng=()=>.7;
    const host=node('div');
    collector.render(host);
    if(skill){
     const list=host.querySelector('select');
     check(list.length===1&&list.value==='1'&&!list.textContent.includes('オメルタ'),'collector excludes Omerta '+skill);
     check(!resolveEventSkill(0,skill,null,15,false,run.event),'collector cannot roll for Omerta');
    }else check(host.querySelectorAll('.eventOption')[1].disabled,'only watch when alone');
    const action=host.querySelector(skill?'.eventOption.primary':'.eventOption');
    check(action.textContent.includes('予算＋'+F(limit/2)+'Rd'),'collector preview '+limit);
    action.click();
    check(run.sharedFactor===1+payout&&readRun().sharedFactor===1+payout,'collector budget '+limit+' '+skill);
    check(run.relics.includes('collector')===(skill==='話術'),'collector relic only on success');
   }
   rng=previous;
  });
  console.log('Collector event uses half the star limit on failure or refusal OK');
  await p.evaluate(()=>{
   setupParty('omerta','mohawk');
   const actor=ownedUnit(0),ev={silent:true};
   {
    const skill='威圧',info=eventSkillInfo(actor,skill,false,0);
    check(info.bonus===8&&info.label.includes('本職のスゴ味')&&!info.pp,'Omerta passive '+skill);
    const goal=info.value+8+4;
    let done=rollsFor(2,3,4);
    const r=resolveEventSkill(0,skill,null,goal,false,ev);
    done();
    check(r.total===goal&&r.detail.split('本職のスゴ味').length===3,'two retries '+skill);
    done=rollsFor(4);check(resolveEventSkill(0,skill,null,goal,false,ev).total===goal,'stop on first success');done();
    done=rollsFor(4,2);check(resolveEventSkill(0,skill,null,goal-1,true,ev).total===goal-2,'below-target reroll');done();
    done=rollsFor(2,2,2);check(resolveEventSkill(0,skill,null,99,false,ev).total<99,'stop after two retries');done();
   }
   const speech=eventSkillInfo(actor,'話術',false,0);
   const one=rollsFor(2);
   check(!speech.bonus&&!speech.retry&&resolveEventSkill(0,'話術',null,99,false,ev).total===speech.value+2,'Omerta speech has no bonus or retry');
   one();
   const need=eventSkillInfo(actor,'威圧',false,0).value+8+eventSkillInfo(ownedUnit(1),'威圧',false,1).value+7;
   const done=rollsFor(2,3,3,4);
   const result=settleRequest({name:'test',skill:'威圧',need,reward:8},[0,1]);
   done();
   check(result.total===need&&result.paid===8&&result.rolls[0].split('本職のスゴ味').length===3,'reroll only the acting member’s share on team failure');
   setupParty('kagami','jill');
   for(const [slot,skill,bonus,tries,label] of [
    [0,'閃き',8,2,'スフィンクスの叡智'],
    [1,'威圧',4,1,'恐怖は新時代の鐘を鳴らす'],
    [1,'隠密',4,1,'恐怖は新時代の鐘を鳴らす']
   ]){
    const unit=ownedUnit(slot),base=derive(unit).exploration.checks[skill];
    const info=eventSkillEstimate(unit,skill,false,slot,ev);
    check(info.score===base+bonus+3.5&&info.label.includes(label),'preview '+skill);
    const stop=rollsFor(...Array(tries).fill(2),4);
    const r=resolveEventSkill(slot,skill,null,base+bonus+4,false,ev);
    stop();
    check(r.total===base+bonus+4&&r.detail.split(label).length===tries+1,'retry '+skill);
    const fail=rollsFor(...Array(tries+1).fill(2));
    resolveEventSkill(slot,skill,null,99,false,ev);fail();
   }
   check(eventSkillInfo(ownedUnit(0),'俊敏',false,0).bonus===12,'Kagami retains paid boost');
   for(const skill of ['察知','俊敏']){
    const unit=ownedUnit(1),base=derive(unit).exploration.checks[skill],status=nextDeployment(1);
    status.c.ppMissing=status.maxPP-3;
    const info=eventSkillEstimate(unit,skill,false,1,ev);
    check(info.score===base+2+7&&info.dice===2&&nextDeployment(1).pp===3,'Jill preview '+skill);
    const pay=rollsFor(3,4);
    const job=settleRequest({skill,need:base+9,reward:4},[1]);
    pay();
    check(job.paid===4&&job.total===base+9&&nextDeployment(1).pp===0,'Jill request '+skill);
    status.c.ppMissing=status.maxPP-2;
    const skip=rollsFor(3);
    check(resolveEventSkill(1,skill,null,99,false,ev).total===base+3&&nextDeployment(1).pp===2,'Jill insufficient PP '+skill);
    skip();
   }
   for(const id of ['cart','factoryCart','districtCart']){
    setupParty('officer','ham','mohawk','officer');
    run.phase='event';run.event={id,line:99,target:'girl',action:'attack'};
    const host=node('div');
    journeyEvents.find(e=>e.id===id).render(host);
    const list=host.querySelector('select');
    check([...list.options].map(o=>o.value).join()==='1,0,3,2'&&list.options[0].text.includes('増強アンプル'),'expected damage order '+id);
   }
  });
  console.log('Kagami, Jill and Omerta exploration, costs, group retries and expected damage order on all carts OK');
  await p.evaluate(()=>{
   setupParty('ydf','totori');
   let finish=rollsFor(1,3);
   const hit=()=>eventDamageResult(ownedUnit(0),0,nextDeployment(0).hp,nextDeployment(0).hp,false);
   check(hit().includes('蘇生成功')&&unitCondition(0).rescues===1&&nextDeployment(0).hp===1,'event rescue at zero');
   finish();
   finish=rollsFor(3);
   check(eventDamageResult(ownedUnit(0),0,1,21,false).includes('目標20')&&run.owned.join()===String(byKey.totori),'severe damage once, rising target, remove slot');
   finish();
   setupParty('mohawk','totori');
   unitCondition(1).dispatch={name:'test',until:3};run.party=[0];
   check(hit().includes('最後の1人')&&nextDeployment(0).hp===1&&!unitCondition(0).rescues,'protect last available member');
   setupParty('taroman');run.taroman={level:run.level,ally:0,enemy:1};
   check(hit().includes('HP1で復帰')&&!unitCondition(0).rescues,'free Taroman keeps high-star protection');
   setupParty('mohawk','totori');
   const before=JSON.stringify(run);
   eventDamageResult(ownedUnit(0),0,1,8,true);
   check(before===JSON.stringify(run),'event gallery leaves roster intact');
   for(const id of ['cart','factoryCart','districtCart','beauty']){
    setupParty('mohawk','totori');
    run.party=[0];run.phase='event';run.event={id,line:99,target:'girl',action:'block',part:'retry',method:'力技'};
    unitCondition(0).hpMissing=nextDeployment(0).maxHP-1;
    const host=node('div');
    journeyEvents.find(e=>e.id===id).render(host);
    host.querySelector('select').value='0';
    const attempt=id==='beauty'?[1,6]:[]; // 8 + 1 - 6 fails the rescue attempt.
    rng=()=>attempt.length?(attempt.shift()-.5)/6:.49;
    host.querySelector('.eventOption.primary').click();
    if(id==='beauty')for(let n=0;n<3;n++)host.querySelector('.alleyLine').click();
    check(host.textContent.includes('蘇生失敗、ロスト'),'show event result on first play '+id);
    const report=run.event.result?.report||run.event.damage;
    check(report?.includes('蘇生失敗、ロスト')&&run.owned.join()===String(byKey.totori)&&run.party.join()==='0','event loss, bench cannot help '+id);
    run=readRun();check(run.owned.length===1,'persist result '+id);
   }
   setupParty('mohawk');
   run.phase='event';run.event={id:'districtCart',target:'girl',line:99,action:'block'};
   unitCondition(0).hpMissing=nextDeployment(0).maxHP-1;
   const district=node('div');
   journeyEvents.find(e=>e.id==='districtCart').render(district);
   district.querySelector('.eventOption.primary').click();
   check(!run.owned.length&&run.event.invite?.id===byKey.hamcel,'incoming ally prevents last member exception');
   finishInterlude();
   check(run.owned.join()===String(byKey.hamcel)&&run.party.join()==='0','newcomer can deploy');
  });
  console.log('Event rescue, severe injuries, lost slots, last fighter and all four event choices OK');
  await p.evaluate(()=>{
   setupParty(...Array(10).fill('mohawk'));
   run.phase='shop';showRun();
   run.sharedFactor=4;
   document.querySelector('.shopTabs [data-page=hire]').click();
   for(const key of ['hire','randomHire'])document.querySelector('[data-shop-key='+key+']').click();
   const bonus=run.owned.slice(10).reduce((sum,i)=>sum+recruitBudget(templates[i]),0);
   check(!document.querySelector('.dismissDialog')&&run.sharedFactor===bonus&&run.owned.length===12&&run.party.length===10,'immediate hires');
   check(document.querySelector('.rosterManager strong').textContent==='所持 12人','roster heading');
   run.shop.pendingHire={i:byKey.apostle,cost:2,pickup:false};
   storeRun();run=readRun();showRun();
   run=readRun();showRun();
   check(run.owned.length===13&&run.owned[12]===byKey.apostle&&!run.shop.pendingHire&&run.sharedFactor===bonus,'resume paid hire once');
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
   const previous=rng,lines=new Set();
   function hire(type,shopKind,method){
    setupParty('mohawk');
    run.phase='shop';run.stage.shopKind=shopKind;run.stage.ids=[byKey[type]];
    run.sharedFactor=10;showRun();
    document.querySelector('.shopTabs [data-page=hire]').click();
    const random=method==='randomHire',pool=shopCandidates(random).all[1];
    const index=(pool.indexOf(byKey[type])+.5)/pool.length;
    const rolls=random?[0,index]:method==='pickup'?[0,0,0]:[.99,0,index];
    rng=()=>rolls.shift()??.49;
    document.querySelector('[data-shop-key='+(random?method:'hire')+']').click();
    rng=previous;
    const unit=templates[byKey[type]];
    check(run.owned.at(-1)===byKey[type]&&document.querySelector('.shopReceipt').textContent.includes(unit.name+' が加入'),'hire receipt '+type);
    return document.querySelector('.shopDialog p').textContent;
   }
   for(const i of pcs.filter(i=>templates[i].squad==='LUNA隊')){
    const type=templates[i].type;
    for(const method of ['pickup','hire','randomHire']){
     const text=hire(type,'niji',method);
     check(nijiLines['luna_'+type]?.includes(text),'Niji teammate '+type+' '+method);
     lines.add(text);
    }
   }
   check(lines.size===5,'one distinctive comment per teammate');
   check(nijiLines.pickup.includes(hire('jiro','niji','pickup')),'all affiliations is not a teammate');
   check(nijiLines.hire.includes(hire('suma','niji','randomHire')),'ordinary Niji hire');
   check(shopLines.pickup.includes(hire('salt','regular','pickup'))&&clinicLines.hire.includes(hire('viznar','clinic','randomHire')),'other shops unchanged');
  });
  console.log('Niji LUNA hiring dialogue, pickup, regular and random hires OK');
  await p.evaluate(()=>{
   setupParty('girl','officer','soboro');
   const checks=node('select'),pp=nextDeployment(2).pp;
   addSkillOptions(checks,run.owned,'俊敏',false);
   check([...checks.options].map(o=>o.value).join()==='2,1,0'&&nextDeployment(2).pp===pp,'rank by skill dice and support without payment');
   const support=node('select');
   addSkillOptions(support,run.owned,'察知',false);
   check(support.value==='1','2+3D6 beats 6+1D6');
   setupParty('ham','mohawk','mohawk');
   run.phase='event';run.event={id:'lostCat',line:0};showRun();
   document.querySelector('.skipEvent').click();
   const catList=document.querySelector('.alleyPanel select');
   check([...catList.options].map(o=>o.value).join()==='1,2,0'&&catList.value==='1','lost cat sorts lowest intimidation first and keeps ties stable');
   const normalList=node('select');
   addSkillOptions(normalList,run.owned,'威圧',false);
   check(normalList.value==='0','ordinary intimidation checks still put highest first');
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
   rng=()=>.49;iceWalls=[];effects=[]; // Keep previous random battles out of the trap contest.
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
   check(u.stunEffect.attribute==='end'&&u.stunEffect.sourceId===k.id,'physical stun despite SS opposed roll');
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
   setupParty('kyle','hamcel','zeed');run.starUpgrades=2;run.party=[0,1,2];
   allocateFunds(3);prepareRoster();
   units=startingUnits(settings());
   startChristmasTrio(settings());
   const [kyle,hamcel,zeed,enemy]=units,tony=units.find(u=>u.type==='tony');
   rng=()=>0;
   check(battleFunds.join()==='3,2'&&hamcel.haloFunds===3,'team funds and private reserve');
   const startRage=kyle.rageNow;
   spendPP(kyle,5);
   check(battleFunds[0]===3&&kyle.rageNow===startRage+5,'ordinary PP use');
   tony.pp=0;
   check(!activationReady(tony,4)&&tony.pp===10&&battleFunds[0]===1,'companion uses shared PPB');
   tryRecoveryB(tony);
   check(battleFunds[0]===1&&tony.pp===10&&!canSpendBurst(tony,2),'no borrowing on additional entry');
   hamcel.hp=5;tryRecoveryB(hamcel);
   check(hamcel.hp===15&&hamcel.haloFunds===2&&battleFunds[0]===0&&!hamcel.burstDebt,'common 1 then private 1');
   hurt(zeed,zeed.hp+20);
   check(zeed.hp===Math.ceil(zeed.s.hp/2)&&battleFunds[0]===-4&&zeed.burstDebt===4&&zeed.reviveUsed&&hamcel.haloFunds===2,'three-star revival cannot take private funds');
   tryRecoveryB(hamcel);
   check(battleFunds[0]===-4&&hamcel.haloFunds===0&&!hamcel.burstDebt,'private funds before borrowing');
   critical(kyle,100);
   check(battleFunds[0]===-3&&zeed.burstDebt===4,'income does not erase penalty');
   kyle.pp=0;applyRecoveryB(kyle,'pp');
   check(kyle.burstDebt===2&&battleFunds[0]===-5&&!canSpendBurst(hamcel,1),'floor shared by team');
   hurt(enemy,enemy.hp);
   check(enemy.hp===Math.ceil(enemy.s.hp/2)&&battleFunds[1]===-1&&enemy.burstDebt===1,'enemy revival');
   hurt(enemy,enemy.hp);
   check(enemy.hp===0&&battleFunds[1]===-1,'revival limit');
   hurt(tony,tony.hp);
   check(tony.hp===0&&!kyle.reviveUsed,'no companion overdraft');
   gainBattleFunds(kyle,8,'test');tony.hp=tony.s.hp;
   hurt(tony,tony.hp);
   check(tony.hp===10&&battleFunds[0]===0&&kyle.reviveUsed,'shared trio revival once');
   unitCondition(0).hpMissing=5;run.sharedFactor=0;
   check(!recoverBeforeStage(0,'hpMissing'),'no overdraft in prep');
   run.sharedFactor=2;unitCondition(0).hpMissing=9;unitCondition(0).ppMissing=3;
   const end=rollsFor();
   check(recoverBeforeStage(0,'hpMissing')===5&&unitCondition(0).hpMissing===4,'fixed HPB in prep');
   run.phase='shop';
   check(recoverBeforeStage(0,'ppMissing')===3&&run.sharedFactor===0,'shop PPB capped to missing PP');
   end();
  });
  console.log('PP spending, HPB, PPB, revival and shared factor balance OK');
  await p.evaluate(()=>{
   setupParty('hamcel','zeed','kyle','girl','soboro');
   run.starUpgrades=5;run.party=fitParty([0,1,2,3,4]);
   prepareRoster();
   units=startingUnits(settings());
   const [hero,zeed,kyle,girl]=units;
   Object.assign(hero,{hp:3,pp:4,burstDebt:2,rageNow:87,dealt:11});
   Object.assign(zeed,{hp:0,pp:1,burstDebt:1,rageNow:98});
   Object.assign(kyle,{hp:0,faint:{hp:3},pp:2,rageNow:60});
   girl.rageNow=59;
   battleFunds[0]=-3;
   Object.assign(unitCondition(4),{hpMissing:20,ppMissing:20});
   // One shared 4, then 1+2+3+4 for the hero, 1+1 for Zeed, four reserve dice.
   const rolls=[4,1,2,3,4,1,1,1,1,1,1];
   rng=()=>{check(rolls.length,'unexpected roll');return (rolls.shift()-.5)/6};
   afterBattle(0);
   rng=()=>0;
   const [a,b,c,d,e]=run.owned.map((_,i)=>nextDeployment(i));
   check(!rolls.length&&a.hp===7&&a.pp===8&&b.hp===5&&b.pp===5&&c.hp===7&&c.pp===6,'shared recovery');
   check(d.hp===d.maxHP&&d.pp===d.maxPP&&e.c.hpMissing===20-F(templates[byKey.soboro].p[1]/3)-2,'caps and reserves');
   check(a.c.bonus===20&&a.c.depth===0&&hero.burstDebt===2&&run.funds===0,'debt, raw record and negative reset');
   check(b.c.depth===1&&b.c.bonus===0,'debt reaches 100%');
   check(c.c.bonus===5&&d.c.bonus===0&&hero.haloFunds===4&&run.clearPay.base===stageClearReward(run.stage),'no extra halo payout');
   check(run.restReport.some(s=>s.includes('4D6')&&s.includes('＋10％')),'penalty report');
   setupParty('aaron');
   run.funds=10;prepareRoster();units=startingUnits(settings());
   const u=units[0];hurt(u,u.hp);
   check(battleFunds[0]===7&&u.hp===Math.ceil(u.s.hp/2),'Aaron leaves balance after revive');
   const before=JSON.stringify(run.conditions);
   afterBattle(1);
   check(before===JSON.stringify(run.conditions)&&run.funds===10,'loss restores previous state');
   setupParty('zeed','mohawk');
   const [spender,ally]=deployTest();
   spender.rageNow=ally.rageNow=59;spender.pp=0;
   applyRecoveryB(spender,'pp');
   gainBattleFunds(ally,5,'test');
   afterBattle(0);
   check(run.funds===3&&unitCondition(0).bonus===5&&unitCondition(1).bonus===0,'only borrower pays even after full repayment');
  });
  assert.deepEqual(errors,[]);
  console.log('Scene recovery, debt dice, carry, depth, rewards and retry OK');
  await p.evaluate(()=>{
   setupParty('zeed');
   for(const [n,cost] of [[0,3],[19,3],[20,4],[40,4],[-1,2]]){
    const [ally,enemy]=deployTest();
    for(const u of [ally,enemy]){
     battleFunds[u.side]=0;
     const finish=rollsFor(...(n<0?[3,3]:[]));
     hurt(u,u.hp+n);
     finish();
     check(u.hp===Math.ceil(u.s.hp/2)+(n<0?1:0)&&!u.faint&&battleFunds[u.side]===-cost&&u.burstDebt===cost,'revival threshold '+n);
    }
   }
   const [ally]=deployTest();
   ally.armor=2;
   const finish=rollsFor();
   hurt(ally,ally.hp+21,{physicalAttack:true});
   finish();
   check(ally.burstDebt===3,'use damage after armor');
   setupParty('hakurato','taroman','zeed');run.party=[0,1,2];run.starUpgrades=2;run.funds=12;
   const [fire,taro,oddHP]=deployTest();
   hurt(fire,fire.hp);
   check(fire.hp===fire.s.hp&&fire.hakuratoRevives===1,'Hakurato full revival');
   oddHP.s.hp=oddHP.hp=21;
   hurt(oddHP,21);check(oddHP.hp===11,'revival rounds up');
   taro.s.pp=40;taro.pp=21;
   spendPP(taro,1);
   check(taro.taroRecovery&&taro.pp===35,'free PP recovery B3 restores 15');
  });
  console.log('Both teams: revival at 0, -19, -20, below -20, faint, armor OK');
  await p.evaluate(()=>{
   // Low-star units proceed directly to the post-battle rescue check.
   const fallenParty=deployTest;
   setupParty('apostle','apostle','totori');
   run.positions[2]={x:2,y:3};
   const first=unitCondition(0),second=unitCondition(1);
   let [a,b]=fallenParty();
   battleFunds[0]=6;
   hurt(a,a.hp+20);hurt(b,b.hp+19);
   check(a.fatalHP===-20&&b.fatalHP===-19,'raw HP');
   // One die for the second patient only, then 15+2 fails, 15+2 fails, 15+3 succeeds.
   let finish=rollsFor(2,2,2,3,4);
   afterBattle(0);finish();
   check(run.funds===6&&run.sharedFactor===stageClearReward(run.stage),'no refund or loss of funds on failed rescue');
   check(run.owned.length===2&&unitCondition(0)===second&&!first.rescues&&second.rescues===1,'same-name patients');
   check(run.party.join()==='0,1'&&run.positions[1].y===3&&nextDeployment(0).hp===5,'slot migration');
   check(run.rescueReport.includes('蘇生成功')&&run.rescueReport.includes('ロスト'),'result');
   check(!document.querySelector('.resuscitation')&&run.pendingRescues.length===2,'rescue results wait for the shop');
   run=readRun();enterRewards();
   const box=document.querySelector('#journey .returnReports');
   check(box.querySelectorAll('.resuscitation svg').length===2&&box.textContent.includes('蘇生成功')&&box.textContent.includes('蘇生失敗'),'shop renders both rescue outcomes after resume');
   check(!document.querySelector('#journey .rescueSummary'),'no duplicate rescue summary');
   run=readRun();showRun();
   check(!document.querySelector('.resuscitation')&&document.querySelector('#journey .rescueSummary').textContent===run.rescueReport,'summary only after reload');
   run=readRun();
   check(unitCondition(0).rescues===1,'rescue count saved');
   [a]=fallenParty();hurt(a,a.hp);
   finish=rollsFor(1,4,3); // 19 would have saved this unit last time.
   afterBattle(0);finish();
   check(run.owned.length===1&&run.owned[0]===byKey.totori,'target 20, HP exactly zero');
   setupParty('mohawk','kagami');
   run.party=[0];run.relics=['socrates'];
   [a]=fallenParty();hurt(a,a.hp);
   finish=rollsFor(1,3,2,2,2,2); // Attempts, scene recovery and bench rest only.
   afterBattle(0);finish();
   check(run.owned.length===1&&run.owned[0]===byKey.kagami&&run.rescueReport.includes('ロスト'),'no rescue from the bench');
   setupParty('mohawk','kagami');
   run.party=[0,1];run.relics=['socrates'];
   [a]=fallenParty();hurt(a,a.hp);
   finish=rollsFor(1,6,2,4,4,3);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&run.sharedFactor===stageClearReward(run.stage)+1,'deployed rescuer, 20+3D6, double success adds budget');
   setupParty('mohawk','totori','girl');
   run.party=[0,1];
   [a]=fallenParty();hurt(a,a.hp+20);
   finish=rollsFor(2); // 15+2, no extra dice from Girl on the bench.
   check(resolveRescues(units.filter(u=>u.side===0)).get(0)===false,'no support from reserves');
   finish();
   setupParty('mohawk','tomi','saki');
   run.party=[0,1];
   [a,b]=fallenParty();b.pp=5;hurt(a,a.hp+20);
   finish=rollsFor(2,3,3,3,3,3);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&nextDeployment(1).pp===3,'spend boost PP before recovery');
   setupParty('mohawk','girl','tomi');
   [a,,b]=fallenParty();b.pp=4;hurt(a,a.hp+20);
   finish=rollsFor(2,2,2,4);
   afterBattle(0);finish();
   check(unitCondition(0).rescues===1&&nextDeployment(2).pp===8,'support dice, PP not yet recovered');
   setupParty('mohawk','kyle');
   [a,b]=fallenParty();startChristmasTrio(settings());
   hurt(a,a.hp+20);b.hp=0;
   finish=rollsFor(3);
   afterBattle(0);finish();
   check(run.owned.length===1&&run.rescueReport.includes('ロスト'),'no rescuer, companions excluded');
   setupParty('mohawk');
   [a]=fallenParty();hurt(a,a.hp+20);
   finish=rollsFor(3);afterBattle(0);finish();
   check(runEnding()==='lost'&&!run.owned.length,'no surviving owned unit');
   enterRewards();
   check(run.phase==='lost'&&document.querySelector('#journey .resuscitation').textContent.includes('ロスト'),'loss report');
   for(const kind of ['regular','niji','clinic','clear']){
    setupParty('mohawk','totori','officer');
    run.party=[0,1];run.stage.shopKind=kind;run.level=kind==='clear'?10:3;
    if(kind!=='clear')unitCondition(2).dispatch={name:'巡回代行',skill:'察知',need:8,reward:3,start:2,until:3};
    [a]=fallenParty();hurt(a,a.hp+20);
    rng=()=>.3;
    afterBattle(0);
    const paid=run.sharedFactor;
    run=readRun();enterRewards();
    const notices=document.querySelectorAll('#journey .returnReports .fieldReport');
    check(run.phase===(kind==='clear'?'clear':'shop')&&notices.length===(kind==='clear'?1:2),'entry reports '+kind);
    check(notices[0].classList.contains('resuscitation')&&notices[0].textContent.includes('モヒカン')&&notices[0].textContent.includes('ロスト'),'keep lost patient after slot changes');
    if(kind!=='clear')check(notices[1].classList.contains('returning')&&notices[1].title.includes('YDF')&&notices[1].style.getPropertyValue('--cue')==='0.12s','stagger combined outcomes');
    run=readRun();showRun();
    check(!document.querySelector('.fieldReport')&&run.sharedFactor===paid,'no repeat or re-roll '+kind);
   }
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
   setupParty('zeed');run.phase='shop';run.level=6;run.sharedFactor=40;run.stage.shopKind='niji';
   run.clearPay={level:6,base:0};showRun();
   const partyTab=()=>document.querySelector('.shopTabs [data-page=party]').click();
   const invest=()=>document.querySelector('[data-shop-key=invest]');
   partyTab();invest().click();buy().click();invest().click();
   check(run.sharedFactor===25&&partyStarLimit()===11&&reservedStars()===4&&run.relicPurchases===0,'repeated investments and instant expansion');
   run=readRun();showRun();
   check(run.starInvestments[8]===4&&document.querySelector('.starSchedule').textContent.includes('ステージ8クリアで★＋4'),'reservation saved');
   const win=level=>{
    run.level=level;delete run.shop;run.stage.shopKind='clinic';deployTest();afterBattle(0);enterRewards();partyTab();
   };
   win(7);
   check(partyStarLimit()===11&&!invest().disabled,'first win, last eligible shop');
   invest().click();
   check(run.starInvestments[9]===2&&reservedStars()===6,'overlapping investments');
   run.level=8;delete run.shop;deployTest();afterBattle(1);
   check(partyStarLimit()===11&&reservedStars()===6,'loss does not mature investments');
   win(8);
   check(!invest()&&partyStarLimit()===15&&reservedStars()===2&&document.querySelector('.rescueSummary').textContent.includes('★11 → ★15'),'payout after second clear');
   run=readRun();showRun();
   check(partyStarLimit()===15&&!expandParty(true),'no duplicate payout or late orders');
   win(9);
   check(!invest()&&partyStarLimit()===17&&!reservedStars()&&expandParty(),'last payout before final battle, instant still available');
   setupParty('zeed');run.phase='shop';run.starUpgrades=17;run.sharedFactor=21;run.clearPay={level:2,base:0};showRun();
   partyTab();invest().click();
   check(invest().disabled&&!expandParty(true)&&canExpandParty()&&run.sharedFactor===16,'one star left after reservation');
   buy().click();
   check(!expandParty()&&buy().disabled&&partyStarLimit()+reservedStars()===30&&run.sharedFactor===11,'reservation counts for cap');
   setupParty('kyle');check(partyStarLimit()===10&&!reservedStars(),'new run');
   setupParty('mohawk','ydf','zeed');run.phase='shop';run.party=[0,1];run.sharedFactor=12;run.clearPay={level:run.level,base:0};
   showRun();
   document.querySelector('.shopTabs [data-page=give]').click();
   const fundButton=key=>document.querySelector('.shopList [data-shop-key="'+key+'"]');
   const setAmount=value=>{
    const input=document.querySelector('.shopCustom input');
    input.value=value;input.dispatchEvent(new Event('input'));
   };
   check(fundButton('return-all').disabled&&fundButton('give-custom').disabled,'empty withdrawal and custom amount');
   for(const value of [-1,0,1.5,13]){
    setAmount(value);
    check(fundButton('return-custom').disabled&&fundButton('give-custom').disabled,'invalid allocation '+value);
   }
   setAmount(3);
   fundButton('give-custom').click();
   check(run.funds===3&&run.sharedFactor===9&&readRun().funds===3&&run.party.join()==='0,1','shop allocation and save');
   check(fundButton('return-5').disabled&&!fundButton('give-5').disabled,'separate balances');
   fundButton('return-all').click();
   check(run.funds===0&&run.sharedFactor===12&&readRun().funds===0,'shop withdrawal and save');
   fundButton('give-5').click();
   check(run.funds===5&&run.sharedFactor===7,'quick allocation');
   fundButton('give-all').click();
   check(run.funds===10&&run.sharedFactor===2&&fundButton('give-all').disabled&&!fundButton('return-1').disabled,'shop caps transfer and leaves excess in budget');
   check(!allocateFunds(1),'direct transfer cannot exceed cap');
   fundButton('return-1').click();
   check(run.funds===9&&run.sharedFactor===3,'withdraw partial amount');
   setAmount(2);
   check(fundButton('give-custom').disabled&&!fundButton('return-custom').disabled,'custom amount respects headroom');
   for(const [count,price,left] of [[0,5,3],[1,5,2],[2,5,1],[3,6,3],[4,6,2],[5,6,1],[6,7,3],[8,7,1],[9,8,3],[18,11,3]]){
    run.relicPurchases=count;
    check(relicPrice()===price&&relicPricing().remaining===left,'relic price at '+count);
   }
  });
  console.log('Shop formation, purchases, insufficient funds, save and new run OK');
  await p.evaluate(()=>{
   let seed=77;
   rng=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
   mode='rogue';setupParty('zeed');run.phase='prep';
   const seen=new Set(),starTotals=new Set();
   for(const level of [5,6,7,8,9]){
    run.level=level;
    const examples=new Map();
    for(let n=0;n<120;n++){
     const routes=encounterOptions(level);
     check(routes.length===3,'three routes');
     if(level>=6&&level<=8)check(new Set(routes.map(s=>s.name)).size===3,'different encounters');
     for(const stage of routes){
      const {ids,name}=stage,stars=enemyStarTotal(stage);
      const key=level+' '+name;
      seen.add(key);examples.set(name,stage);
      const tag=t=>ids.every(i=>categoryTags(templates[i],[]).has(t));
      check(ids.every((i,j)=>unitStars(templates[i])<3||ids.indexOf(i)===j),'same high-star member twice');
      const snapshot=JSON.stringify(stage);
      tuneEncounter(stage,level);
      check(snapshot===JSON.stringify(stage),'stable encounter '+key);
      if(level===5)check(name!==allianceEncounter,'no alliance on 5');
      if(level===6)check(name!==mohawkEncounter&&!ids.includes(byKey.aaron),'removed stage 6 enemies');
      if(level===7)check(![ratEncounter,sisterEncounter,'妹たち'].includes(name),'moved stage 7 encounters');
      if(name===dollEncounter){
       const count=ids.filter(i=>i===byKey.grigori).length;
       check(ids[0]===byKey.pj&&count>=({5:3,6:4,7:6})[level]&&count<=({5:4,6:5,7:8})[level],'extra dolls '+key);
      }
      if(name===allianceEncounter){
       check(tag('世紀末覇者')&&ids.includes(byKey.zeed),'alliance leaders');
       check(level===6?stars>=11&&stars<=13:level===7&&ids.includes(byKey.aaron)&&stars===15,'alliance rewards');
      }
      if(name===mohawkEncounter)check(level===5&&tag('世紀末覇者')&&stars>=8&&stars<=12,'raiders');
      if(name==='YDF軍団')check(tag('YDF')&&ids.includes(byKey.blaster)&&ids.includes(byKey.ydf)&&stars>=10&&stars<=12,'YDF');
      if(name==='ロボット軍団')check(tag('ロボット')&&stars>=10&&stars<=12,'robots');
      if([mohawkEncounter,'YDF軍団','ロボット軍団'].includes(name))check(ids.every(i=>deploymentCost(templates[i],stage.taromanCost)<=2&&!templates[i].eventOnly),'low-cost pool');
      if(name===ratEncounter){run.stage=stage;check(level===6&&dischargeTerritory(),'rat territory follows stage');}
      if(taggedFive[name]){
       check(ids.length===5&&ids.every(i=>(pcs.includes(i)||basics.includes(i))&&!templates[i].eventOnly),'five regular units');
       if(name==='女子会'){
        prepareLooks(stage);
        const looks=enemyLooks(stage,'frontMember').slice();
        check(ids.every(i=>genderTag({...templates[i],memberLook:i===byKey.frontMember?looks.shift():undefined})==='女性'),'female appearance');
       }else check(tag(taggedFive[name]),'actual tag '+key);
      }
      if(level===9){
       check(stars>=20&&stars<=25&&ids.every(i=>pcs.includes(i)&&deploymentCost(templates[i],stage.taromanCost)>=3),'elite star budget');
       starTotals.add(stars);
      }
     }
    }
    for(const stage of examples.values()){
     run.routes=[stage];run.stage=stage;storeRun();
     const saved=readRun();
     check([saved.stage,saved.routes[0]].every(s=>s.ids.join()===stage.ids.join()),'no redraw on resume');
     for(const terrain of ['city','plant']){
      run.stage.terrain=terrain;prepareRoster();
      const enemies=roster.filter(u=>u.side===1);
      check(enemies.length===stage.ids.length&&enemies.every(u=>enemies.every(v=>v===u||distance(v,u)>.6)),'enemy placement '+stage.name);
     }
    }
   }
   check(starTotals.size===6&&seen.has('5 '+mohawkEncounter)&&seen.has('6 '+sisterEncounter)&&seen.has('6 '+ratEncounter),'new pools and totals');
   for(const [level,name] of [[5,allianceEncounter],[6,mohawkEncounter],[7,'妹たち'],[7,ratEncounter]]){
    run.level=level;run.stage={name,ids:[byKey.mohawk],shape:1,balanceRevision:220};run.routes=[run.stage];storeRun();
    const migrated=readRun();
    check(migrated.stage.name!==name&&migrated.stage.ids.length>1&&migrated.stage.ids.join()===migrated.routes[0].ids.join(),'migrate both views of '+name);
    run.phase='shop';storeRun();check(readRun().stage.ids.length===1,'completed lineup preserved');run.phase='prep';
   }
   const prior={name:dollEncounter,ids:[byKey.pj,...Array(5).fill(byKey.grigori)],extraGrigori:true};
   tuneEncounter(prior,7);tuneEncounter(prior,7);
   check(prior.ids.length===7,'old dolls receive one extra only once');
   const repeated={ids:[byKey.viznar],reinforcement:'unagi'};
   check(!reinforcementCount(repeated)&&enemyStarTotal(repeated)===4,'one Viznar');
   setupParty('aaron');run.stage.ids=[byKey.aaron];
   check([false,true].every(random=>!shopCandidates(random).all[1].includes(byKey.aaron))&&!shopCandidates().pickup[1].length,'owned unique excluded');
   const money=run.sharedFactor;
   gainUnit(byKey.aaron);check(run.owned.length===1&&run.sharedFactor===money,'unique recruitment');
  });
  console.log('Stage 5–9 routes, tags, star budgets, placement, migration and uniqueness OK');
  await p.evaluate(()=>{
   setupParty('zeed');
   run.level=9;run.stage={...run.stage,name:'固有PC部隊',ids:pcs.slice(0,5)};
   run.routes=[run.stage];storeRun();
   const old=readRun();
   check(old.stage.name==='★３以上の部隊'&&encounterName('★２以上の部隊')===old.stage.name&&old.routes[0].name===old.stage.name,'legacy encounter name');
   check(enemyStarTotal(tuneEncounter(old.stage,9))>=20&&enemyStarTotal(old.stage)<=25,'retain legacy encounter upgrade');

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
   check(boost(zeed,'命中',margin(0))===1&&blue.points===147&&zeed.pp===pp&&zeed.rageNow===rageNow+3,'AE paid in morale raises rage without PP use');
   check(!canSpendBurst(guard,1),'two-star cannot borrow');
   hurt(guard,guard.hp+50);settleMoraleDowns();updateMoraleBars();
   const checkLoss=cost=>Math.abs(moralePercent(blue)-(49-20*cost/14))<1e-8&&Math.abs(moralePercent(red)-(50+20*cost/14))<1e-8;
   check(blue.totalCost===14&&blue.costs.size===5&&checkLoss(2)&&$('blueMorale').getAttribute('aria-valuenow')==='46.1','weighted loss and kill');
   tony.reviveUsed=true;hurt(tony,tony.hp+50);settleMoraleDowns();
   check(checkLoss(5),'companion counts for three stars');
   const extra=summonedUnit({...templates[byKey.officer],side:0,id:nextId++,x:2,y:4},settings());
   hurt(extra,extra.hp+50);settleMoraleDowns();
   check(checkLoss(5),'summon excluded');
   const testSide=startingMorale(0,[zeed,{...templates[byKey.aaron],summoned:true,side:0},{...templates[byKey.pom],side:0}],true);
   check(testSide.size===1&&testSide.base===50,'summons excluded from opening morale');
   hurt(enemy,enemy.hp);settleMoraleDowns();
   check(enemy.hp>0&&checkLoss(5),'immediate revival excluded');
   const oldHP=enemy.hp;
   enemy.hp=0;pendingMoraleDowns.add(enemy);settleMoraleDowns();enemy.hp=oldHP;
   check(Math.abs(moralePercent(blue)-(49-20*5/14+20))<1e-8&&Math.abs(moralePercent(red)-(30+20*5/14))<1e-8,'defeating entire enemy lineup grants 20 and costs them 20');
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
   rng=()=>.30;
   check(rollBoostLevel(zeed,[1,2,3],margin(-15.5))===3&&rollBoostLevel(zeed,[1,2,3],margin(-16))===0,'combined boost cutoff');
   rng=()=>.45;
   changeMorale(0,200);
   check(blue.points===300&&aeChance(zeed,.5,0)===.75&&aeChance(zeed,.9,-6)===1,'high morale and cap');
   check(!boost(zeed,'命中',margin(-9))&&blue.points===300,'unwinnable boost');
   check(!allyYell(kyle,'命中',{},margin(-13))&&blue.points===300,'unwinnable support');
   check(allyYell(kyle,'命中',{},margin(-12))===2&&blue.points===297,'support paid once');
   zeed.pp=0;battleFunds[0]=-5;
   check(!activationReady(zeed,3)&&blue.points===297,'skills never spend morale');
   check(boost(zeed,'回避',margin(0))===1&&blue.points===294&&zeed.pp===0,'morale without PP');
   changeMorale(0,-200);
   check(blue.points===0&&aeChance(zeed,.5,0)===.25,'low morale and floor');
   zeed.pp=7;blue.points=2;
   check(declareAE(zeed,'test',3)&&blue.points===2&&zeed.pp===4,'full PP fallback');
   zeed.hp=1;zeed.pp=1;
   const done=rollsFor(5);passForPP(zeed);done();
   check(zeed.hp===6&&zeed.pp===6&&battleFunds[0]===-5,'single die for HP and PP');
   battleFunds[0]=-4;recoverOnPPFailure(zeed);
   check(zeed.pp===6&&battleFunds[0]===-4,'PPB floor');
   battleFunds[0]=-3;applyRecoveryB(zeed,'pp');
   check(battleFunds[0]===-5,'PPB exactly at floor');
   battleFunds[0]=-4;zeed.hp=1;applyRecoveryB(zeed,'hp');
   const cappedHP=zeed.hp;applyRecoveryB(zeed,'hp');
   check(battleFunds[0]===-5&&zeed.hp===cappedHP&&cappedHP>1,'HPB floor');
  });
  await p.evaluate(()=>{
   setupParty('kyle','mohawk','officer');run.party=[0,1];
   unitCondition(2).ppMissing=999;
   for(const [slot,loss] of [[0,20],[1,4]]){
    for(const i of run.party)unitCondition(i).ppMissing=i===slot?nextDeployment(i).maxPP:0;
    const live=deployTest();
    const preview=startingMorale(0,roster,true),opening=startingMorale(0,live);
    check(preview.base===50-loss&&opening.base===preview.base&&opening.size===2,'fatigue by deployed stars, not headcount');
   }
   const [heavy,light]=units.filter(v=>v.side===0);
   heavy.hp=heavy.s.hp/2;light.pp=light.s.pp/2;
   check(startingMorale(0,units).fatigueLoss===12,'sum weighted HP and PP before flooring');
   heavy.hp=heavy.s.hp;
   check(startingMorale(0,units).fatigueLoss===2,'low-cost PP loss');
   heavy.hp=1;heavy.s.hp=10;light.pp=light.s.pp;
   check(startingMorale(0,units).fatigueLoss===18,'high-cost HP loss');
   check(startingMorale(0,[]).base===50,'no fatigue for empty side');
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
   check(state==='done'&&run.won&&run.morale===45&&readRun().morale===45,'only final kill gain carries into save');
   unitCondition(0).hpMissing=0;unitCondition(0).ppMissing=0;
   deployTest();startMorale();
   check(battleMorale[0].base===45&&battleMorale[1].base===50,'blue carry only');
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
   check(links('aaron','zeed').affiliation===2,'five and three stars');
   const officer=templates.find(u=>u.type==='officer'),squad=templates.find(u=>u.type==='ydf');
   check(moraleLinks([officer,squad]).affiliation===.35,'one and two stars');
   const largest=links('officer','officer','officer','aaron','zeed');
   check(largest.affiliationName==='YDF'&&largest.affiliationSize===3&&largest.affiliation===.6&&largest.relationships===3,'headcount first, relationships still apply');
   for(const tied of [links('officer','ydf','cherry','mina'),links('mina','cherry','ydf','officer')]){
    check(tied.affiliationName==='チェリー家'&&tied.affiliation===2,'strongest tied affiliation only, independent of order');
   }
   check(moraleLinks([{...officer,squad:'YDF'},squad]).affiliation===.35,'same tag counts once per member');
   const team=Array.from({length:10},()=>({...officer,side:1}));
   const officers=startingMorale(1,team,true);
   check(officers.size===10&&officers.points===509&&officers.base===50.9,'low-star bonus only changes affiliation');
   check(moraleLinks(templates.filter(isDragon)).affiliation===6,'boss affinity unchanged');
   check(links('aiou','seer','viznar','luster','taroman','salt').relationships===-18,'negative links');
   check(links('aaron','zeed').relationships===3&&links('aaron','hamcel').relationships===-1,'directed links');
   mode='rogue';setupParty('cherry','hakurato','mina','ia');run.starUpgrades=2;run.party=[0,1,2];
   showRun();
   const preview=document.querySelector('.partyMorale');
   check(preview.textContent.includes('57.3')&&preview.title.includes('所属関係 ＋2％（チェリー家・3体）'),'preview excludes reserve');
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
   check(['命中ブーストLv1','命中ブーストLv2'].every(label=>sheet.textContent.includes(label)),'Cage aim boosts in sheet');
   for(const v of units){v.cd=10;v.hp=v.s.hp=200;v.s.def=v.s.res=0;v.s.evade=9}
   h.cd=0;h.s.hit=18;h.rageNow=0;startMorale(); // isolate defense from activation at 50%
   const blue=battleMorale[0],points=blue.points,pp=h.pp;
   const rolls=[],originalRoll=rollCheck;
   try{
    rollCheck=(u,...args)=>{rolls.push(u.id);return originalRoll(u,...args)};
    tick(.01);
    check(grenades.length===1&&grenades[0].kind==='hamDebris'&&h.chargeTarget==null,'group attack before rush');
    time+=hamImpactSeconds+grenadeFlight+.01;landGrenades();
   }finally{rollCheck=originalRoll}
   check(rolls.join()==='0,1,2','one aim and two evades, radius inclusive');
   check(a.hp===191&&b.hp===191&&outside.hp===200&&friend.hp===200,'halve 5D6 plus strength once per enemy only');
   check(h.hp===200&&h.pp===pp&&blue.points===points&&h.hammerBreakAt==null,'no drugs, break or attack concentrate on debris');
   a.x=8;b.x=9;units=[h,a,b];
   check(hamDebrisTarget(h,a,[a,b])===a,'debris reach includes distance six');
   a.x=8.01;
   check(hamDebrisTarget(h,a,[a,b])===null,'no debris beyond six');
   a.x=6;b.s.evade=21;
   launchHamDebris(h,a);time+=hamImpactSeconds+grenadeFlight+.01;landGrenades();
   check(a.hp===182&&b.hp===191,'individual evasion against shared aim');
   a.hp=185;
   rng=()=>.34; // succeeds at 35% and still rolls a 3
   units=[h,a];a.x=2.8;h.s.hit=40;h.cd=0;tick(.01);
   check(h.chargeTarget===a.id,'rush against a lone enemy');
   for(let i=0;i<20;i++)tick(.01);
   check(a.hp===135&&h.hp===198&&blue.points===points-10,'smash gets 5D6 + strength + drugs + concentrate + 2D6+10 and recoil');
   a.s.hit=a.s.ss=20;h.s.evade=h.s.ss=12;a.atk=a.power=[5,0];
   attack(a,h,false,'normal');attack(a,h,true,'mental');
   check(blue.points===points-20&&h.pp===pp&&h.hp===178,'DEF and RES concentrate each spend 5 morale and mitigate 5');
   blue.points=0;
   const realDie=die;
   try{die=()=>3;rng=()=>.1;attack(a,h,false,'normal')}finally{die=realDie;rng=()=>.49}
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
   for(const [type,stars] of [['officer',1],['ydf',2],['clap',2],['zeed',3],['hamcel',4],['ham',5],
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
   check(u.range===4&&attackRelics(u,'pistol')===1,'navigation does not change scope bonus');
   const navUnit=key=>battleUnit({...templates[byKey[key]],side:0},cfg);
   const ham=navUnit('ham'),knife=navUnit('soboro');
   const skillInfo=(unit,title)=>{
    const sheet=node('div');
    showUnitSheet(unit,sheet,unit.s,true);
    const item=[...sheet.querySelectorAll('.actionItem')].find(row=>row.querySelector('strong').textContent===title);
    return [...item.querySelectorAll('.skillMeta span')].map(tag=>tag.textContent);
   };
   check(skillInfo(ham,'粉砕の一撃').includes('射程 3')&&skillInfo({...ham,hammerBreakAt:-1},'粉砕の一撃').includes('射程 2'),'skill reach follows hammer and navigation');
   const rat=navUnit('electroRat');
   check(templates[byKey.electroRat].range===5&&rat.range===6&&skillInfo(rat,'でんきショック').includes('射程 6'),'thunder shock 5 plus navigation');
   check(navUnit('badassElectroRat').range===7&&rat.srange===4,'leader lightning and rush unchanged');
   const debrisInfo=skillInfo(ham,'殲滅の一撃');
   check(debrisInfo.includes('消費なし')&&debrisInfo.includes('射程 7')&&debrisInfo.includes('半径 3'),'navigation changes reach only');
   check(skillInfo(navUnit('hamcel'),upkeepSkills.hamcel.name).includes('3PP／1R'),'discounted upkeep cost');
   check(skillInfo(navUnit('mina'),'神経質（ナーバス）').includes('8PP'),'discounted action cost');
   check(weaponRange(ham)===3&&meleeReach(ham,3)&&ham.srange===7,'navigation stacks with hammer and extends debris');
   check(normalAttackRange(knife)===2&&knife.range===4&&knife.srange===7,'navigation on mixed weapons');
   check(battleUnit(red,cfg).range===6&&attackRange(ham,0)===0&&attackRange(ham,Infinity)===Infinity,'no change to opposing, self or global ranges');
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
   const taro=make('taroman',0),opponent=make('ydf',1);
   units=[taro,opponent];let calls=0;rng=()=>{calls++;return .49};
   const preview=startingMorale(0,units,true);
   check(preview.taroPending&&moraleBreakdown(preview).includes('10D6')&&!calls,'Taro preview never rolls');
   startMorale();
   const tm=battleMorale[0];
   check(calls===10&&tm.base===80&&tm.points===80&&battleMorale[1].base===50,'Taro adds 10D6 to own team');
   setOpeningSkillBonus(tm,5);
   check(calls===10&&tm.base===85,'copied skill keeps Taro roll');
   changeMorale(0,-10);time=1;updateMoraleTime();
   check(tm.points===76&&tm.base===85,'Taro changes baseline without locking morale');
   rng=()=>.99;units=[make('ydf',0),make('taroman',1)];startMorale();
   check(battleMorale[1].taroBonus===60&&battleMorale[1].base===100&&battleMorale[0].base===50,'red Taro and upper cap');
   rng=()=>.49;
   const cage=trio[1],gaston=trio[2],target=make('ydf',1);
   const margin=gap=>(d=0,c=0)=>gap+d*3.5+c;
   const both=['meta','viznar','salt','taroman','yagi','cherry','waku','saki','richter','seer','jiro','aaron'];
   for(const key of both){
    const u=make(key,0);
    units=[u,target];startMorale();
    const sheet=node('div');showUnitSheet(u,sheet,u.s,true,true);
    const names=[...sheet.querySelectorAll('strong')].map(el=>el.textContent);
    for(const stat of ['命中','回避']){
     for(const lv of [1,2])check(names.filter(n=>n===stat+'ブーストLv'+lv).length===1,key+' '+stat+' Lv'+lv+' listed once');
     for(const [gap,want] of [[-2,1],[-5,2],[-9,3],[-16,0]]){
      battleMorale[0].points=50;rng=()=>.3;
      check(boost(u,stat,margin(gap))===want&&battleMorale[0].points===50-3*want,key+' '+stat+' preferred level '+want);
     }
    }
   }
   check(!boostLevels(make('mom',0),'命中').length&&!boostLevels(make('tomi',0),'回避').length,'no spillover to MoM or Tomi');
   const hamcel=make('hamcel',0),sheetHamcel=node('div');
   showUnitSheet(hamcel,sheetHamcel,hamcel.s,true,true);
   check(['命中ブーストLv1','命中ブーストLv2','カバーリング'].every(key=>sheetHamcel.textContent.includes(key)),'Hamcel aim and cover');
   for(const u of [cage,gaston,hamcel]){
    units=[u,target];startMorale();
    for(const [roll,level] of [[.1,1],[.4,2],[.49,3],[.5,0]]){
     rng=()=>roll;
     battleMorale[0].points=50;
     const pp=u.pp;
     check(!boost(u,'回避',margin(0))&&boost(u,'命中',margin(0))===level,'shared aim-only odds '+level);
     check(u.pp===pp&&battleMorale[0].points===50-ppCost(u,3*level),'pay once for level '+level);
    }
   }
   const levels=[1,2,3];
   rng=()=>.3;
   check(rollBoostLevel(cage,levels,margin(-3.5))===2&&rollBoostLevel(gaston,levels,margin(-3.5))===1,'prefer a win, tie suffices for Emperor');
   for(const [gap,best,count] of [[-2,1,560],[-5,2,509],[-9,3,622]]){
    const counts=[0,0,0,0];
    for(let i=0;i<1000;i++){
     rng=()=>(i+.5)/1000;
     counts[rollBoostLevel(gaston,levels,margin(gap))]++;
    }
    check(counts[0]===200&&Math.abs(counts[best]-count)<=1,'preferred level distribution '+counts);
   }
   rng=()=>.2;
   battleMorale[0].points=6;gaston.pp=0;gaston.creationUsed=true;
   check(rollBoostLevel(gaston,levels,margin(-10))===0,'low morale reduces rescue odds');
   rng=()=>.1;
   check(rollBoostLevel(gaston,levels,margin(-10))===2&&rollBoostLevel(gaston,levels,margin(-13))===0,'affordable level and cutoff');
   check(!rollBoostLevel(gaston,levels,()=>0),'ineffective dice ignored');
   check(contestRate(-2,1)===.8&&contestRate(-8,-5)===.35&&!contestRate(-9,-6)&&contestRate(6,9)<contestRate(0,3),'concentration rate');
   check(damageConRate(15,12,17,false)===.9&&damageConRate(15,17,12,true)===.9&&
    damageConRate(12,12,17,false)===.08&&damageConRate(30,17,12,true)===.35&&!damageConRate(10,1,1,true),'lethal and survival thresholds');
   rng=()=>.49;
   // Equal dice on both sides. An extra D6 rolls a 3 against a fixed deficit of 6.
   const punch=(roll,gap=6)=>{
    rng=()=>.49;
    const u=make('gaston',0),t=make('ydf',1);
    units=[u,t];startMorale();battleMorale[0].points=50;
    t.s.evade=u.s.hit+gap;t.s.dice=1;
    const rolls=[roll];rng=()=>rolls.shift()??.49;
    attack(u,t,false,'normal');
    return [50-battleMorale[0].points,u.s.hp-u.hp,!!u.emperorUsed,t.hp<t.s.hp].join();
   };
   check(punch(.1)==='3,3,true,true','Emperor pays only the final deficit');
   check(punch(.49)==='6,0,false,true','tie after AE saves Emperor');
   check(punch(.9)==='0,6,true,true','Emperor after no AE');
   check(punch(.1,22)==='0,0,false,false','neither AE nor Emperor when out of reach');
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
  console.log('Shared boost levels, Emperor limits and priority, morale stacking and Aiou criminal bonuses OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];trainingBattleRelics=[];time=1;
   const make=(key,id)=>battleUnit({...templates[byKey[key]],side:Number(!!id),id,x:id?5:4,y:3},settings());
   for(const key of ['viznar','richter','cherry','saki','seer','yagi','salt']){
    rng=()=>.3;
    const u=make(key,0),a=make('ydf',1),b=make('ydf',2);
    units=[u,a,b];grenades=[];drums=[];iceWalls=[];trains=[];startMorale();
    for(const v of units){v.hp=v.s.hp=300;v.pp=v.s.pp=50;v.rageNow=0;v.s.hit=v.s.ss=15;v.s.evade=16;v.s.dice=1}
    b.x=5.3;
    const original=boost,levels=[];
    try{
     boost=(actor,stat,estimate)=>{
      const lv=original(actor,stat,estimate);
      if(actor===u&&stat==='命中')levels.push(lv);
      return lv;
     };
     if(key==='viznar')launchMissile(u,a);
     if(key==='richter')throwRichterBomb(u,a);
     if(key==='cherry')castCherry(u,a,[a,b]);
     if(key==='saki')castIce(u,a,[a,b]);
     if(key==='seer')seerAttack(u,a,[a,b]);
     if(key==='yagi')throwGrenade(u,a,castBoostMods(u,a,'grenade'));
     if(key==='salt')summonTrain(u,a);
     if(grenades.length){time+=grenadeFlight+.1;landGrenades()}
     if(trains.length)for(let j=0;j<40;j++){time+=.05;advanceTrains()}
    }finally{boost=original}
    check(levels.length===1&&battleMorale[0].points===50-3*levels[0],key+' one boost cost for area '+levels);
   }
   const h=make('ham',0),t=make('ydf',1);
   units=[h,t];startMorale();h.rageNow=0;t.rageNow=0;t.s.def=0;
   rng=()=>{throw Error('preview must not roll dice')};
   const avg=attackPower(h,t,false,'normal',0,[],true);
   rng=()=>.6;
   t.hp=Math.ceil(avg+5);
   check(attackCon(h,t,'normal',false,0,[],10,10),'use attack concentrate to finish');
   t.hp=1;
   check(!attackCon(h,t,'normal',false,0,[],10,10),'skip overkill at same roll');
   rng=()=>.49;
  });
  console.log('Area boost is paid once and damage previews do not roll dice OK');
  await p.evaluate(()=>{
   trainingMode();
   let seed=472;
   rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
   for(const key of ['L','R']){
    check([...$('size'+key).options].filter(o=>!o.disabled).at(-1).value==='10','training size options');
    for(const kind of ['star0','star1','star2','star3','star4','star5','boss',...(key==='R'?['summon']:[])]){
     document.querySelector('input[name="category'+key+'"][value="'+kind+'"]').click();
     const options=[...$('preset'+key).options];
     const star=kind.startsWith('star');
     check(options.length>0&&options.every(o=>unitGroup(templates[+o.value])===kind||star&&+o.value===byKey.taroman),'picker '+key+kind);
     check(options.filter(o=>+o.value===byKey.taroman).length===Number(star),'manual Taroman '+kind);
     if(star){
      $('preset'+key).value=String(byKey.taroman);
      $('add'+key).click();
      const u=roster.find(v=>v.id===selected);
      check(u.type==='taroman'&&deploymentCost(u)===+kind.slice(4)&&battleStars(u)===5,'manual cost '+kind);
      $('remove'+key).click();
     }
    }
   }
   const set=(id,n)=>{$(id).value=String(n);$(id).dispatchEvent(new Event('change'))};
   set('autoStar2',10);$('autoAlly').click();
   check(roster.filter(u=>u.side===0&&unitStars(u)===2).length===10,'repeatable training two-star units');
   set('autoGeneric',10);set('autoStar2',2);set('autoStar3',3);set('autoStar4',3);set('autoStar5',1);
   check(trainingTotal()===10&&Number($('autoGeneric').value)===1,'limit auto selection');
   for(const terrain of ['city','plant']){
    $('terrain').value=terrain;
    $('autoAlly').click();set('autoSize',10);$('autoEnemy').click();
    const blue=roster.filter(u=>u.side===0);
    check([1,2,3,4,5].map(n=>blue.filter(u=>unitStars(u)===n).length).join()==='1,2,3,3,1','auto star split');
    check(roster.length===20&&validTrainingRoster(roster)&&roster.every((u,i)=>roster.slice(0,i).every(v=>distance(v,u)>.6)),'10 vs 10 '+terrain);
    check($('addL').disabled&&$('addR').disabled,'manual add disabled');
    check(!validTrainingRoster([...blue,blue[0]]),'per-team validation');
   }
   $('save').click();set('sizeL',1);set('sizeR',1);
   check(roster.length===2,'reduce teams');
   $('load').click();
   check(roster.length===20&&validTrainingRoster(roster),'save and load 10 per side');
   const old=JSON.parse(localStorage.getItem('yggBattleV1'));
   const ids=roster.map(u=>u.id).join();
   for(const side of [0,1])for(let i=0;i<5;i++)old.roster.push({...roster.find(u=>u.side===side),id:nextId++});
   localStorage.setItem('yggBattleV1',JSON.stringify(old));
   set('sizeL',1);set('sizeR',1);$('load').click();
   check(roster.map(u=>u.id).join()===ids&&$('result').textContent.includes('10体'),'trim both sides of legacy training saves');
   check(JSON.parse(localStorage.getItem('yggBattleV1')).roster.length===30,'reading old save does not overwrite it');
   start();
   check(state==='running'&&battleMorale.every(m=>m.size===10),'full training teams start');
  });
  console.log('Training star filters, auto formation, 10 per side and save / load OK');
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
   add(1,byKey.ydf);start(); // isolate upkeep from enemy aim boosts
   for(const u of units){u.cd=999;u.favorUsed=true;u.hp=u.s.hp=999;battleFunds[u.side]=-5;u.haloFunds=0}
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
   party[1].pp=0;battleFunds[0]=0;
   stepTo(30);
   check(party[1].upkeepFailed&&battleFunds[0]<0&&party[1].pp>0,'normal PP burst on failure');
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
   mode='rogue';
   const prev=rng;
   const routes=[{},{},{}];
   rng=()=>.99;assignRouteShops(routes,1);
   check(routes.every(isNiji),'duplicate shops can occur');
   rng=()=>.4;
   setupParty('officer','ham','zeed','mohawk');run.party=[0,1,2]; // Keep a reserve after both dispatched slots.
   run.stage.shopKind='regular';run.phase='shop';run.clearPay={level:2,base:5};run.sharedFactor=12;
   showRun();
   const tab=key=>document.querySelector('.shopTabs [data-page='+key+']');
   check(tab('requests')&&!tab('goods')&&run.shop.requests.length===3,'request shop');
   check(run.shop.requests.every(j=>j.duration===1),'standard requests');
   check(requestBoard[0].length===7&&requestBoard[0].every(j=>j[2]===10)&&
    requestBoard[0].some(([name,skill,need])=>name==='…あいつどこ行った？'&&skill==='幸運'&&need===10)&&
    requestBoard[1].every(([,skill,base])=>base===(skill==='耐久'?13:16))&&
    requestBoard[2].every(([,skill,base])=>base===(skill==='耐久'?32:40)),'updated request board');
   run.shop.stock.push('speed');
   check(!buyRelic('speed'),'broker no sales');
   run.shop.stock=[];
   const job=run.shop.requests[2];
   Object.assign(job,{skill:'力技',need:22,duration:2,reward:13});
   check(!dispatchRequest(job,[1])&&!dispatchRequest(job,[1,1])&&!dispatchRequest(job,[0,1,2,3]),'team request restrictions');
   const balance=run.sharedFactor;
   document.querySelectorAll('.requestRow button')[2].click();
   const pick=i=>document.querySelector('.requestMembers [data-slot="'+i+'"]').click();
   pick(1);check(document.querySelector('.requestHead .shopPrice').disabled,'requires two');
   pick(2);document.querySelector('.requestHead .shopPrice').click();
   check(run.sharedFactor===balance&&run.party.every(i=>![1,2].includes(i))&&run.party.length,'no advance payment and benched');
   check(!dispatchRequest(job,[0,3])&&readRun().sharedFactor===balance,'no repeat and immediate save');
   run=readRun();showRun();
   check(dispatchOf(2).until===4&&document.querySelectorAll('.requestRow button')[2].disabled,'resume board');
   Object.assign(unitCondition(1),{hpMissing:12,ppMissing:5,bonus:20});
   check(!dismissUnit(1)&&!treatAtShop(1)&&!recoverBeforeStage(1,'hpMissing'),'away members protected');
   tab('care').click();check(document.querySelectorAll('.shopMember').length===2,'care candidates');
   tab('party').click();check(document.querySelector('.lineupCard[data-slot="1"] .unitSelect').disabled,'cannot add away');
   const iconSlots=()=>[...document.querySelectorAll('#runIcons .unitIcon')].map(b=>b.dataset.slot).join();
   check(iconSlots()==='0,3,1,2'&&document.querySelectorAll('#runIcons .onRequest').length===2,'deployed, reserves, then away icons');
   const away=document.querySelector('.shopList .dispatched');
   check(away.children.length===2&&away.textContent.includes('ステージ4クリアで帰還')&&away.textContent.includes(job.name),'dispatches have a separate group and due date');
   check(away.previousElementSibling.textContent.includes('出撃不可')&&away.previousElementSibling.previousElementSibling.children.length===1,'reserve count excludes dispatches');
   check(dismissUnit(0)&&dispatchOf(0).until===4&&dispatchOf(1).until===4&&run.party.join()==='2','dismissal preserves jobs');
   check(!dismissUnit(2),'keep last available member');
   const list=node('select');addSkillOptions(list,run.owned,'力技',false);
   check(list.options.length===1&&list.value==='2'&&!rollEventSkill(0,'力技',null,10),'only present actors');
   delete run.shop;run.phase='prep';run.level=3;run.party=[0,1,2];showRun();
   check(run.party.join()==='2'&&iconSlots()==='2,0,1','deployment filter and order');
   check(document.querySelectorAll('.dispatched .unitSelect:disabled').length===2&&!document.querySelector('.dispatched .factorRecovery'),'no controls for away members');
   openDeployment();start();
   check(!units.some(u=>u.side===0&&[0,1].includes(u.slot)),'absent from battle');
   afterBattle(1);
   check(dispatchOf(0).until===4&&unitCondition(0).hpMissing===12,'retry does not advance job');
   run.phase='prep';openDeployment();start();afterBattle(0);
   const unrested=()=>{const c=unitCondition(0);return c.hpMissing===12&&c.ppMissing===5&&c.bonus===20};
   check(dispatchOf(0)&&unrested()&&!run.restReport.includes('控えの睡眠回復'),'no sleep or sleep report during dispatch');
   const reserve=gainUnit(byKey.officer);
   Object.assign(unitCondition(reserve),{hpMissing:12,ppMissing:5,bonus:20});
   run.party=[2];run.phase='prep';run.level=4;openDeployment();start();
   const beforeReturn=run.sharedFactor;
   afterBattle(0);
   check(run.requestResults.length===1&&run.requestResults[0].paid===13&&run.sharedFactor===beforeReturn+run.clearPay.base+13,'single payment on return');
   check(unrested(),'no sleep on return battle');
   check(!document.querySelector('.returning'),'request result waits for shop');
   const rested=unitCondition(reserve);
   check(rested.hpMissing<12&&rested.ppMissing<5&&rested.bonus<20&&run.restReport.includes('控えの睡眠回復'),'other reserves still sleep');
   check(!dispatchOf(0)&&!dispatchOf(1)&&availableSlots().length===4&&run.returnReport.includes('達成値')&&run.restReport.some(t=>t.includes('依頼「')&&t.includes(ownedUnit(0).name)),'return after second win');
   const settled=run.sharedFactor;
   run=readRun();enterRewards();
   check(document.querySelector('#journey .returning .reportGauge')&&document.querySelector('#journey .returning .reportStamp').textContent.includes('13Rd'),'actual reward in shop return animation');
   run=readRun();showRun();
   check(!document.querySelector('#journey .returning')&&document.querySelector('#journey .rescueSummary').textContent.includes('13Rd'),'return animation once, summary persists');
   check(run.sharedFactor===settled&&!dispatchOf(0)&&run.requestResults.length===1,'return saved once before entering shop');
   check(!document.querySelector('#runIcons .onRequest'),'remove away indicators on return');
   setupParty('kagami','officer','officer','mohawk');
   run.phase='shop';run.clearPay={level:2,base:10};run.sharedFactor=10;run.relics=['socrates'];
   showRun();
   const [solo,,team]=run.shop.requests;
   Object.assign(solo,{skill:'力技',need:99,duration:1});
   Object.assign(team,{skill:'知識',need:4,reward:9,duration:1});
   const pp=nextDeployment(0).pp;
   check(dispatchRequest(solo,[0])&&dispatchRequest(team,[1,2])&&nextDeployment(0).pp===pp,'no PP at dispatch');
   const details=[];run.level=3;
   let nRolls=0;rng=()=>{nRolls++;return .4};
   returnDispatches(details);
   check(nRolls===7&&nextDeployment(0).pp===pp-5,'normal relic dice, PP at return');
   check(run.sharedFactor===20&&availableSlots().length===4&&run.returnReport.includes('失敗')&&run.returnReport.includes('倍差成功'),'failure returns, shared double bonus once');
   returnDispatches([]);
   check(run.sharedFactor===20&&nRolls===7,'no second reward or roll');
   check(requestTarget(8,0,0)===8,'minimum request target');
   for(const stamina of [false,true]){
    const spread=[new Set(),new Set(),new Set()];
    for(let i=0;i<315;i++){
     const rolls=requestBoard.flatMap(pool=>{
      const pick=stamina?pool.findIndex(([,skill])=>skill==='耐久'):0;
      return [(i+.5)/315,(Math.max(0,pick)+.5)/pool.length,.5,.5];
     });
     rng=()=>rolls.shift();
     newRequests().forEach((job,tier)=>{
      check((job.skill==='耐久')===(stamina&&tier>0)&&job.reward===[3,6,9][tier],'stamina job selection and pay');
      spread[tier].add(job.need);
     });
    }
    const bounds=spread.map(values=>[Math.min(...values),Math.max(...values),values.size].join()).join('/');
    check(bounds===(stamina?'8,12,5/9,17,9/22,42,21':'8,12,5/12,20,9/30,50,21'),'all request target values '+bounds);
   }
   rng=()=>.01;
   for(const [level,max,prices] of [[6,3,'6,10,14'],[7,2,'4,7,10'],[8,1,'2,4,6']]){
    run.level=level;
    const board=newRequests();
    check(board.length===3&&board.every(j=>j.duration===max)&&board.map(j=>j.reward).join()===prices,'last return and reward '+level);
   }
   for(const [roll,prices] of [[.5,'3,6,9'],[.999,'4,8,12']]){
    rng=()=>roll;
    check(newRequests().map(j=>j.reward).join()===prices,'request reward spread '+roll);
   }
   rng=()=>.01;
   run.level=9;check(!newRequests().length,'no jobs after stage nine');
   assignRouteShops(routes,9);
   check(routes.every(isClinic),'stage nine lower draw');
   rng=()=>.99;assignRouteShops(routes,9);
   check(routes.every(isNiji),'stage nine upper draw');
   setupParty('officer','ham');
   run.level=8;run.phase='shop';run.clearPay={level:8,base:10};run.stage.shopKind='regular';
   showRun();
   const targets=run.shop.requests.map(j=>j.need);
   check(targets.join()==='12,20,42','randomized targets on board');
   rng=()=>.01;
   run=readRun();showRun();
   check(run.shop.requests.map(j=>j.need).join()===targets.join(),'posted targets survive resume');
   check(run.shop.requests.map(j=>j.reward).join()==='4,8,12','posted amounts survive resume');
   const last=run.shop.requests[0];
   Object.assign(last,{skill:'力技',need:1,duration:2,reward:5});
   check(!dispatchRequest(last,[0]),'reject stale two-battle job at stage eight');
   storeRun();run=readRun();showRun();
   const shortened=run.shop.requests[0];
   check(shortened.duration===1&&shortened.reward===3&&dispatchRequest(shortened,[0]),'saved board shortened before dispatch');
   check(dispatchOf(0).until===9&&dispatchOf(0).need===shortened.need,'last job keeps its target until return');
   run.party=[1];delete run.shop;run.level=9;nextLevel();
   run.routes[0].shopKind='regular';run.routes[1].shopKind='clinic';run.routes[2].shopKind='niji';
   storeRun();run=readRun();showRun();
   check(run.routes.every(s=>!offersRequests(s))&&isClinic(run.routes[1])&&isNiji(run.routes[2]),'old routes keep both valid shops');
   chooseRoute(1);openDeployment();start();rng=()=>.4;afterBattle(0);enterRewards();
   check(run.phase==='shop'&&!tab('requests')&&!dispatchOf(0)&&run.requestResults[0].paid>=3&&document.querySelector('.returnReports .reportStamp'),'usable stage eight reward before stage ten');
   run.stage.shopKind='regular';run.shop={stock:[],requests:[],page:'requests'};
   unitCondition(0).dispatch={name:'旧依頼',start:8,until:10,skill:'力技',need:1,reward:9};
   const prior=run.sharedFactor;
   storeRun();run=readRun();showRun();
   const received=run.sharedFactor;
   check(isClinic()&&!dispatchOf(0)&&!tab('requests')&&received>=prior+9&&run.requestResults.length===2,'old stage nine shop pays overdue job without losing previous result');
   run=readRun();showRun();check(run.sharedFactor===received,'old dispatch paid once');
   setupParty('officer','ham');run.phase='shop';run.clearPay={level:2,base:0};run.stage.shopKind='regular';
   run.shop={stock:['speed'],page:'goods'};showRun();
   check(isNiji()&&run.shop.stock.join()==='speed'&&tab('goods'),'old stock migrated intact');
   rng=prev;
  });
  console.log('Independent shops, team requests, locked slots, save, retry, recovery and return OK');
  await p.evaluate(()=>{
   mode='rogue';setupParty('officer');run.party=[0];
   for(let level=1;level<=10;level++){
    run.level=level;nextLevel();
    const clinics=run.routes.filter(isClinic).length;
    check(run.routes.every(s=>level===10?!s.shopKind:level===9?isNiji(s)||isClinic(s):['regular','niji','clinic'].includes(s.shopKind)),'valid route shops');
    check(run.routes.filter(isClinic).length===clinics&&document.querySelectorAll('.routeCard .routeShop.clinic').length===clinics,'clinic placement '+level);
    check(document.querySelectorAll('.routeCard .routeShop .shopIcon').length===(level===10?0:3),'shop labels '+level);
   }
   run.level=6;nextLevel('wall');
   check(run.routes.every(s=>s.shopKind),'shops survive event replacement');
   run.routes.forEach((s,i)=>s.shopKind=['regular','clinic','niji'][i]);
   showRun();
   const clinicIndex=run.routes.findIndex(isClinic);
   check(clinicIndex===1&&document.querySelectorAll('.routeShop.niji').length===1,'event shops');
   chooseRoute(clinicIndex);run=readRun();showRun();
   document.querySelector('.enemySummary .routeBack').click();
   check(run.routes.findIndex(isClinic)===clinicIndex,'fixed clinic after resume and reselection');
   chooseRoute(clinicIndex);
   run.won=true;run.clearPay={level:6,base:0};run.sharedFactor=2;
   Object.assign(unitCondition(0),{hpMissing:9,ppMissing:7,depth:2});
   enterRewards();
   check(document.querySelector('.shopTitle .shopIcon.clinic')&&document.querySelector('.clinicShop .shopDialog b').textContent==='トキ'&&document.querySelector('.shopTitle h1').textContent==='死神の宿','clinic merchant');
   check(!run.shop.stock.length&&run.shop.page==='care'&&[...document.querySelectorAll('.shopTabs button')].map(b=>b.dataset.page).join()==='hire,care,give,party','clinic tabs');
   run.shop.stock.push('speed');run.sharedFactor=12;
   check(!buyRelic('speed')&&run.sharedFactor===12,'clinic cannot sell even with stale stock');
   const clinicSays=key=>clinicLines[key].includes(document.querySelector('.clinicShop .shopDialog p').textContent);
   check(clinicSays('welcome'),'clinic greeting');
   for(const [stat,key] of [['hp','HPB'],['pp','PPB']]){
    document.querySelector('[data-shop-key="'+stat+'Missing0"]').click();
    check(clinicSays(key),'clinic dialogue for '+key);
   }
   run.shop.stock=[];run.sharedFactor=2;storeRun();run=readRun();showRun();
   const treatButton=()=>document.querySelector('[data-shop-key="treat0"]');
   check(treatButton().textContent.includes('2Rd')&&!treatButton().disabled,'clinic price');
   treatButton().click();
   check(clinicSays('treat'),'clinic treatment dialogue');
   const healed=unitCondition(0);
   check(run.sharedFactor===0&&readRun().sharedFactor===0&&!healed.hpMissing&&!healed.ppMissing&&healed.depth===1&&treatButton().disabled&&!treatAtShop(0),'clinic service and insufficient funds');
   setupParty('officer');run.party=[0];run.phase='shop';run.clearPay={level:2,base:0};run.sharedFactor=10;
   run.stage.shopKind='niji';unitCondition(0).hpMissing=1;showRun();
   check(document.querySelector('.nijiShop .shopDialog b').textContent==='左沢 虹'&&!document.querySelector('[data-page=requests]'),'relic dealer');
   check(run.shop.stock.length===3&&document.querySelector('.shopTabs [data-page=goods]'),'normal shop stock');
   document.querySelector('.shopTabs [data-page=care]').click();
   check(treatButton().textContent.includes('10Rd')&&treatAtShop(0)&&run.sharedFactor===0,'niji treatment unchanged');
   setupParty('officer');run.party=[0];run.phase='shop';run.clearPay={level:2,base:0};run.sharedFactor=6;
   run.stage.shopKind='regular';unitCondition(0).hpMissing=1;showRun();
   document.querySelector('.shopTabs [data-page=care]').click();
   check(routeShopLabel(run.stage).textContent.includes('治療7Rd')&&treatButton().textContent.includes('7Rd'),'request shop price');
   check(treatButton().disabled&&!treatAtShop(0)&&run.sharedFactor===6,'request shop requires 7Rd');
   run.sharedFactor=7;
   check(treatAtShop(0)&&run.sharedFactor===0&&!unitCondition(0).hpMissing,'request shop treatment costs 7Rd');
   setupParty('officer');run.party=[0];
   check(shopRelics.includes('omikuji')&&enemyRelicPool.length===22&&!enemyRelicPool.includes('omikuji'),'shop and enemy relic pools');
   for(const level of [1,2,3,4,5,6,7,8,10,9]){
    run.level=level;nextLevel();
    const n=level===8?3:level===9?5:level===10?0:null;
    for(const route of run.routes){
     const keys=route.enemyRelics;
     check((n==null?keys.length<=1:keys.length===n)&&new Set(keys).size===keys.length&&keys.every(k=>enemyRelicPool.includes(k)),'enemy relics at stage '+level);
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
   check(b.s.hit===base.hit+1&&a.s.hit===base.hit-3&&b.s.agi===base.agi+1&&b.range===4&&b.s.hp===base.hp+10,'red bonuses and reversed scouting');
   run.relics=['hp'];
   fight(['hp','ydf','catFood','free','raider']);
   check(units.filter(v=>v.side===1).length===5&&units.length===6,'red opening summons');
   check(triggerRelic(units[1],'hp')&&!spentRelics.size&&triggerRelic(units[0],'hp')&&!triggerRelic(units[1],'hp'),'one use per team');
   rng=()=>.49;
   fight(['hp','box','pp','rage','revive']);
   check(units[1].hp===units[0].hp+20&&triggerRelic(units[1],'hp'),'red Pandora and per-battle reset');
   const target=units[1],funds=battleFunds[1];
   target.s.hp=31;target.hp=5;
   hurt(target,9);
   check(target.hp===16&&battleFunds[1]===funds&&!triggerRelic(target,'revive'),'Magtough Black halves max HP, rounds up and triggers once for free');
   setupParty('officer','soboro');run.party=[0,1];run.relics=['revive'];
   fight([]);
   const fallen=units.find(v=>v.type==='soboro');
   fallen.hp=0;fallen.s.hp=29;
   hurt(units[0],units[0].hp);
   check(fallen.hp===15&&units[0].hp===Math.ceil(units[0].s.hp/2),'Soboro shares half-HP revival');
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
   const family=units.find(v=>v.summonerId===starter.id);
   check(family?.type==='family','starter has own summon');
   const count=units.length-1;
   for(const v of [starter,cage,cage]){
    const {id,x,y,summoned}=v;
    Object.assign(v,{pp:7,rageNow:51,reviveUsed:true,burstDebt:0,dealt:13});
    hurt(v,500);
    check(v.hp===0&&mohawkPose(v)==='down','fallen before draw');
    check(!units.includes(family)&&family.leftBattle&&units.includes(guard),'only the dead owner loses their summon');
    const next=nextId;
    summon();
    check(units.length===count&&nextId===next&&units.find(w=>w.id===id)===v&&v.summoned===summoned,'revive original instance');
    check(v.hp===Math.floor(v.s.hp/2)&&v.x===x&&v.y===y&&!v.faint&&v.cd>0&&mohawkPose(v)!=='down','stand up in place at half HP');
    check(v.pp===7&&v.rageNow===51&&v.reviveUsed&&v.burstDebt===0&&v.dealt===13,'retained resources, uses and damage');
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
   for(const k of ['totori','richter','kyle','shunya'])add(0,byKey[k]);
   add(1,byKey.nikolaus);start();
   const cfg=settings(),find=key=>units.find(v=>v.type===key);
   const owner=find('totori'),guard=find('family'),boss=find('nikolaus');
   const relic=summonedUnit({...templates[byKey.officer],id:nextId++,side:0,x:1,y:2},cfg);
   units.push(relic);
   battleFunds[0]=20;hurt(owner,owner.hp);
   check(owner.hp>0&&owner.reviveUsed&&units.includes(guard),'instant burst retains summons');
   hurt(owner,owner.hp-3);
   check(owner.faint&&units.includes(guard),'faint retains summons');
   recoverFallen(owner,owner.s.hp);hurt(owner,500);
   check(!units.includes(guard)&&guard.leftBattle&&units.includes(relic),'death removes own summon only');
   recoverFallen(owner,10);check(!units.includes(guard),'no return after later revival');
   const painter=find('shunya'),spirit=find('hyaku');
   painter.reviveUsed=true;hurt(painter,500);
   check(spirit&&!units.includes(spirit),'painted summon removed');
   const richter=find('richter'),pom=find('pom');
   richter.luckUsed=richter.reviveUsed=true;hurt(richter,500);
   check(pom&&!pom.exploded&&!units.includes(pom),'vanishing bomb does not explode');
   time=15;tickChristmasLight();
   const trio=units.filter(isTrio),light=units.find(v=>v.lightOwner!=null);
   check(trio.length===3&&light,'trio summon');
   trio[0].reviveUsed=true;
   hurt(trio[0],500);hurt(trio[1],500);
   check(units.includes(light)&&trio[2].hp>0,'shared light persists through two deaths');
   hurt(trio[2],500);check(!units.includes(light)&&trio.every(v=>units.includes(v)),'last member releases summon, not companions');
   summonWinter(boss,false);const snow=find('snowGolem');
   hurt(boss,5000);check(snow&&!units.includes(snow),'enemy winter summons disappear');
  });
  console.log('Summon ownership, death, fainting, immediate revival and shared trio OK');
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
   const original=statusContest,checks=[];
   try{
    statusContest=(...args)=>{checks.push(args.slice(1,4));return original(...args)};
    for(let i=0;i<59;i++)tickStun(target,1/60);
    check(!checks.length,'no early contest');
    tickStun(target,1/60);
    check(checks.length===1&&sleepingFromGas(target),'one-second failed contest');
    for(let i=0;i<360;i++)tickStun(target,1/60);
    check(sleepingFromGas(target)&&checks.length===7&&checks.every(([id,acc,stat])=>id===boss.id&&acc===90&&stat==='end'),'sleep keeps rolling after five seconds');
    target.p[1]=100;tickStun(target,1);
    check(!target.stun&&!target.stunEffect&&checks.length===8,'later successful contest');
    target.p[1]=1;target.p[3]=100;
    for(const kind of ['lightning','discharge','thunderShock','baton','tripWire','mirror','inkOctopus','blizzard','stun']){
     applyStun(target,boss,kind);
     const n=checks.length;
     tickStun(target,3.25);
     check(checks.length===n+3&&target.stun>0&&checks.at(-1)[2]==='end',kind+' repeats physical release');
     releaseStunOnHit(target);
     check(!target.stun&&!target.stunEffect,'hit clears '+kind);
    }
    applyStun(target,boss,'mental');
    tickStun(target,1);
    check(!target.stun&&checks.at(-1)[2]==='mind','mental stun uses mind');
   }finally{statusContest=original}
   ally.x=7;const hp=target.hp,friendHP=ally.hp;
   tickPainVeils(2.49);
   check(target.hp===hp&&ally.hp===friendHP,'no early veil damage');
   tickPainVeils(.01);
   check(target.hp===hp-5&&ally.hp===friendHP-2&&boss.hp===35,'veil per side');
   tickPainVeils(2);target.x=1;tickPainVeils(.25);target.x=5;tickPainVeils(.25);
   check(target.hp===hp-5&&ally.hp===friendHP-4,'leaving veil resets only that target');
  });
  console.log('Doe interruption, normal execution, recurring stun checks and veil exposure OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];$('terrain').value='city';rng=()=>.49;
   add(0,byKey.officer);add(1,byKey.officer);add(0,byKey.officer);
   const original=statusContest,hit=attack,checks=[],shots=[];
   try{
    statusContest=(...args)=>{checks.push(args.slice(1,4));return original(...args)};
    attack=(a,t)=>{shots.push(t)};
    for(const kind of ['controlled','confused','quakeConfusion']){
     start();
     const [a,b,c]=units;
     for(const v of units){v.y=2;v.cd=999}
     a.x=4;b.x=5;c.x=3;a.cd=.25;
     a.p[3]=b.accuracy;
     if(kind==='quakeConfusion'){
      refreshRoundBuff(a,'quakeConfusion');refreshRoundBuff(a,'quake');a.quakeConfusionSource=statusSource(b);
     }else a[kind]=statusSource(b);
     checks.length=shots.length=0;
     tick(.01);
     check(!shots.length&&!checks.length,'wait until ready '+kind);
     a.cd=0;tick(.01);
     check(checks.length===1&&checks[0][0]===b.id&&checks[0][1]===b.accuracy&&checks[0][2]==='mind','source precision vs mind '+kind);
     check(a.actions===1&&shots.length===1&&shots[0]===b&&!a.confused&&!a.controlled&&!hasRoundBuff(a,'quakeConfusion'),'tie releases and attacks enemy that turn '+kind);
     if(kind==='quakeConfusion')check(hasRoundBuff(a,'quake'),'quake penalty remains');
    }
    start();
    const [a,b,c]=units;
    for(const v of units){v.y=2;v.cd=999}
    a.x=1;b.x=2;c.x=10;a.cd=0;
    a.controlled=statusSource(b,90);checks.length=shots.length=0;
    for(let i=0;i<8;i++)tick(.01);
    check(a.controlled&&checks.length===1&&!shots.length,'no repeated control roll while closing in');
    c.x=a.x+.8;tick(.01);
    check(!a.controlled&&shots[0]===c&&a.actions===1&&checks.length===1,'one forced action');
    a.confused=statusSource(b,90);a.cd=0;tick(.01);
    check(!a.confused&&shots[1]===c&&checks.length===2&&a.actions===2,'failed confusion acts once');
   }finally{statusContest=original;attack=hit}
  });
  console.log('Control and confusion release, normal action and single forced action OK');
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
   check(effects.filter(e=>e.myth&&e.radius===3).length===3,'three opening dragon areas');
   for(const target of [a,b,d])delete target.dragonGambleRound; // isolate missile damage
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
   const rolls=[],orig=rollCheck,realDie=die;
   try{
    rng=()=>.99;die=()=>3; // no optional evade boosts for the damage fixture
    rollCheck=(u,...args)=>{rolls.push(u.type);return orig(u,...args)};
    time=shot.start+grenadeFlight+.01;landGrenades();
   }finally{rollCheck=orig;die=realDie;rng=()=>.49}
   check(rolls.filter(t=>t===r.type).length===1&&rolls.filter(t=>t===a.type).length===2,'one hit, two dodges '+rolls);
   // 全出目3。右藤はボスなので筋力加算なし。10D6＋3から防御2を引き、通常は15、倍差は31。
   check(a.hp===105&&b.hp===89&&d.hp===120&&l.hp===108,'normal / double hit / radius / allies '+[a.hp,b.hp,d.hp,l.hp]);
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
   for(const target of [a,b,d])delete target.dragonGambleRound; // isolate fixed dice for projectile tests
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
   check(a.hp===250&&b.hp===300&&d.hp===300,'piercing stake without boss strength or spell damage');
   check(rolls.filter(id=>id===m.id).length===1&&rolls.filter(id=>id===a.id||id===b.id||id===d.id).length===4,'one spell roll, individual dodges');
   check(applyEvadePenalty(a,15)===7&&hasRoundBuff(b,'delattante')&&!hasRoundBuff(d,'delattante'),'only hit enemies slowed');
   time+=roundSeconds;check(applyEvadePenalty(a,15)===15,'slow expires');
   Object.assign(a,{x:5,y:2.5});a.s.def=0;b.y=d.y=0;
   battleMorale[0].points=0; // keep evade odds below the fixed .75 roll for the train test
   for(const cars of [2,3,4]){
    const before=a.hp;
    r.cd=0;dragonTurn(r,a);
    const train=trains[0];train.y=a.y;
    check(train.cars===cars&&train.dir===-1,'longer train');
    for(let j=0;j<40;j++){time+=.05;advanceTrains()}
    check(!trains.length&&train.checked.size===1&&train.checked.has(a.id)&&a.ky&&l.hp===108,'one enemy contact and push');
    check(before-a.hp===25*(cars-1)+3,'train power without boss strength');
   }
   rng=()=>.49;a.s.hit=24;a.atk=[0,80];a.failSafeUses=1;
   attack(a,l,false,'normal',0,false,['fireRing','control']);
   attack(a,m,false,'dragonMissile');
   attack(a,r,false,'selection');
   check(l.hp===87&&m.hp===93&&!l.burnTurns&&!l.controlled&&!r.bleedTurns&&a.failSafeUses===1,'giant graze: single hit halved before defense, area quartered after defense, no riders '+[l.hp,m.hp]);
   check(!hasRoundBuff(a,'doubleEvadePenalty'),'ordinary giant graze has no evasion penalty');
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
   for(const target of [a,b,d])delete target.dragonGambleRound; // isolate rain and SS rolls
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
   check(a.hp===280&&b.hp===300&&d.hp===300&&m.hp===75&&l.healed===30,'ten hits without boss strength after defense, heal per hit');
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
    const splitStats={
     aiou:['4D6+0','2D6+0'],omerta:['4D6+0','2D6+0'],kyle:['4D6+0','2D6+0'],tony:['4D6+0','2D6+0'],rain:['4D6+0','2D6+0'],
     waku:['4D6+0','2D6+0'],aaron:['4D6+0','2D6+0'],viznar:['3D6+0','2D6+0'],tomi:['3D6+0','2D6+0'],hakurato:['3D6+0','2D6+0'],zeed:['4D6+1','2D6+0'],
     kuon:['3D6+0','2D6+0'],soboro:['2D6+4','2D6+0'],workBot:['3D6+2','3D6+0'],mohawk:['2D6+1','2D6+0'],
     'mohawk.flamer':['3D6+0','2D6+0'],courier:['1D6+0','3D6+0'],beckoningCat:['1D6+0','0D6+0']
    }[attackUnitKey(u)];
    if(splitStats){
     const [normal,ability]=splitStats;
     const stat=key=>sheet.querySelector('[data-stat="'+key+'"]')?.lastChild.textContent;
     check(stat('通常攻撃力')===normal&&stat('能力攻撃力')===ability,u.name+' split attack stats');
     check(!stat('攻撃力')&&u.atk.join('D6+')===normal&&u.power.join('D6+')===ability,u.name+' attack power');
    }
    let skillSection='';
    for(const item of sheet.children){
     if(item.matches('h3,h4'))skillSection=item.textContent;
     if(!item.matches('.actionItem'))continue;
     const effect=item.querySelector('.skillEffect')?.textContent||'';
     check(!/^(?:PP\d+(?:消費)?[ ／]|消費なし|射程 *(?:全域|\d)|軍資\d+Rd)/.test(effect),u.name+' duplicated skill cost or range');
     if(skillSection==='アクション一覧'&&item.querySelector('.attackType')){
      const action=item.querySelector('strong').textContent;
      check(item.querySelector('.skillCost')&&item.querySelector('.skillRange'),u.name+' skill badges '+action);
     }
    }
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
   b.armor=4;b.mentalArmor=2;s.s.ss=0;s.s.hit=27; // hit clears an optional dodge boost
   attack(s,b,true,'sesame');
   check(a.confused&&!b.confused&&a.hp===150,'dance uses SS, deals no damage');
   check(b.hp<150&&b.armor===4&&b.mentalArmor===1,'key uses hit vs dodge and mental damage');
  });
  console.log('Attack attributes, dance and key OK');
  await p.evaluate(()=>{
   mode='rogue';
   const shoot=(...keys)=>{
    setupParty(...keys);run.party=[0];run.phase='event';
    run.event={id:'face',block:0,line:0};showRun();
    document.querySelector('#journey .skipEvent').click();
    return document.querySelector('#journey .alleyPanel button');
   };
   check(shoot('seer','mohawk').disabled,'long range without ranged tag');
   check(shoot('ydf','nightstick').disabled,'contact equipment');
   check(!shoot('mohawk','flamer').disabled,'reserve with ranged equipment');
   check(!shoot('blaster').disabled&&!shoot('ham').disabled,'blaster and secondary ranged move');
   setupParty('mohawk','grigori');run.party=[0];showRun();
  });
  const inspect=async(selector,title)=>{
   await p.locator(selector).first().click({button:'right',timeout:3500});
   assert.equal(await p.locator('#unitPanel').isVisible(),true);
   assert.equal(await p.locator('#unitTitle').textContent(),title);
   await p.locator('#closePanel').click();
   assert.equal(await p.evaluate(()=>run.party.join()),'0');
  };
  await inspect('.lineupCard[data-slot="0"] img','出撃 / モヒカン（通常）');
  await inspect('.lineupCard[data-slot="1"] strong','控え / グリゴリシリーズ（名無し）');
  await inspect('.enemySummary img',await p.evaluate(()=>'敵編成 / '+templates[byKey.zeed].name));
  await p.evaluate(()=>{
   run.phase='shop';run.clearPay={level:run.level,base:0};showRun();
   document.querySelector('.shopTabs [data-page=party]').click();
  });
  await inspect('.shopList .lineupCard[data-slot="1"] img','控え / グリゴリシリーズ（名無し）');
  console.log('Face event tags and right-click formation details OK');
  await p.evaluate(()=>{
   trainingMode();trainingRelics=[];roster=[];rng=()=>.49;
   for(const key of ['mohawk','flamer','zeed','clap',...Array(6).fill('grigori')])add(0,byKey[key]);
   add(1,byKey.mohawk);add(1,byKey.grigori);start();
   const [a,f,z,c,...rest]=units,g=rest.slice(0,6),enemy=rest[6],other=rest[7];
   check(cohesion(a)===5&&cohesion(f)===5&&cohesion(c)===3,'star cap and old robot passive');
   c.hp=0;
   check(cohesion(a)===4&&cohesion(f)===4&&cohesion(enemy)===0,'star sum, exclude self and enemies');
   z.hp=0;check(cohesion(a)===1,'surviving allies only');
   check(grigoriBonus(g[0])===10&&grigoriBonus(a)===5&&grigoriBonus(other)===0,'grigori caps and no self buff');
   for(const u of g.slice(2))u.hp=0;
   check(grigoriBonus(g[0])===2&&grigoriBonus(a)===2&&grigoriBonus({...templates[byKey.pj],side:0})===4,'tag and active sources');
   const rolls=()=>[opposedInputs(a,enemy,'normal',[],false,0,false).hit,opposedInputs(enemy,a,'normal',[],false,0,false).evade,fixedEvade(a,enemy),checkModifier(a)];
   const before=rolls();
   g[0].hp=g[1].hp=f.hp=0;
   check(rolls().map((n,i)=>before[i]-n).join()==='3,3,3,0','apply only to hit and evasion');
   f.hp=g[0].hp=1;state='paused';
   check(cohesion(a)===1&&grigoriBonus(a)===1,'pause and revival');
   state='setup';
   check(!cohesion(a)&&!grigoriBonus(a),'no preview bonuses');
  });
  console.log('Mohawk and Grigori battle bonuses OK');
  await p.evaluate(()=>{
   const sheet=u=>{
    const el=document.createElement('section');
    showUnitSheet(u,el,derive(u),false,true);
    return el.textContent;
   };
   for(const key of ['ydf','blaster','nightstick','officer']){
    const text=sheet(templates[byKey[key]]);
    check(text.includes('烏合の衆【YDF】')&&!text.includes('組織の結束力'),'YDF passive '+key);
   }
   for(const key of ['clap','enforcer'])check(sheet(templates[byKey[key]]).includes('組織の結束力'),'legacy passive '+key);
   for(const key of ['aaron','mom']){
    const text=sheet(templates[byKey[key]]);
    check(text.includes('首領《ビッグヘッド》')&&!text.includes('使役者'),'new karma '+key);
   }
   trainingMode();trainingRelics=[];roster=[];rng=()=>.49;
   for(const key of ['officer','ydf','blaster','nightstick','luster'])add(0,byKey[key]);
   add(1,byKey.officer);start();
   const [o,bat,gun,robot,luster,enemy]=units;
   check(cohesion(o)===5&&cohesion(enemy)===0&&cohesion(luster)===0,'YDF cap, source and side');
   luster.hp=0;robot.hp=0;
   check(cohesion(o)===4&&cohesion(bat)===3&&cohesion(gun)===3,'other surviving YDF stars');
   roster=[];state='setup';
   for(const key of ['aaron','mom','zeed','mohawk','officer'])add(0,byKey[key]);
   add(1,byKey.mohawk);start();
   const [a,m,z,raider,outsider,foe]=units;
   const cfg=settings();
   function bonus(v,n){
    const template=templates.find(t=>t.type===v.type&&t.weapon===v.weapon),s=derive(template);
    for(const stat of ['hp','hit','evade','ss','agi'])check(v.s[stat]===s[stat]+n,'chief '+stat+' '+v.name);
    check(v.hp===s.hp+n&&v.s.pp===s.pp&&v.pp===s.pp,'current HP and PP '+v.name);
    check(v.atk[1]===template.atk[1]+n&&v.power[1]===template.power[1]+n&&!v.servantBonus,'attack '+v.name);
    check(v.cd===cfg.interval/(1+v.s.agi*cfg.agility),'first cooldown '+v.name);
   }
   bonus(z,6);bonus(raider,6);bonus(outsider,0);bonus(foe,0);
   check(a.bigHeadBonus===3&&m.bigHeadBonus===3,'no self buff');
   const follower=units.find(v=>v.raiderOwner===a.id);
   bonus(follower,8);
   for(const stat of ['hit','evade','agi']){
    check(a.s[stat]===raider.s[stat],'copy +6 once, replacing own +3 '+stat);
    check(baseStats(follower,cfg)[stat]===follower.s[stat],'summon +8 in base '+stat);
   }
   check(attackPower(raider,foe,false,'normal',0,[])-attackPower(foe,raider,false,'normal',0,[])===6,'damage once');
   a.hp=0;summonRaider(m,cfg);
   bonus(units.at(-1),8);bonus(z,6);
   const other=summonedUnit({...templates[byKey.mohawk],side:0,id:nextId++},cfg);
   bonus(other,6);
   check(researchPool(outsider).includes('首領')&&!researchPool(outsider).includes('使役者'),'research pool');
   roster=[];state='setup';trainingRelics=['hit','evade','speed'];
   add(0,byKey.aaron);add(1,byKey.officer);start();
   const solo=units[0],summon=units.find(v=>v.raiderOwner===solo.id);
   for(const stat of ['hit','evade','agi']){
    const original=derive(templates.find(t=>t.type===summon.type&&t.weapon===summon.weapon))[stat];
    check(solo.s[stat]===original+5+battleStars(solo),'copy own summon +5 and only own relic '+stat);
   }
   trainingRelics=[];
   mode='rogue';setupParty('aaron','zeed');run.party=[0,1];
   unitCondition(1).hpMissing=8;
   const [leader,ally]=deployTest();
   check(!leader.bigHeadBonus&&ally.bigHeadBonus===3&&ally.hp===ally.s.hp-8,'reset, injured ally');
   ally.hp-=2;rng=()=>0;afterBattle(0);
   check(unitCondition(1).hpMissing===9,'temporary HP does not heal between stages');
  });
  console.log('YDF star scaling, Big Head stacking, summons and HP carry OK');
  await p.evaluate(()=>{
   mode='rogue';setupParty('officer');
   const empty=()=>({name:'Test',ids:[byKey.zeed],shape:0,terrain:'city'});
   for(const level of [1,2,3,4,5,6,7]){
    rng=()=>.249999;
    const equippedRoute=tuneEncounter(empty(),level);
    rng=()=>.25;
    const plain=tuneEncounter(empty(),level);
    check(equippedRoute.enemyRelics.length===1&&!plain.enemyRelics.length,'25% boundary '+level);
    rng=()=>{throw Error('enemy relic reroll')};
    tuneEncounter(equippedRoute,level);tuneEncounter(plain,level);
   }
   rng=()=>.49;
   for(const level of [1,8,9]){
    const keys=['hit','speed','max','nav','scout'].slice(0,level===8?3:level===9?5:1);
    for(const owned of [[],keys.slice(0,-1),keys]){
     setupParty('officer');run.level=level;run.stage.enemyRelics=keys.slice();
     run.relics=owned.slice();run.sharedFactor=0;run.relicPurchases=3;
     run.routes=[run.stage];storeRun();run=readRun();
     check(run.stage===run.routes[0]&&activeRelics(1).join()===keys.join(),'enemy loadout saved');
     deployTest();
     const base=stageClearReward(run.stage);
     check(base===3+level&&clearRewardPreview(run.stage,run.party)==='クリア報酬 ＋'+base+'Rd（ステージ＋'+level+'Rd含む）','preview includes stage bonus');
     afterBattle(0);
     check(run.clearPay.levelBonus===level&&clearPayText().includes('ステージ＋'+level+'Rd'),'stage bonus in report');
     const snapshot=JSON.stringify(run);
     afterBattle(0);
     check(JSON.stringify(run)===snapshot&&run.relicPurchases===3,'settle once without advancing price');
     if(owned.length===keys.length){
      check(run.sharedFactor===base+5&&run.clearPay.base===base+5&&run.relics.join()===keys.join()&&relicLootText().includes('5Rd'),'duplicate compensation');
     }else{
      const loot=run.clearPay.loot;
      check(keys.includes(loot)&&!owned.includes(loot)&&run.relics.join()===[...owned,loot].join()&&run.sharedFactor===base,'one new relic');
      check(readRun().relics.includes(loot)&&$('runBrief').textContent.includes(relicBook[loot][0]),'loot visible and saved');
      if(loot==='max')check(unitCondition(0).hpMissing===10,'maximum keeps current HP');
     }
    }
   }
   setupParty('officer');run.level=10;run.party=[0];run.sharedFactor=23;
   run.relics=['collector','omikuji'];run.clearPay={level:9,base:25,loot:'blaze'};
   rng=()=>{throw Error('no stage 10 relic draw')};
   check(tuneEncounter(empty(),10).enemyRelics.length===0,'no random stage 10 relic');
   rng=()=>.49;
   nextLevel();
   check(!document.querySelector('.routePay,.enemyRelics')&&run.routes.every(s=>!s.enemyRelics.length),'no final route pay or enemy relics');
   chooseRoute(0);
   run.stage.enemyRelics=['hit'];storeRun();run=readRun();showRun();
   check(!run.stage.enemyRelics.length&&!activeRelics(1).length&&owns('collector'),'resume strips enemy equipment only');
   check(!document.querySelector('#journey .enemyRelics')&&!$('journey').textContent.includes('クリア報酬'),'no final preparation pay or enemy relics');
   deployTest();fortune={face:6,age:0};
   check(!stageClearReward(run.stage)&&!collectorReward(run.party)&&!fortuneReward()&&!clearRewardPreview(run.stage,run.party),'no final pay or bonus');
   afterBattle(0);fortune=null;
   check(runEnding()==='clear'&&run.sharedFactor===23&&run.relics.join()==='collector,omikuji','final clear without payout');
   check(!run.clearPay&&!readRun().clearPay&&!relicLootText()&&!clearPayText(),'previous reward removed before recording final battle');
   enterRewards();
   check(run.phase==='clear'&&!/クリア報酬|戦利品/.test($('journey').textContent),'no final reward summary');
   for(const outcome of [null,1]){
    setupParty('officer');run.stage.enemyRelics=['hit'];deployTest();afterBattle(outcome);
    check(!run.relics.length&&!run.sharedFactor,'no loot without a win');
   }
  });
  console.log('Stage 1-9 enemy relics, loot, duplicate payout, save and reward-free final stage OK');
  await p.evaluate(()=>{
   mode='training';state='running';time=2;trainingBattleRelics=[];iceWalls=[];drums=[];effects=[];grenades=[];corpses=[];$('terrain').value='city';
   const make=(k,id,side,x,y=2)=>battleUnit({...templates[byKey[k]],tactic:'auto',id,side,x,y},settings());
   const wall=(ownerSide,x=4)=>({ownerSide,x,y:2,lo:1,hi:3,hp:20});
   const shooter=make('officer',0,0,3),enemy=make('officer',1,1,5.8);
   units=[shooter,enemy];startMorale();
   const oldRng=rng;rng=()=>.5;
   try{
    buildWall(make('ippon',2,0,3),true);buildWall(make('saki',3,1,8));
    check(iceWalls.some(w=>w.ownerSide===0&&w.iron)&&iceWalls.some(w=>w.ownerSide===1&&!w.iron),'wall ownership');
    const friendly=wall(0),hostile=wall(1,5);
    iceWalls=[friendly,hostile];
    check(shotWall(shooter,enemy)===hostile&&shotWall(enemy,shooter)===friendly,'shoot past allied wall both ways');
    check(blockedWall(shooter,enemy)===friendly&&attackWall(shooter,enemy)===friendly,'movement and contact blocked');
    trainingBattleRelics=['wallMaster'];
    check(!shotWall(shooter,enemy)&&blockedWall(shooter,enemy)===friendly,'wall master preserves collision');
    trainingBattleRelics=[];
    const screen=make('officer',2,1,4.5);
    units.push(screen);
    check(shotTarget(shooter,enemy)===screen,'enemy intercepts after allied wall');
    units.pop();
    attack(shooter,enemy,false,'pistol');
    check(friendly.hp===20&&hostile.hp<20,'pistol only hits enemy wall');
    iceWalls=[friendly];
    shooter.s.hit=90;
    attack(shooter,enemy,false,'pistol');
    check(friendly.hp===20&&enemy.hp<enemy.s.hp,'pistol crosses allied wall');
    check(!rayWall(make('blaster',4,0,3),enemy,shooter,'blaster')&&!rayWall(make('tact',4,0,3),enemy,shooter,'lightBeam'),'beam crosses allied wall');
    check(areaTargets(make('hayato',4,0,3),[enemy],false,'hayatoFan').length===1,'fan crosses allied wall');
    const thrower=make('kyle',5,0,3),near=make('officer',6,1,4.8),behind=make('officer',7,1,3.6);
    units=[thrower,near,behind];startMorale();thrower.s.hit=90;
    check(trioBlastCount(thrower,near)===1,'blast preview from impact');
    grenades=[{owner:thrower,from:{x:3,y:2},x:4.8,y:2,start:0}];landGrenades();
    check(near.hp<near.s.hp&&behind.hp===behind.s.hp&&friendly.hp<20,'grenade passes wall then blast blocked');
    iceWalls=[wall(0)];units=[shooter,enemy];shooter.x=3.2;shooter.y=3.8;enemy.x=6;
    shooter.tactic='hold';steer(shooter,enemy,3,[enemy],.05);
    check(shooter.intent==='迎撃'&&shooter.x===3.2,'hold order before cover');
    shooter.tactic='auto';shooter.order={kind:'focus',id:enemy.id};
    check(!coverPosition(shooter,enemy,3,false,[enemy]),'manual priority');
    shooter.order=null;
    for(let i=0;i<50;i++)steer(shooter,enemy,3,[enemy],.05);
    check(shooter.intent==='遮蔽から照準'&&distance(shooter,enemy)<=3&&shotWall(enemy,shooter)&&!shotWall(shooter,enemy),'shooter takes and keeps cover');
    const fighter=make('mohawk',0,0,2.6);
    units=[fighter,enemy];steer(fighter,enemy,1,[enemy],.05);
    check(fighter.intent==='遮蔽を伝って接近'&&fighter.x>2.6,'approach behind cover');
    for(let i=0;i<180&&distance(fighter,enemy)>1;i++){
     const old={x:fighter.x,y:fighter.y};
     steer(fighter,enemy,1,[enemy],.05);
     check(!blockedWall(old,fighter),'no walking through wall');
    }
    check(distance(fighter,enemy)<=1,'melee rounds wall and reaches target');
   }finally{rng=oldRng;iceWalls=[];trainingBattleRelics=[]}
  });
  console.log('Friendly fire lanes, grenade cover, orders and melee approach OK');
  await p.evaluate(()=>{
   mode='training';state='running';time=1;trainingBattleRelics=[];iceWalls=[];drums=[];effects=[];$('terrain').value='city';
   const make=(k,id,side,x)=>battleUnit({...templates[byKey[k]],id,side,x,y:2},settings());
   const actor=make('mohawk',0,0,1),other=make('officer',1,1,2);
   units=[actor,other];startMorale();
   actor.p=actor.p.slice();
   const normal=(t,preview)=>attackPower(actor,t,false,'normal',0,[],preview);
   actor.p[0]=14;rng=()=>.49;
   const initial=normal(other),self=normal(actor),wall=normal({}),predicted=normal(other,true);
   actor.p[0]=15;
   check(normal(other)===initial+3&&normal(actor)===self&&normal({})===wall,'strength threshold, self and walls');
   rng=()=>{throw Error('preview rolled a die')};
   check(normal(other,true)===predicted+3.5,'strength expectation');
   rng=()=>.49;
   for(const u of templates){
    const sheet=node('div');showUnitSheet(u,sheet,derive(u),false,true);
    const eligible=u.p[0]>=15&&unitCategory(u)!=='boss';
    check(!!sheet.querySelector('.combatStats + .strengthBonus')===eligible&&sheet.textContent.includes('他者への攻撃時、ダメージ＋1D6')===eligible,'strength frame '+u.name);
    check(strengthDamage(u,other,true)===(eligible?3.5:0)&&strengthDamage(u,other)===(eligible?3:0),'strength preview and live '+u.name);
    if(u.type==='pom')check(sheet.textContent.includes('BoM-BeR'),'bomb passive shown');
    if(u.type==='richter')check(sheet.textContent.includes('命中エール'),'Richter yell shown');
   }
   const originalDie=die,originalRoll=rollCheck,originalInputs=opposedInputs,originalPower=attackPower;
   try{
    die=()=>3;rng=()=>.01;
    for(const [hp,richter,pp] of [[10,true,false],[3,true,true],[0,true,false],[6,false,false]]){
     const owner=make('richter',0,0,1),pom=make('pom',1,0,3),a=make('mohawk',2,1,3.5),b=make('mohawk',3,1,4.8);
     units=richter?[owner,pom,a,b]:[pom,a,b];startMorale();
     for(const t of [a,b]){t.hp=t.s.hp=200;t.s.evade=(richter?14:10)+hp*2-7;t.s.def=0}
     if(pp)battleMorale[0].points=0;
     const points=battleMorale[0].points,oldPP=owner.pp,rolls=[],fixed=[],raw=[];
     rollCheck=(u,...args)=>{rolls.push(u.id);return originalRoll(u,...args)};
     opposedInputs=(...args)=>{const r=originalInputs(...args);if(args[0]===pom)fixed.push(r.hit);return r};
     attackPower=(...args)=>{const n=originalPower(...args);if(args[0]===pom&&!args[6])raw.push(n);return n};
     if(hp){pom.hp=hp;explodePom(pom)}else hurt(pom,pom.hp+20);
     check(rolls.join()==='1,2,3','one shared aim and two dodges '+rolls);
     check(fixed.at(-1)===(richter?14:10)+hp*2,'yell + remaining HP '+fixed);
     check(raw.join()===[21+hp*2,21+hp*2].join(),'HP damage bonus per target '+[hp,richter,pp,raw,logs.slice(-8).join(' | ')]);
     check(points-battleMorale[0].points===(richter&&!pp?2:0)&&oldPP-owner.pp===(pp?2:0),'single yell payment');
    }
   }finally{die=originalDie;rollCheck=originalRoll;opposedInputs=originalInputs;attackPower=originalPower;rng=()=>.49}
  });
  console.log('Strength preview, attack-only damage, BoM-BeR on approach and defeat, Richter shared yell OK');
  await p.evaluate(()=>{
   mode='training';state='running';trainingBattleRelics=[];$('terrain').value='city';
   const original={rollCheck,die,rng,taroPoint};
   const make=(k,id,side,x)=>battleUnit({...templates[byKey[k]],id,side,x,y:2},settings());
   const rolls=[];
   try{
    rng=()=>.95;die=()=>3;
    rollCheck=(actor,...args)=>{rolls.push(actor.id);return original.rollCheck(actor,...args)};
    function setup(key){
     time=2;grenades=[];trains=[];corpses=[];iceWalls=[];drums=[];effects=[];rolls.length=0;
     units=[make(key,1,0,3),make('mohawk',2,1,3.8),make('mohawk',3,1,4.6)];
     for(const v of units){v.hp=v.s.hp=500;v.pp=50;v.rageNow=20;v.cd=0}
     startMorale();
     return units;
    }
    {
     const [u,a,b]=setup('suma'),ally=make('suma',4,0,3.2);
     units.push(ally);ally.hp=ally.s.hp=500;ally.rageNow=70;u.rageNow=70;
     startMorale();
     const before=battleMorale[0].points;
     sumaTurn(u,a,[a,b],.01);
     check(u.weaponPose==='quakeField'&&rolls.join()==='1,2,3,4','quake field: one aim, both enemies and other ally dodge '+rolls);
     check(u.hp===500&&u.pp===41&&u.rageNow===79&&battleMorale[0].points===before,'quake field: no self damage or extra AE cost');
     check(a.hp<500&&b.hp<500&&ally.hp<500,'quake field: other allies still affected');
    }
    for(const [key,kind] of [['viznar','rocket'],['taroman','myth']]){
     for(const selfFirst of [true,false]){
      const [u,enemy,ally]=setup(key);
      ally.side=0;
      u.miracle=1;u.s.evade=u.s.ss=100;
      const strike=prepareAreaAttack(u,kind==='myth',kind,{mods:['areaCast']});
      const selfStrike=()=>{
       strike(u);
       if(kind==='myth')check(logs.at(-1)?.includes('自動命中で混乱'),'myth self-hit log');
      };
      if(selfFirst)selfStrike();
      strike(enemy);
      if(!selfFirst)selfStrike();
      strike(ally);
      check(rolls.join()==='1,2,3'&&u.miracle===1,kind+' self auto hit, shared aim and two independent defenses '+rolls);
      if(kind==='myth')check(u.confused&&u.hp===500,kind+' self confusion only');
      else check(u.hp<500&&u.selfDamage===500-u.hp,kind+' self damage');
     }
    }
    for(const mark of [50,70]){
     const [u]=setup('suma');
     u.caution=0;u.rageNow=mark-1;
     const before=battleMorale[0].points;
     die=()=>1;rage(u,1);die=()=>3;
     check(u.hp<500&&u.rageNow===mark&&u.pp===50&&battleMorale[0].points===before&&!rolls.length,'rage self damage without evasion at '+mark);
    }
    for(const key of ['cherry','kyle','grigori','mina','eggra','snowGiant','salt','vishival','taroman']){
     const [u,a,b]=setup(key);
     let expected='1,2,3';
     if(key==='cherry'){
      a.s.evade=1;b.s.evade=100;
      castCherry(u,a,[a,b]);
      check(a.hp<500&&b.hp===500,'individual dodge results for one attack');
     }
     if(key==='kyle'){u.grenadesLeft=1;throwGrenade(u,a);time+=1;landGrenades()}
     if(key==='grigori'){u.grenadeAt=time;advanceGrigori(u,.01)}
     if(key==='mina')minaCast(u,a,[a,b]);
     if(key==='eggra')resolveDuoMove(u,{key:'eggDance'});
     if(key==='snowGiant'){
      beginSnowFist(u,a);time+=1;advanceSnowFist(u);
      expected='1,2,1,2,3'; // separate single punch before the avalanche
     }
     if(key==='salt'||key==='vishival'){
      trains=[{u,dir:1,from:u,x:-4,y:2,start:time-.43,checked:new Set(),bonus:0,rollResult:0,cars:key==='vishival'?2:undefined}];
      advanceTrains();expected='1,2,1,3';
     }
     if(key==='taroman'){
      units.push(make('mohawk',4,1,0),make('mohawk',5,1,11));
      taroPoint=()=>({x:5.3,y:2});
      taroAttack(u);expected='1,2,3,2,3,2,3';
     }
     check(rolls.join()===expected,key+' area rolls '+rolls);
    }
    for(const key of ['viznar','hayato']){
     const [u,a,b]=setup(key);
     const ally=make('mohawk',4,0,0),outside=make('mohawk',5,1,6.01),reserve=make('mohawk',6,0,6.01);
     units.push(ally,outside,reserve);b.x=6;
     ally.hp=ally.s.hp=500;
     a.s.evade=b.s.evade=ally.s.evade=200;
     a.s.def=b.s.def=ally.s.def=4;
     const safe=[outside.hp,reserve.hp];
     hurt(u,u.hp+100,{source:outside});
     const loss=(key==='viznar'?30:9)-4;
     check(!rolls.length&&[a,b,ally].every(v=>500-v.hp===loss),key+' guaranteed area hit at full damage without double bonus');
     check(ally.hp<500&&outside.hp===safe[0]&&reserve.hp===safe[1],key+' revenge hits both sides only within radius 3');
     check(u.friendlyDamage===500-ally.hp&&u.dealt===1000-a.hp-b.hp,key+' separate friendly and enemy revenge damage');
    }
   }finally{({rollCheck,die,rng,taroPoint}=original)}
  });
  console.log('Shared area hits, individual dodges, trains, and radius-3 revenge OK');
  await p.evaluate(()=>{
   const original={die,rng,opposedInputs,rollCheck,attackPower};
   const make=(k,id,side)=>battleUnit({...templates[byKey[k]],id,side,x:3+id*.2,y:2},settings());
   try{
    // 共通威力30、防御・抵抗7。倍差ボーナスが残っていれば3点増える。
    die=()=>3;rng=()=>.95;attackPower=()=>30;
    rollCheck=(actor,n,lucky,record)=>{if(record)record.total=0;return 0};
    opposedInputs=(...args)=>({...original.opposedInputs(...args),hit:50,targetHit:0,evade:args[1].id===2?36:3});
    {
     const u=make('viznar',1,0),friend=make('mohawk',2,0),foe=make('mohawk',3,1);
     units=[u,friend,foe];iceWalls=[];drums=[];effects=[];time=2;
     for(const v of units){v.hp=v.s.hp=500;v.s.def=7;v.rageNow=20}
     startMorale();
     const strike=prepareAreaAttack(u,false,'rocket',{mods:['areaCast']});
     strike(friend);strike(u);strike(foe);
     check(500-u.hp===23&&500-friend.hp===11&&500-foe.hp===23,'rocket self full, ally normal, enemy double after armor');
    }
    for(const [key,kind,ability,mods,expected] of [
     ['snowGiant','avalanche',false,[],[11,23]],
     ['suma','quakeField',true,[],[11,23]],
     ['taroman','myth',true,[],[11,23]],
     ['mina','nerveArea',true,[],[11,23]],
     ['mina','nerveArea',true,['focus'],[23,23]],
    ]){
     const u=make(key,1,0),a=make('mohawk',2,1),b=make('mohawk',3,1);
     units=[u,a,b];iceWalls=[];drums=[];effects=[];time=2;
     for(const v of units){v.hp=v.s.hp=500;v.s.def=v.s.res=7;v.rageNow=20}
     startMorale();
     const strike=prepareAreaAttack(u,ability,kind,{mods});
     strike(a);strike(b);
     check(500-a.hp===expected[0]&&500-b.hp===expected[1],kind+' '+mods+' after armor '+[500-a.hp,500-b.hp]);
     if(kind==='quakeField'||kind==='myth'){
      a.side=b.side=0;a.hp=b.hp=500;
      const friendly=prepareAreaAttack(u,ability,kind);
      friendly(a);friendly(b);
      if(kind==='myth'){
       friendly(u);
       check([a,b,u].every(v=>v.hp===500&&v.confused)&&!u.friendlyDamage&&!u.selfDamage,'myth confuses allies and caster on hits without damage');
       const immune=make('waku',4,0);
       friendly(immune);check(!immune.confused,'myth respects confusion immunity');
      }else check(500-a.hp===5&&500-b.hp===11,kind+' extra friendly half after armor '+[500-a.hp,500-b.hp]);
     }
    }
   }finally{({die,rng,opposedInputs,rollCheck,attackPower}=original)}
  });
  console.log('Area damage after armor, full double hits, focus and friendly confusion OK');
  await p.evaluate(()=>{
   const saved={rng,die,attack};
   try{
    mode='training';state='running';time=0;iceWalls=[];drums=[];blades=[];trainingBattleRelics=[];$('terrain').value='city';
    rng=()=>.49;die=()=>3;
    const make=(key,id,side,x)=>battleUnit({...templates[byKey[key]],id,side,x,y:2},settings());
    const m=make('meta',1,0,3),g=make('gaston',2,1,4);
    units=[m,g];startMorale();
    check(movementSpeed(2,g)===movementSpeed(2,m)+1,'Gaston starts with +1 speed');
    const tags=attackProfile(m,'metalFist',[]).tags;
    check(tags.join()==='格闘,異能,接触'&&attackPower(m,g,true,'metalFist',0,[],true)-attackPower(m,g,true,'blade',0,[],true)===10.5,'metal fist tags and +3d');
    let got;
    attack=(u,t,ability,kind,charge,forced,mods)=>{got={ability,kind,mods}};
    for(const [r,n] of [[49,1],[50,2],[69,2],[70,3]]){
     m.rageNow=r;m.pp=m.s.pp=60;m.roundBuffs={};got=null;
     metalCombo(m,g,'metalFist');
     check(got.ability&&got.kind==='metalFist'&&new Set(got.mods).size===n&&!blades.length,'metal fist mods at '+r);
     check(60-m.pp===1+bladeMods.filter(b=>got.mods.includes(b.key)).reduce((sum,b)=>sum+b.cost,0),'fist PP with modifiers');
    }
    g.x=5;m.rageNow=10;metaAttack(m,g,[g]);
    check(blades.length===1&&m.weaponPose==='blade','blade at distance');
    attack=saved.attack;g.x=3.8;m.s.hit=99;m.rageNow=10;g.hp=g.s.hp=500;
    m.roundBuffs={};metaAttack(m,g,[g]);
    check(g.hp<500&&!g.kx&&!g.ky&&m.weaponPose==='metalFist'&&m.swingUntil===time+metalFistSeconds,'melee punch, Gaston immune to knockback');
    m.rageNow=10;const pp=m.pp,spent=m.ppSpent;
    battleMorale[0].points=10;
    check(declareAE(m,'test',3)&&m.rageNow===13&&m.pp===pp&&m.ppSpent===spent,'morale AE rage only');
    battleMorale[0].points=0;
    check(declareAE(m,'test',3)&&m.rageNow===16&&m.pp===pp-3,'PP AE raises rage once');
   }finally{({rng,die,attack}=saved);blades=[]}
  });
  console.log('Meta fist, Gaston speed and morale rage OK');
  await p.evaluate(()=>{
   const saved={rng,die,taroPoint,rollCheck};
   try{
    mode='training';state='running';trainingBattleRelics=[];$('terrain').value='city';
    time=0;drums=[];iceWalls=[];effects=[];grenades=[];trains=[];corpses=[];
    const make=(key,id,side,x)=>battleUnit({...templates[byKey[key]],id,side,x,y:2},settings());
    const heads=dragonHeads.map(({type},i)=>make(type,i+1,1,4));
    const [l,m,r]=heads,a=make('mohawk',4,0,4),b=make('mohawk',5,0,7.01);
    units=[...heads,a,b];startMorale();rng=()=>.49;die=()=>3;
    let draws=0;
    taroPoint=()=>{draws++;return {x:4.01,y:2}};
    startDragonRound();
    check(draws===3&&dragonGamble(a)&&dragonGamble(b)&&heads.every(h=>!dragonGamble(h)),'three independent areas, enemy only, inclusive radius');
    a.x=9;
    const calls=[];
    rollCheck=(v,n,luck,...rest)=>{calls.push([v.id,n,luck]);return saved.rollCheck(v,n,luck,...rest)};
    a.s.hit=a.s.evade=a.s.ss=200;a.s.dice=10;a.cheerHit=a.cheerEvade=4;
    b.s.hit=b.s.evade=b.s.ss=200;
    // 3 minus a penalty die of 3 on each die: even huge bonuses cannot change a tie at zero.
    const oldHP=b.hp;
    rng=()=>.1;
    attack(a,b,false,'normal');
    attack(a,b,false,'eggDance');
    check(calls.length===4&&calls.every(([,n,luck])=>n===5&&luck===2)&&a.cheerHit===4&&a.cheerEvade===4,'5D gamble in both physical and SS checks');
    check(b.hp===oldHP&&!b.confused,'fixed roll ignores distance and unequal modifiers');
    a.x=7.02;b.x=10;time=4.99;
    check(dragonGamble(a),'leaving does not clear the snapshot');
    r.hp=0;
    for(const v of units)v.cd=10;
    tick(.01);
    check(draws===5&&!dragonGamble(a)&&!dragonGamble(b),'new round resets targets, down head skipped');
    r.hp=108;
    const hitBase=target=>opposedInputs(a,target,'normal',[],false,0,false).hit;
    const base=hitBase(b);
    l.hp=55;check(hitBase(l)===base-4,'malice at 55 HP');
    l.hp=54;check(hitBase(l)===base-8&&hitBase(m)===base-4,'malice at exactly half applies only to one head');
    l.hp=108;
    a.s.hit=100;a.s.dice=1;a.s.ss=100;a.cheerHit=0;a.atk=[0,30];a.rageNow=0;
    rng=()=>.49;
    attack(a,l,false,'eggDance');
    check(l.jerseyRound==null,'confusion does not trigger armor');
    l.confused=false;
    const hit=()=>{const hp=l.hp;attack(a,l,false,'normal');return hp-l.hp};
    const first=hit(),second=hit();
    check(second-first===15&&l.jerseyRound===1&&m.jerseyRound==null,'physical armor once per head '+first+'/'+second);
    time=10;
    check(hit()===first,'armor resets at round boundary');
    a.hp=a.s.hp=500;a.s.def=200;a.s.hit=0;a.s.evade=2;
    for(const h of heads){
     h.hp=108;h.cd=4;h.confused=false;grenades=[];
     attack(a,h,false,'normal');
     check(h.hp===108&&pendingCounter(h)===a&&hasRoundBuff(a,'doubleEvadePenalty'),'full double dodge '+h.type);
     const before=a.hp;
     dragonTurn(h,a,pendingCounter(h));
     const shot=grenades[0];
     check(shot?.kind==='dragonSpike'&&shot.targetId===a.id&&shot.chain.has(h.id)&&h.cd===4,'counter fires a stake at original caster '+h.type);
     time=shot.start+grenadeFlight+.01;landGrenades();
     check(a.hp<before&&attackProfile(h,'dragonSpike').tags.includes('異能'),'counter pierces defense '+h.type);
    }
   }finally{({rng,die,taroPoint,rollCheck}=saved)}
  });
  console.log('Dragon areas, fixed gambles, half-HP malice, round armor and spike counters OK');
  await p.evaluate(()=>{
   const saved=rng;
   mode='rogue';
   function beginHome(blue='mohawk',red='mohawk',terrain='sumaHome'){
    rng=saved;
    setupParty(blue);
    run.party=[0];
    Object.assign(run.stage,{terrain,ids:[byKey[red]],balanceRevision:118});
    prepareRoster();start();
    for(const u of units)u.cd=999;
   }
   function boundary(t,roll){
    rng=()=>roll;time=t-.01;tick(.01);rng=saved;
   }
   const arrivals=()=>units.filter(u=>u.side===2);
   try{
    check(standardTerrains.includes('sumaHome')&&$('terrain').querySelector('option[value="sumaHome"]'),'Suma home in both modes');
    beginHome();
    rng=()=>.01;tick(.05);
    check(!arrivals().length&&!sumaEntrance,'no immediate invasion');
    boundary(5,.15);check(!arrivals().length,'15 percent upper bound');
    boundary(10,.149);
    const suma=arrivals()[0];
    check(suma?.type==='suma'&&suma.side===2&&suma.foreshock,'arrival with foreshock');
    check(units.every(u=>attackCandidates(u).length===2),'three hostile factions');
    check(sumaEntrance?.unit===suma&&sumaEntrance.age===0,'entrance starts at the roll');
    const startTime=time,oldSpeed=$('speed').value;
    $('speed').value='4';
    updateBattleFrame(.1);
    state='paused';updateBattleFrame(.1);
    check(sumaEntrance.age===.1,'entrance pauses');
    state='running';
    for(let i=0;i<12;i++)updateBattleFrame(.1);
    check(sumaEntrance&&time===startTime,'entrance holds battle time at 4x');
    updateBattleFrame(.1);
    check(!sumaEntrance&&effects.some(e=>e.text==='須磨 乱入！'),'announcement follows the descent');
    $('speed').value=oldSpeed;
    const m=battleMorale[2],pp=suma.pp,rageBefore=suma.rageNow;
    check(m.base===100&&moralePercent(m)===100&&railSpeed(suma)===5,'arrival morale and initiative');
    check(moraleRate(suma,.5)===.75,'arrival AE chance');
    changeMorale(2,-20);
    check(moralePercent(m)===100&&declareAE(suma,'回避コンセLv3',3),'fixed morale ignores loss');
    check(moralePercent(m)===100&&suma.pp===pp&&suma.rageNow===rageBefore+3,'fixed morale pays AE and still raises rage');
    inspectUnit(suma.id,false);
    check($('unitTitle').textContent.startsWith('第3陣営'),'third faction inspector');
    suma.hp=0;
    boundary(15,.01);check(arrivals().length===1,'no second invasion');
    for(const side of [0,1,2]){
     beginHome();boundary(5,.01);
     units[side===1?0:1].hp=0;tick(.01);
     check(state==='running','Suma still contests the battle');
     for(const u of units)if(u.side!==side)u.hp=0;
     tick(.01);
     check(state==='done'&&run.won===(side===0)&&run.losses===Number(side!==0),'winner '+side);
     if(side===2)check($('result').textContent.includes('須磨'),'Suma victory');
    }
    for(const args of [['suma'],['mohawk','suma'],['mohawk','mohawk','city']]){
     beginHome(...args);boundary(5,.01);
     check(!arrivals().length&&!battleMorale[2]&&!sumaEntrance,'no invasion or leftover morale or entrance '+args);
     for(const u of units)if(u.type==='suma'){
      const team=battleMorale[u.side],before=moralePercent(team);
      changeMorale(u.side,-5);
      check(moralePercent(team)===before-5,'deployed Suma still uses team morale');
     }
    }
   }finally{rng=saved}
  });
  console.log('Suma home timing, exclusions, no respawn and all three winners OK');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
