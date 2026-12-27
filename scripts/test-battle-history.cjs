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
   roster[0].name='SecretPlayerName';
   start();for(let i=0;i<3800&&state==='running';i++)tick(.05);
  });
  await open();
  assert(!(await find('.historyPage').innerText()).includes('自動対戦'));
  const training=(await read()).training;
  assert.equal(training.length,2);
  assert(!JSON.stringify(training).includes('SecretPlayerName'));
  const dev=await b.newPage({offline:true});
  await dev.addInitScript(()=>{window.yggBenchmark=true;window.requestAnimationFrame=()=>0});
  await dev.goto(url);
  const config={input:training.at(-1),repeats:3,compare:'hitDie',seed:10};
  const sim=await dev.evaluate(simulate,config);
  assert.equal(sim.trials.length,3);assert.equal(sim.trials[0].fights.length,2);
  assert.deepEqual(sim,await dev.evaluate(simulate,config));
  await dev.close();await close();
  console.log('v1 migration, training export, deterministic developer-only replay OK');

  // Set up a known campaign, force a loss then change route. Use the game's own settlement.
  const expected=await p.evaluate(()=>{
   mode='rogue';
   run={phase:'starter',level:1,losses:0,sharedFactor:50,owned:[],party:[],relics:[],positions:{},options:[byKey.kyle,byKey.mina,byKey.ham]};
   showRun();document.querySelector('.unitChoice').click();
   gainUnit(byKey.girl);unitCondition(1).givenName='SecretPlayerName';
   gainUnit(byKey.mohawk);gainUnit(byKey.mohawk);
   const routes=run.routes.map(r=>r.ids.map(i=>unitKey(templates[i])));
   for(const turn of [0,1]){
    chooseRoute(turn);openDeployment();
    roster[0].order={kind:'move',x:2,y:3};
    start();
    for(const u of units)if(u.side===turn)u.hp=0;
    if(turn){units[0].dealt=17;units[1].hp=0}
    for(let i=0;i<3800&&state==='running';i++)tick(.05);
    enterRewards();
   }
   const stock=run.shop.stock.slice();
   const balance=run.sharedFactor;
   if(buyRelic('not-for-sale'))throw Error('Invalid sale');
   document.querySelector('[data-shop-key="'+stock[0]+'"]').click();
   return {routes,stock,balance};
  });
  await p.reload();
  await find('#rogueMode').click();
  await find('.shopLayout').waitFor();
  await p.evaluate(()=>{
   showRun();
   const {stock}=run.shop;
   if(buyRelic(stock[0]))throw Error('Duplicate sale');
   buyRelic(stock[1]);buyRelic(stock[2]);
   transferFactor(0,-1);
   const c=unitCondition(0);
   c.hpMissing=10;c.ppMissing=12;c.depth=2;
   recoverBeforeStage(0,'hpMissing');recoverBeforeStage(0,'ppMissing');treatAtShop(0);
   hireAtShop(true);hireAtShop(false);
   dismissUnit(2);
   while(run.owned.length<10)gainUnit(byKey.mohawk);
   showRun();
   document.querySelector('[data-page="hire"]').click();
   document.querySelector('[data-shop-key="randomHire"]').click();
  });
  await find('.dismissDialog button').filter({hasText:'加入を断る'}).click();
  await p.evaluate(()=>{
   rewardDone();
   const ev=run.event;
   rollEventSkill(0,'読心',null,12);
   ev.result={success:true,report:'SecretPlayerName'};
   finishInterlude();
   chooseRoute(2);openDeployment();
   start();
   for(const u of units)if(u.side===1)u.hp=0;
   tick(.05);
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
  assert.deepEqual(of('choice').map(r=>r.choice),[0,1,2]);
  const fights=of('battle');
  assert.deepEqual(fights.map(r=>r.result),['loss','win','win']);
  assert.deepEqual(fights.map(r=>r.attempt),[1,2,1]);
  assert.equal(fights[1].members[0].damage,17);
  assert.equal(fights[1].members[1].status,'down');
  assert.equal(fights[1].members[0].orders,1);
  assert(fights[1].reinforcements.some(m=>m.key==='tony/'));
  assert.equal(of('shop').length,1);assert.deepEqual(of('shop')[0].stock,expected.stock);
  assert.equal(of('leave')[0].afterBattle,fights[1].id);
  assert(of('buy').every(row=>row.afterBattle===fights[1].id));
  assert.equal(await find('.historyShopStats tbody tr').count(),3);
  await find('.historyShopStats>summary').click();
  assert((await find('.historyShopStats').innerText()).includes('6.0Rd'));
  assert.deepEqual(of('buy').map(r=>r.relic),expected.stock);
  assert.deepEqual(of('buy').map(r=>r.cost),[5,5,6]);
  assert.equal(of('buy')[2].balance,expected.balance-16);
  assert.equal(of('transfer').length,1);
  assert.deepEqual(of('boost').map(r=>r.stat),['HP','PP']);
  assert.equal(of('treat')[0].unit.depth,1);
  assert.equal(of('treat')[0].unit.hp,of('treat')[0].unit.maxHP);
  assert.deepEqual(of('hire').map(r=>r.random),[true,false,true]);
  assert(of('hire')[2].pending);assert.equal(of('hireDecision')[0].accepted,false);
  assert.equal(of('leave')[0].balance,expected.balance-16+1-2-10-9);
  assert.deepEqual(of('leave')[0].relics,expected.stock);
  assert.equal(of('dismiss')[0].unit.member,fights[1].members[2].member);
  assert.equal(fights[2].members[2].member,fights[1].members[3].member);
  assert.equal(of('check')[0].skill,'読心');
  assert.equal(of('eventEnd')[0].options.success,true);
  assert.equal(of('routes').at(-1).level,2);
  assert(fights[2].before.roster.some(m=>m.member===of('hire')[0].unit.member));
  console.log('Loss, retry, survival, damage, store, item prices, hiring, refusal and next stage OK',rows.length,'records');
  const rr=fights.at(-1);
  const other={...rr,id:'a'.repeat(32),runId:'b'.repeat(32),stage:'<b>Other</b>',level:10,ending:'clear'};
  const lost={...rr,schema:'ygg-play-v1',id:'c'.repeat(32),runId:'d'.repeat(32),level:8,result:'loss',ending:'lost'};
  await find('.historyTools input[type=file]').setInputFiles([file('own.json',saved),
   file('new.json',{schema:saved.schema,runs:[{id:other.runId,entries:[other]}],training:[]}),
   file('old.json',{schema:'ygg-play-v1',battles:[lost]}),file('bad.json',{foo:0})]);
  await p.waitForFunction(()=>document.querySelector('.historyNotice').textContent.includes('1ファイル'));
  console.log('merge',await find('.historyNotice').innerText());
  assert((await find('.historyNotice').innerText()).includes('重複 5戦'));
  assert((await find('.historyTotal').innerText()).includes('1 / 2'));
  assert.equal((await read()).runs.length,1);
  await find('.historyFilters select').nth(2).selectOption('1');
  await find('.historyStage>summary').first().click();
  const detail=await find('.historyStageBody').first().innerText();
  assert(detail.includes('再挑戦')&&detail.includes('−6Rd')&&detail.includes('辞退')&&detail.includes('退店時'));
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
