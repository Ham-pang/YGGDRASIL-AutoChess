'use strict';
// Uses only synthetic runs, an in-memory database and an intercepted browser context.
const {DatabaseSync}=require('node:sqlite');
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base='https://ham-pang.github.io',endpoint='https://ygg-autochess-stats.ygg-autochess.workers.dev/v1/plays';
const root=path.resolve(__dirname,'../..');
async function main(){
 const worker=(await import('./worker.mjs')).default;
 const db=new DatabaseSync(':memory:');
 db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
 const env={
  SUBMISSIONS:{limit:async()=>({success:true})},
  DB:{prepare:sql=>({bind:(...v)=>()=>db.prepare(sql).run(...v)}),
      batch:async stmts=>{db.exec('BEGIN');try{for(const run of stmts)run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}
 };
 const get=sql=>db.prepare(sql).get();
 function send(rows,origin=base,method='POST'){
  const body=method==='POST'?JSON.stringify(rows):undefined;
  return worker.fetch(new Request(endpoint,{method,body,headers:{origin,'Content-Type':'application/json',
   'Content-Length':String(Buffer.byteLength(body||''))}}),env);
 }
 assert.equal((await send([],'https://unrelated.example')).status,403);
 assert.equal((await send([],base,'GET')).status,405);
 assert.equal((await send([],base,'OPTIONS')).status,204);
 assert.equal((await send([{mode:'training'}])).status,400);
 assert.equal((await send(['x'.repeat(200*1024)])).status,413);
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true,args:['--disable-gpu']});
 try{
  const p=await b.newPage({viewport:{width:1300,height:800},serviceWorkers:'block'});
  const errors=[],sent=[];
  p.on('pageerror',e=>errors.push(e.stack));
  p.setDefaultTimeout(9500);
  await p.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.href===endpoint){
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:Object.fromEntries((await send([],base,'OPTIONS')).headers)});
    const body=request.postDataJSON();
    sent.push(body);
    // Simulate a lost response after the database has already committed.
    const res=await send(body);
    if(sent.length===1)return route.abort();
    return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers)});
   }
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(url.origin===base&&file.startsWith(root+path.sep)&&fs.existsSync(file))return route.fulfill({path:file});
   return route.abort();
  });
  const history=async()=>{await p.evaluate(()=>battleHistory.open());await p.locator('.historyCloud').waitFor()};
  const close=()=>p.locator('#guideClose').click();
  const opt=p.locator('.historyCloud input');
  const queue=()=>p.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('ygg.history');
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,q=db.transaction('outbox').objectStore('outbox').count();
    q.onsuccess=()=>{db.close();resolve(q.result)};
   };
  }));
  await p.goto(base+'/index.html');
  await history();
  assert(await opt.isChecked());
  assert.equal(await p.locator('.historyCloud details').count(),0);
  await p.setViewportSize({width:375,height:780});
  assert(await p.locator('.historyCloud').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.setViewportSize({width:1300,height:800});
  await close();
  // Training still has a local result, even with automatic uploads enabled.
  await p.evaluate(()=>{
   trainingMode();start();
   for(const u of units)if(u.side===1)u.hp=0;
   for(let i=0;i<200&&state==='running';i++)tick(.05);
  });
  await history();
  assert.match(await p.locator('.historyCount').textContent(),/端末 1戦/);
  assert.equal(await queue(),0);
  assert.equal(sent.length,0);
  await close();
  const id=await p.evaluate(()=>{
   mode='rogue';beginRun();run.sharedFactor=25;run.options[0]=byKey.hamcel;showRun();
   document.querySelector('.unitChoice').click();
   unitCondition(0).givenName='DO_NOT_COLLECT';
   const regular=1;run.routes[regular].shopKind='niji';
   run.routes[regular].terrain='duchamp';chooseRoute(regular);allocateFunds(4);allocateFunds(-2);openDeployment();start();
   const hero=units[0];
   if(hero.haloFunds!==1)throw Error('Expected a single hero reserve');
   hero.hp--;applyRecoveryB(hero,'hp');
   hero.pp--;applyRecoveryB(hero,'pp');
   spendBurst(hero,3,'reviveBurstRd');
   gainBattleFunds(hero,1,'test');
   Object.assign(units[0],{dealt:42,friendlyDamage:7,selfDamage:3});
   for(const u of units)if(u.side===1)u.hp=0;
   for(let i=0;i<200&&state==='running';i++)tick(.05);
   enterRewards();
   buyRelic(run.shop.stock[0]);hireAtShop(true);
   rewardDone();run.event.result={success:true,report:'DO_NOT_COLLECT'};finishInterlude();
   return run.historyId;
  });
  await history();
  assert((await queue())>0);
  await p.waitForFunction(()=>document.querySelector('.historyCloud').textContent.includes('再試行'));
  const first=sent[0];
  assert.equal(get('select count(*) n from plays').n,first.length);
  await p.reload();await history();
  assert(await opt.isChecked());
  await p.waitForFunction(()=>document.querySelector('.historyCloud [role=status]').textContent==='送信済み');
  assert.equal(await queue(),0);
  assert.equal(sent.length,2);
  assert.deepEqual(first,sent[1]);
  assert(first.every(row=>row.mode==='rogue'&&row.runId===id&&row.at%86400000===0));
  assert(!JSON.stringify(first).match(/DO_NOT_COLLECT|historyGrant|_grant/));
  assert.equal(get('select count(*) n from plays').n,first.length);
  const stored=db.prepare('select payload from plays').all().map(x=>JSON.parse(x.payload)).sort((a,b)=>a.seq-b.seq);
  assert.deepEqual(stored,first.sort((a,b)=>a.seq-b.seq));
  for(const kind of ['starter','pick','routes','choice','battle','shop','buy','hire','leave','event','eventEnd'])assert(stored.some(e=>e.kind===kind),kind);
  assert.equal(stored.at(-1).level,2);
  assert.equal(get('select wins from stage_stats').wins,1);
  const battle=stored.find(r=>r.kind==='battle'),actor=battle.members[0];
  const moves=stored.filter(r=>r.kind==='allocate');
  assert.deepEqual(moves.map(r=>[r.delta,r.balance,r.funds]),[[4,21,4],[-2,23,2]]);
  assert.deepEqual([battle.before.funds,battle.after.funds,battle.before.balance],[2,0,23]);
  assert.deepEqual([battle.openingFunds,battle.closingFunds],[[2,1],[-3,1]]);
  assert.deepEqual([actor.haloFunds,actor.haloFundsEnd,actor.hpBurstRd,actor.ppBurstRd,actor.reviveBurstRd,actor.burstDebt,actor.earnedRd],[1,0,2,2,3,4,1]);
  const stats=()=>db.prepare(fs.readFileSync(path.join(__dirname,'funds.sql'),'utf8')).all().map(x=>({...x}));
  const [blue,red]=stats();
  assert.deepEqual(blue,{version:battle.version,level:1,team:'blue',allocated:4,withdrawn:2,budget_spent:7,battles:1,opening:2,earned:1,hp:2,pp:2,revive:3,halo_used:1,borrowed:4,closing:-3});
  assert.equal(red.team,'red');assert.equal(red.opening,1);assert.equal(red.closing,1);
  for(const patch of [{delta:-99},{delta:0},{funds:-1},{delta:0.1},{balance:'bad'}]){
   assert.equal((await send([{...moves[1],...patch}])).status,400);
  }
  for(const patch of [{openingFunds:[1]},{closingFunds:[-6,0]},{openingFunds:[2,'bad']}]){
   assert.equal((await send([{...battle,...patch}])).status,400);
  }
  const corrupt=structuredClone(battle);corrupt.members[0].ppBurstRd='bad';
  assert.equal((await send([corrupt])).status,400);
  assert.deepEqual([actor.damage,actor.friendlyDamage,actor.selfDamage],[42,7,3]);
  for(const u of [...battle.members,...battle.reinforcements])assert(u.friendlyDamage>=0&&u.selfDamage>=0);
  const statue=battle.reinforcements.find(m=>m.side===2);
  assert.equal(statue?.key,'goldHam/');
  const invasion=structuredClone(battle);
  invasion.terrain='sumaHome';
  invasion.reinforcements.find(m=>m.side===2).key='suma/';
  assert.equal((await send([invasion])).status,204);
  assert.equal((await send([{...invasion,terrain:'duchamp'}])).status,400);
  assert.equal((await send([{...battle,terrain:'sumaHome'}])).status,400);
  assert.equal((await send([{...invasion,members:[...invasion.members,{...statue,key:'suma/'}]}])).status,400);
  for(const patch of [{key:actor.key},{side:3}]){
   const bad=structuredClone(battle);
   Object.assign(bad.reinforcements.find(m=>m.side===2),patch);
   assert.equal((await send([bad])).status,400);
  }
  assert.equal((await send([{...battle,terrain:'roof'}])).status,400);
  assert.equal((await send([{...battle,members:[...battle.members,statue]}])).status,400);
  const malformed=structuredClone(battle);malformed.members[0].selfDamage=-1;
  assert.equal((await send([malformed])).status,400);
  const old=structuredClone(battle);old.id='a'.repeat(32);
  delete old.openingFunds;delete old.closingFunds;delete old.before.funds;delete old.after.funds;
  for(const m of [...old.members,...old.reinforcements]){
   for(const k of ['hpBurstRd','ppBurstRd','reviveBurstRd','earnedRd','burstDebt','haloFunds','haloFundsEnd'])delete m[k];
   delete m.friendlyDamage;delete m.selfDamage;m.damage=999;
  }
  assert.equal((await send([old])).status,204);
  assert.deepEqual(stats(),[blue,red]);
  // Reapplying schema.sql must update views without changing stored plays.
  db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
  assert.equal(get('select count(*) n from plays').n,first.length+1);
  const summary=db.prepare('select * from unit_stats where unit=?').get(actor.key);
  assert.deepEqual([summary.deployed,summary.classified,summary.damage,summary.friendly_damage,summary.self_damage,summary.legacy_damage],[2,1,42,7,3,999]);
  assert.equal(get('select sum(offers) n from relic_stats').n,3);
  assert.equal(get('select sum(purchases) n from relic_stats').n,1);
  assert.equal((await send([first[0],{mode:'training'}])).status,400);
  const uploaded={schema:'ygg-play-v2',runs:[{id,entries:stored}],training:[]};
  await p.locator('.historyTools input[type=file]').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(uploaded))});
  await p.waitForFunction(()=>document.querySelector('.historyNotice').textContent.includes('重複 1戦'));
  await close();
  await p.evaluate(()=>{mode='rogue';beginRun()});
  await history();assert.equal(await queue(),1);
  await opt.uncheck();assert.equal(await queue(),0);
  await p.reload();await history();
  assert(!await opt.isChecked());
  await close();
  await p.evaluate(()=>{mode='rogue';beginRun()});
  await history();assert.equal(await queue(),0);
  await opt.check();await close();
  await p.evaluate(()=>document.querySelector('.unitChoice').click());
  await history();assert.equal(await queue(),0);
  await p.locator('.historyTools input[type=checkbox]').uncheck();
  assert(!await opt.isChecked());assert(await opt.isDisabled());
  await p.reload();await history();
  assert(!await opt.isChecked());assert(await opt.isDisabled());
  // Previous releases removed the switch value on opt-out, leaving a stale grant in the save.
  await p.evaluate(()=>{
   localStorage.setItem('ygg.history.enabled','on');
   localStorage.removeItem('ygg.history.consent.v1');
   const save=JSON.parse(localStorage.getItem(runKey));
   save.historyGrant='a'.repeat(32);
   localStorage.setItem(runKey,JSON.stringify(save));
  });
  await p.reload();await history();
  assert(!await opt.isChecked());assert(await opt.isEnabled());
  assert.equal(sent.length,2);
  assert.deepEqual(errors,[]);
  console.log('Default on, runs only, persistent opt-out, reload/retry, dedup, export/import, CORS, D1 statistics OK:',stored.length,'entries');
 }finally{await b.close();db.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
