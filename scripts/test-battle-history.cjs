'use strict';
const path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),url=require('node:url').pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
const {simulate}=require('./auto-battle.cjs');

async function main(){
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true,args:['--disable-gpu','--disk-cache-size=2000000']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1440,height:900}});
  p.setDefaultTimeout(8000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.stack));
  const find=s=>p.locator(s);
  const open=async()=>{
   await p.evaluate(()=>battleHistory.open());
   await find('.historyCount').waitFor();
  };
  const close=()=>find('#guideClose').click();
  async function read(){
   const [download]=await Promise.all([p.waitForEvent('download'),find('.historyTools button').first().click()]);
   return JSON.parse(await fs.promises.readFile(await download.path()));
  }
  const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await p.goto(url);
  await find('#trainingMode').click();
  assert.equal(await find('#battleLab').count(),0);
  assert.equal(await p.evaluate(()=>typeof window.simulateFormation),'undefined');

  // Upgrade a browser with a v1 store. Preserve actual play and exclude old automatic trials.
  await p.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('ygg.history',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('battles',{keyPath:'id'});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('battles','readwrite');
    for(const mode of ['auto','training'])tx.objectStore('battles').put({mode,id:(mode==='auto'?'f':'e').repeat(32),
     schema:'ygg-play-v1',version:gameVersion,stage:'',terrain:'roof',at:1,level:0,seconds:10,relics:[],result:'draw',
     members:[0,1].map(side=>({key:'kyle/',side,hp:12,hpEnd:10,pp:8,ppEnd:8,damage:2,healing:0}))});
    tx.oncomplete=()=>{db.close();resolve()};
   };
  }));
  await p.evaluate(()=>{
   setTrainingRelics(['max','speed']);
   $('trainingFundsL').value=7;$('trainingFundsR').value=11;
   $('save').click();
   $('trainingFundsL').value=$('trainingFundsR').value=0;
   $('load').click();
   roster[0].name='SecretPlayerName';
   start();for(let i=0;i<3800&&state==='running';i++)tick(.05);
  });
  await open();
  assert(!(await find('.historyPage').innerText()).includes('自動対戦'));
  const training=(await read()).training;
  assert.equal(training.length,2);
  assert.deepEqual(training.at(-1).openingFunds,[7,10]);
  assert(!JSON.stringify(training).includes('SecretPlayerName'));
  const dev=await b.newPage({offline:true});
  await dev.addInitScript(()=>{window.yggBenchmark=true;window.requestAnimationFrame=()=>0});
  await dev.goto(url);
  const config={input:training.at(-1),repeats:3,compare:'hitDie',seed:10};
  const sim=await dev.evaluate(simulate,config);
  assert.deepEqual(await dev.evaluate(()=>[0,1].map(openingFunds)),[7,10]);
  assert.equal(sim.trials.length,3);assert.equal(sim.trials[0].fights.length,2);
  assert.deepEqual(sim,await dev.evaluate(simulate,config));
  const checked=await dev.evaluate(()=>{
   const make=(type,side)=>{
    const template=type==='snowGiant'?snowGiantTemplate:templates[byKey[type]];
    const u=createBattleUnit({...template,side,id:nextId++,x:4,y:2},settings());
    u.s.hp=u.hp=500;
    return u;
   };
   state='running';time=0;trainingBattleRelics=[];units=[];
   const src=make('salt',0),ally=make('mohawk',0),enemy=make('mohawk',1);
   const totals=u=>[u.dealt,u.friendlyDamage,u.selfDamage];
   units=[src,ally,enemy];
   hurt(enemy,11,{source:src});hurt(ally,17,{source:src});
   takeRecoil(src,7);hurt(src,5,{source:src});hurt(src,3,{attackKind:'territory'});
   const direct=totals(src);
   trainingBattleRelics=['unagi'];
   hurt(ally,25,{source:src});hurt(src,2,{selfDamage:true});
   const reduced=totals(src);
   trainingBattleRelics=[];
   Object.assign(enemy,{bleedTurns:1,bleedAt:0,bleedSource:src.id,venomTicks:1,venomAt:0,venomSource:src.id,burnTurns:1,burnAt:0,burnSource:src.id});
   tickDamage(enemy);
   const dot=totals(src);
   // A train hitting an enemy and an ally must not add the same impact twice.
   src.s.hit=500;rng=()=>.5;
   const prev=[enemy.hp,ally.hp];
   for(const v of [enemy,ally])attack(src,v,true,'train',0,false,[],src.y);
   const train={added:[src.dealt-dot[0],src.friendlyDamage-dot[1]],lost:[prev[0]-enemy.hp,prev[1]-ally.hp]};
   const doe=make('doe',1);doe.x=ally.x;
   units=[doe,ally,enemy];tickPainVeils(2.5);
   const giant=make('snowGiant',1);
   units=[giant,ally,enemy];time=dotInterval;tickSnowWorld();
   const kuro=make('kuro',0);
   units=[kuro,ally,enemy];
   hurt(enemy,6,{source:kuro});transformKuro(kuro);hurt(ally,12,{source:kuro});
   return {direct,reduced,dot,train,veil:totals(doe),snow:totals(giant),before:kuro.damageBeforeTransformation,post:kuro.dealt-kuro.damageBeforeTransformation};
  });
  assert.deepEqual(checked.direct,[11,17,12]);
  assert.deepEqual(checked.reduced,[11,18,14]);
  assert.deepEqual(checked.dot,[22,18,14]);
  assert(checked.train.lost.every(d=>d>0));
  assert.deepEqual(checked.train.added,checked.train.lost);
  assert.deepEqual(checked.veil,[5,2,0]);
  assert.deepEqual(checked.snow,[4,4,2]);
  assert.equal(checked.before,6);assert.equal(checked.post,12);
  const rules=await dev.evaluate(()=>{
   const pools={all:[[0],[1]],pickup:[[2],[3]]};
   const draw=(values,random=false,pool=pools)=>{
    rng=()=>values.shift()??0;
    return drawShopHire(pool,random).i;
   };
   // Cover every percentile, including the first miss at each cutoff.
   const counts=Array.from({length:100},(_,i)=>i/100);
   const rates=[
    counts.filter(v=>draw([v,0])===3).length,
    counts.filter(v=>draw([0,v])===3).length,
    counts.filter(v=>draw([.5,v])===1).length,
    counts.filter(v=>draw([v],true)===1).length
   ];
   const fallback=[draw([0,.15],false,{...pools,pickup:[[],[]]}),draw([0,0],false,{...pools,pickup:[[2],[]]})];
   const stages=[
    {ids:[byKey.kyle,byKey.apostle,byKey.apostle,byKey.apostle]},
    {ids:lineupIds(stageLineups[7][bomberEncounter])},
    {ids:[byKey.doe,byKey.mina,byKey.mohawk],reinforcement:'picking'},
    {ids:[byKey.mohawk],reinforcement:'unagi'}
   ];
   mode='rogue';
   run={phase:'shop',level:7,sharedFactor:0,owned:[],party:[],relics:['speed'],stage:stages[0]};
   const agi=[0,1].map(side=>{
    const s={agi:10};prepareBattleStats({...templates[byKey.hamcel],side},s);return s.agi;
   });
   gainUnit(byKey.hamcel);gainUnit(byKey.kyle);gainUnit(byKey.mohawk);
   settleFactors(new Set(run.party),true);
   prepareRunEconomy();prepareRunEconomy();
   const balance=run.sharedFactor;
   const invalid=[allocateFunds(balance+1),allocateFunds(.5),allocateFunds(-1)];
   run.sharedFactor=1;
   const tooShort=[hireAtShop(true),hireAtShop(false),run.sharedFactor];
   return {rates,fallback,agi,rewards:stages.map(stageClearReward),balance,invalid,tooShort};
  });
  assert.deepEqual(rules.rates,[50,50,15,30]);
  assert.deepEqual(rules.fallback,[0,2]);
  assert.deepEqual(rules.agi,[14,10]);
  assert.deepEqual(rules.rewards,[8,11,12,5].map(stars=>stars+7));
  assert.equal(rules.balance,13+7);
  assert.deepEqual(rules.invalid,[false,false,false]);
  assert.deepEqual(rules.tooShort,[undefined,undefined,1]);
  await dev.close();await close();
  console.log('v1 migration, training export, deterministic developer-only replay OK');

  // Set up a known campaign, force a loss then change route. Use the game's own settlement.
  const expected=await p.evaluate(()=>{
   mode='rogue';
   run={phase:'starter',level:1,losses:0,sharedFactor:50,owned:[],party:[],relics:[],positions:{},options:[byKey.kyle,byKey.mina,byKey.ham]};
   showRun();document.querySelector('.unitChoice').click();
   run.beautyRescued=true;recruitGirl('SecretPlayerName');
   gainUnit(byKey.mohawk);gainUnit(byKey.mohawk);
   // このテストでは再挑戦で勝つルートを左沢の店にして購入履歴を検証する。
   const regular=1;
   run.routes[regular].shopKind='niji';
   run.routes[0].terrain='duchamp';run.routes[0].enemyRelics=[];
   run.routes[regular].enemyRelics=['speed'];
   const routes=run.routes.map(r=>r.ids.map(i=>unitKey(templates[i])));
   for(const turn of [0,1]){
    if(turn===1){
     chooseRoute(3-regular);openDeployment();
     $('runBrief').querySelector('.routeBack').click();
    }
    chooseRoute(turn?regular:0);openDeployment();
    roster[0].order={kind:'move',x:2,y:3};
    start();
    if(turn){
     const [kyle,girl]=units,tony=units.find(u=>u.type==='tony'),enemy=units.find(u=>u.side===1);
     enemy.hp=enemy.s.hp=100;
     hurt(enemy,17,{source:kyle});hurt(enemy,9,{source:girl});
     // Damage breakdown remains available without paying a damage bonus.
     hurt(tony,10,{source:girl});hurt(units.find(u=>u.type==='rain'),5,{source:girl});
     hurt(tony,2,{source:kyle});takeRecoil(kyle,3);
     hurt(kyle,1,{source:tony});units[1].hp=0;
    }
    for(const u of units)if(u.side===turn)u.hp=0;
    for(let i=0;i<3800&&state==='running';i++)tick(.05);
    enterRewards();
   }
   const stock=run.shop.stock.slice();
   const balance=run.sharedFactor;
   if(buyRelic('not-for-sale'))throw Error('Invalid sale');
   document.querySelector('[data-shop-key="'+stock[0]+'"]').click();
   return {routes,regular,stock,balance,hasMvp:run.restReport.some(s=>s.includes('最多ダメージ'))};
  });
  await p.reload();
  await find('#rogueMode').click();
  await find('.shopLayout').waitFor();
  await p.evaluate(()=>{
   showRun();
   const {stock}=run.shop;
   if(buyRelic(stock[0]))throw Error('Duplicate sale');
   buyRelic(stock[1]);buyRelic(stock[2]);
   document.querySelector('.shopTabs [data-page="party"]').click();
   document.querySelector('[data-shop-key="expand"]').click();
   document.querySelector('[data-shop-key="invest"]').click();
   document.querySelector('.shopTabs [data-page="give"]').click();
   for(const amount of [1,3,-2]){
    const input=document.querySelector('.shopCustom input');
    input.value=Math.abs(amount);input.dispatchEvent(new Event('input'));
    document.querySelector('[data-shop-key="'+(amount>0?'give':'return')+'-custom"]').click();
   }
   const c=unitCondition(0);
   c.hpMissing=10;c.ppMissing=12;c.depth=2;
   recoverBeforeStage(0,'hpMissing');recoverBeforeStage(0,'ppMissing');treatAtShop(0);
   hireAtShop(true);hireAtShop(false);
   const beforeDismiss=run.sharedFactor;
   dismissUnit(2);
   if(run.sharedFactor!==beforeDismiss)throw Error('Dismissal changed budget');
   for(let i=run.owned.length;i<10;i++)gainUnit(byKey.mohawk);
   showRun();
   document.querySelector('.shopTabs [data-page="hire"]').click();
   document.querySelector('[data-shop-key="randomHire"]').click();
  });
  assert.equal(await find('.dismissDialog').count(),0);
  assert.equal(await p.evaluate(()=>run.owned.length),11);
  const extraReward=await p.evaluate(()=>{
   rewardDone();
   const ev=run.event;
   rollEventSkill(0,'読心',null,12);
   ev.id='factoryCart';ev.result={success:true,report:'SecretPlayerName'};
   finishInterlude();
   run.routes[2].enemyRelics=['speed'];
   chooseRoute(2);openDeployment();
   start();
   for(const u of units)if(u.side===1)u.hp=0;
   tick(.05);
   return fortuneReward()+collectorReward(run.party);
  });
  await p.reload();await open();
  const saved=await read();
  assert.equal(saved.schema,'ygg-play-v2');assert.equal(saved.training.length,2);
  assert(!JSON.stringify(saved).includes('SecretPlayerName'));
  assert.equal(saved.runs.length,1);
  const rows=saved.runs[0].entries;
  const of=k=>rows.filter(r=>r.kind===k);
  assert.deepEqual(rows.map(r=>r.seq),rows.map((_,i)=>i+1));
  assert.deepEqual(of('routes')[0].options.map(x=>x.enemies),expected.routes);
  assert.deepEqual(of('choice').map(r=>r.choice),[0,3-expected.regular,expected.regular,2]);
  const fights=of('battle');
  assert.deepEqual(fights.map(r=>r.result),['loss','win','win']);
  assert.deepEqual(fights.map(r=>r.attempt),[1,2,1]);
  assert.deepEqual(fights.map(r=>r.choice),[0,expected.regular,2]);
  assert(fights[0].reinforcements.some(m=>m.key==='goldHam/'&&m.side===2));
  assert.equal(fights[0].reward,null);
  assert.equal(fights[2].level,2);
  const stage=of('choice').at(-1).stage;
  assert.equal(stage.extra.length,1);
  const stageStars=await p.evaluate(keys=>keys.reduce((sum,key)=>sum+unitStars(templates.find(u=>unitKey(u)===key)),0),stage.enemies.concat(stage.extra));
  assert.equal(fights[1].reward.loot,'speed');
  assert(fights[1].after.relics.includes('speed')&&!expected.stock.includes('speed'));
  assert.deepEqual(stage.enemyRelics,['speed']);
  assert.equal(fights[2].reward.lootRd,5);
  assert.equal(fights[2].reward.level,stageStars+fights[2].level+extraReward+5);
  assert.equal(await p.evaluate(r=>yggHistoryFormat.forCloud(r).reward.level,fights[2]),fights[2].reward.level);
  assert.equal(expected.hasMvp,false);
  const trio=[...fights[1].members,...fights[1].reinforcements].filter(m=>['kyle/','tony/','rain/'].includes(m.key)&&m.side===0);
  assert.equal(trio.length,3);
  for(const {stats:s} of trio)assert.deepEqual([s.ss,s.hit,s.evade,s.dice],[12,12,12,1]);
  const totals=m=>[m.damage,m.friendlyDamage,m.selfDamage];
  assert.deepEqual(totals(fights[1].members[0]),[17,2,3]);
  assert.deepEqual(totals(fights[1].members[1]),[9,15,0]);
  assert.deepEqual(totals(trio.find(m=>m.key==='tony/')),[0,1,0]);
  assert.equal(fights[1].members[1].status,'down');
  assert.equal(fights[1].members[0].orders,1);
  assert(fights[1].reinforcements.some(m=>m.key==='tony/'));
  assert.equal(of('shop').length,1);assert.deepEqual(of('shop')[0].stock,expected.stock);
  assert.equal(of('leave')[0].afterBattle,fights[1].id);
  assert(of('buy').every(row=>row.afterBattle===fights[1].id));
  assert.equal(await find('.historyShopStats tbody tr').count(),3);
  await find('.historyShopStats>summary').click();
  assert((await find('.historyShopStats').innerText()).includes('5.0Rd'));
  assert.deepEqual(of('buy').filter(r=>r.relic).map(r=>r.relic),expected.stock);
  assert.deepEqual(of('buy').map(r=>r.cost),[5,5,5,5,5]);
  assert.deepEqual(of('buy').filter(r=>r.relic).map(r=>r.nextPrice),[5,5,6]);
  assert.equal(of('buy')[2].balance,expected.balance-15);
  const upgrade=await p.evaluate(r=>yggHistoryFormat.forCloud(r),of('buy')[3]);
  assert.equal(upgrade.key,'starUpgrade');assert.equal(upgrade.amount,11);
  assert.equal(upgrade.balance,expected.balance-20);
  const investment=await p.evaluate(r=>yggHistoryFormat.forCloud(r),of('buy')[4]);
  assert.equal(investment.key,'starInvestment');assert.equal(investment.amount,2);
  assert.equal(investment.balance,expected.balance-25);
  assert.equal(of('shop')[0].roster[3].factor,undefined);
  assert.deepEqual(of('allocate').map(r=>r.delta),[1,3,-2]);
  assert.equal(of('allocate')[1].funds,of('shop')[0].funds+4);
  assert.deepEqual(fights[0].openingFunds,[0,1]);
  assert.deepEqual(of('boost').map(r=>r.stat),['HP','PP']);
  assert.equal(of('treat')[0].unit.depth,1);
  assert.equal(of('treat')[0].unit.hp,of('treat')[0].unit.maxHP);
  assert.deepEqual(of('hire').map(r=>r.random),[true,false,true]);
  assert.equal(of('shop')[0].hirePrice,2);
  assert.deepEqual(of('hire').map(r=>r.cost),[2,2,2]);
  assert(!of('hire')[2].pending&&of('hire')[2].unit);
  assert.equal(of('hireDecision').length,0);
  assert.equal(of('leave')[0].roster.length,11);
  const joinBonus=of('hire').reduce((n,r)=>n+(r.key==='kyle/'?5:['zeed/','saki/','girl/','carol/','workBot/'].includes(r.key)?3:0),0);
  assert.equal(of('leave')[0].balance,expected.balance-25-2-2-10-6+joinBonus);
  assert.deepEqual(of('leave')[0].relics,['speed',...expected.stock]);
  assert.equal(of('dismiss')[0].unit.member,fights[1].members[2].member);
  assert.equal(fights[2].members[2].member,fights[1].members[3].member);
  assert.equal(of('check')[0].skill,'読心');
  assert.equal(of('eventEnd')[0].options.success,true);
  assert.equal(of('routes').at(-1).level,2);
  assert(fights[2].before.roster.some(m=>m.member===of('hire')[0].unit.member));
  console.log('Loss, retry, survival, damage, store, item prices, hiring past 10 and next stage OK',rows.length,'records');
  const rr=fights.at(-1);
  const other={...rr,id:'a'.repeat(32),runId:'b'.repeat(32),stage:'<b>Other</b>',level:10,ending:'clear'};
  const lost={...structuredClone(rr),schema:'ygg-play-v1',id:'c'.repeat(32),runId:'d'.repeat(32),level:8,result:'loss',ending:'lost'};
  for(const m of [...lost.members,...lost.reinforcements]){
   delete m.friendlyDamage;delete m.selfDamage;m.damage=999;
  }
  await find('.historyTools input[type=file]').setInputFiles([file('own.json',saved),
   file('new.json',{schema:saved.schema,runs:[{id:other.runId,entries:[other]}],training:[]}),
   file('old.json',{schema:'ygg-play-v1',battles:[lost]}),file('bad.json',{foo:0})]);
  await p.waitForFunction(()=>document.querySelector('.historyNotice').textContent.includes('1ファイル'));
  console.log('merge',await find('.historyNotice').innerText());
  assert((await find('.historyNotice').innerText()).includes('重複 5戦'));
  assert((await find('.historyTotal').innerText()).includes('1 / 2'));
  const summary=await find('.historyResults > .historyTable').first().innerText();
  assert.match(summary,/味方へのダメージ/);assert.match(summary,/自傷/);assert.match(summary,/旧集計/);
  assert.match(summary,/カイル.*4\.3\s+0\.5\s+0\.8\s+999\.0/);
  async function imageFrom(selector,level){
   const [file]=await Promise.all([p.waitForEvent('download'),find(selector).click()]);
   assert(file.suggestedFilename().endsWith('-lv'+level+'.png'));
   const png=await fs.promises.readFile(await file.path());
   assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
   assert.equal(png.readUInt32BE(16),1120);
   return png;
  }
  for(const level of [10,8,2]){
   const selector=find('.historyRunPick select');
   const label=await selector.locator('option').allTextContents();
   await selector.selectOption({index:label.findIndex(t=>t.includes('Lv'+level+' '))});
   await imageFrom('.historyRunPick button',String(level).padStart(2,'0'));
  }
  console.log('Selected run images including imported and legacy battles OK');
  assert.equal((await read()).runs.length,1);
  await find('.historyFilters select').nth(2).selectOption('1');
  await find('.historyStage>summary').first().click();
  const detail=await find('.historyStageBody').first().innerText();
  assert(detail.includes('軍資に＋3Rd配分')&&detail.includes('軍資から2Rd引き上げ')&&detail.includes('勧誘')&&detail.includes('ランダム雇用'));
  assert(detail.includes('再挑戦')&&detail.includes('−5Rd')&&detail.includes('11人')&&detail.includes('退店時'));
  await p.setViewportSize({width:390,height:812});
  await p.evaluate(()=>document.querySelectorAll('.historyStageBody details').forEach(el=>el.open=true));
  const spills=await find('.historyPage').evaluate(e=>e.scrollWidth-e.clientWidth);
  assert(spills<3,'Mobile overflow '+spills);
  await find('.historyTools input[type=checkbox]').uncheck();await close();
  await p.evaluate(()=>{mode='rogue';beginRun();document.querySelector('.unitChoice').click();chooseRoute(0);openDeployment();start();for(let i=0;i<3800&&state==='running';i++)tick(.05)});
  await find('#battleHistory').click();
  await find('.historyCount').waitFor();
  assert.equal((await read()).runs.length,1);
  assert.equal(await p.evaluate(()=>run.phase),'result');
  const runSaved=await p.evaluate(()=>JSON.parse(localStorage.getItem(runKey)));
  p.once('dialog',d=>d.accept());
  await find('.historyTools button').last().click();
  await p.waitForFunction(()=>document.querySelector('.historyTools button')?.disabled===true);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem(runKey)).owned),runSaved.owned);
  assert.deepEqual(errors,[]);
  console.log('Run filtering, deduplication, mobile, opt out and clearing OK');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1});
