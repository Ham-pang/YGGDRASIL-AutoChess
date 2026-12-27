// Usage: node scripts/tier.cjs <output.json> [trials] [parallel pages] [seed]
// The Node process only opens disposable, offline browser contexts. Never use a live player page.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

function createBenchmark() {
  // Use the game's own rules for route generation, settlement, pricing, hiring, rest and combat.
  // Disable presentation, discovery and saves in this disposable page.
  mode = 'rogue';
  const noop = () => {};
  refresh = log = storeRun = recordDefeat = discover = showRun = noop;
  sound.play = sound.scene = noop;
  let outcome, battles = 0;
  const settle = afterBattle;
  afterBattle = result => {
    outcome = result;
    if (run.benchmarkCampaign) settle(result);
  };
  function seed(n) {
    rng = () => {
      n = (n + 0x6D2B79F5) | 0;
      let t = Math.imul(n ^ n >>> 15, 1 | n);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const list = indices.filter(i => ['pc','generic'].includes(unitCategory(templates[i])) && !templates[i].companionOnly);
  const symbols = templates.map(t => t.weapon || t.type);
  const tanks = new Set(['ham','hamcel','zeed','aaron','jill','workBot','luster','roland','kuro']);
  const front = u => tanks.has(u.type) || u.range <= 1;
  // Keep placement constant between the two item trials, including AI Navigation.
  const middle = u => u.range <= 3 && !(run.benchmarkCampaign && owns('nav'));
  const distanceRank = u => front(u) ? 0 : middle(u) ? 1 : 2;
  const tests = {
    nav: ['kyle','flamer','officer','enforcer','courier','marina','meta','saki','hakurato','girl'],
    ability: ['mina','tact','cherry','ia','sisterDiary','totori','seer','kagami','ushiro','pj','badassElectroRat','electroRat','meika','taroman'],
    unagi: ['viznar','salt','kuro'],
    drug: ['ham'],
    cursedFace: ['soboro'],
    speed: ['hayato','jiro','tomi','workBot'],
    ydf: ['blaster','ydf','nightstick'],
    raider: ['zeed','mohawk','clap'],
    wallMaster: ['ippon'],
    hitDie: ['snowGolem','aaron','carol']
  };
  function testKey(id) {
    return Object.keys(tests).find(k => tests[k].includes(symbols[id])) ||
      (front(templates[id]) ? 'melee' : templates[id].range >= 6 ? 'ranged' : 'speed');
  }
  const named = id => ({key:symbols[id], name:templates[id].name, relic:testKey(id), starter:pcs.includes(id)});
  const stat = templates.map(t => derive(t));
  function prepare() {
    nextId = 1;
    prepareRoster();
    const placed = [];
    for (const u of roster.filter(u => u.side === 0).sort((a,b)=>distanceRank(a)-distanceRank(b))) {
      const rank = distanceRank(u);
      const y = [2,3.6,.5,5,1.25][placed.length];
      const p = activeFloor() ? positionOnDeck(0,placed,0,rank) :
        y===undefined ? openPosition(0,placed) : {x:[3.2,2,1][rank],y};
      Object.assign(u,p);
      placed.push(u);
    }
    outcome = undefined;
    start();
    if (state !== 'running') throw Error($('result').textContent);
    for (let i=0; i<3800 && state==='running'; i++) tick(.05);
    if (outcome === undefined) throw Error('Unfinished fight at stage '+run.level);
    battles++;
    return outcome === 0;
  }
  const fresh = () => ({phase:'prep',level:1,losses:0,sharedFactor:0,owned:[],party:[],positions:{},conditions:{},relics:[],relicPurchases:0,teamTactic:'auto',benchmarkCampaign:true});
  // Rank offered items by the party actually in the field. There is only one trigger per battle for Magtough.
  function priority(k) {
    const team = run.party.map(i => templates[run.owned[i]]);
    const count = fn => team.filter(fn).length;
    const guns = count(u => u.range >= 6 || (owns('nav') && u.range === 3));
    const melee = count(u=>u.range===1);
    const skills = count(u=>testKey(byKey[u.weapon || u.type])==='ability');
    const nav = count(u=>u.range===3);
    const score = {speed:9,hitDie:10,evadeDie:10,hit:8,evade:8,hp:7,max:8,pp:5,revive:6,
      rage:2,scout:5,free:6,ydf:6,raider:6,melee:1+melee*2,ranged:1+guns*2,
      ability:1+skills*2,nav:1+nav*3,drug:count(u=>u.type==='ham')?4:0,box:3,luck:1};
    return score[k] || 0;
  }
  function chooseTeam(anchor) {
    const value = slot => {
      const id=run.owned[slot], u=templates[id], {hp,maxHP,pp,maxPP}=nextDeployment(slot);
      const support = isApostle(u) && run.owned.includes(byKey.kyle) && u.type==='apostle' ? 1 : 0;
      return (slot===anchor ? 10 : 0) + Number(isPC(id)) + support + hp/maxHP + .35*(maxPP ? pp/maxPP : 1);
    };
    run.party = fitParty(run.owned.map((_,i)=>i).sort((a,b)=>value(b)-value(a)));
  }
  function bank() {
    run.owned.forEach((id,i)=>{
      const amount=unitCondition(i).factor;
      if(amount>0)transferFactor(i,-amount);
    });
  }
  function shop(anchor, reserve) {
    run.phase='shop';
    delete run.shop;
    prepareRunEconomy();
    bank();
    const hire=()=>run.sharedFactor>=hireRules.price+reserve && hireAtShop(true);
    while (partyStars()<partyStarLimit() && hire()) {}
    chooseTeam(anchor);
    const stock=run.shop.stock.slice().sort((a,b)=>priority(b)-priority(a));
    for(const k of stock) {
      if(priority(k)<4 || run.sharedFactor<reserve+relicPrice()) continue;
      buyRelic(k);
    }
    if(run.owned.length<7 && run.level>=5) hire();
    chooseTeam(anchor);
    for(const slot of run.party){
      for(const key of ['hpMissing','ppMissing']){
        const d=nextDeployment(slot), need = key==='hpMissing' ? d.maxHP*.3 : d.maxPP*.6;
        while (run.sharedFactor>reserve && d.c[key]>need) recoverBeforeStage(slot,key);
      }
    }
    for(let j=0; j<2; j++)for(const slot of run.party){
      if(run.sharedFactor>reserve && holdsFactors(ownedUnit(slot)))transferFactor(slot,1);
    }
    delete run.shop;
  }
  function threat(stage) {
    return stage.ids.reduce((total,i)=> total + (isPC(i)?3:1) + stat[i].hp/40,0);
  }
  // There are two chances at each stage. A draw does not consume a life; bound consecutive timeouts.
  function fight(level, n, anchor) {
    run.level=level; run.losses=0; run.won=false;
    seed(n+level*39971);
    const routes=encounterOptions(level);
    if(level!==10)routes.sort((a,b)=>threat(a)-threat(b));
    for(let attempt=0; attempt<6 && run.losses<2; attempt++) {
      seed(n+level*51803+attempt*811);
      run.phase='prep';
      run.stage=clone(routes[run.losses]);
      chooseTeam(anchor);
      if(prepare())return true;
    }
    return false;
  }
  function opening(id,n) {
    run=fresh();
    gainUnit(id);
    for(let level=1; level<=3; level++){
      if(!fight(level,n,0)) return level-1;
      seed(n+level*78979);
      shop(0,level===3?hireRules.price:0);
    }
    return 3;
  }
  function midgame(base,id,n) {
    run=clone(base);
    run.sharedFactor-=hireRules.price;
    let anchor=gainUnit(id);
    if(anchor<0 || run.sharedFactor<0)throw Error('Invalid camp');
    const member=unitCondition(anchor);
    let last=3;
    for (let level=4; level<=10; level++){
      if(!fight(level,n,anchor))break;
      last=level;
      if(level===10) break;
      // Lost units compact the roster. Follow the original member, including duplicate generics.
      anchor=run.owned.findIndex((_,slot)=>unitCondition(slot)===member);
      seed(n+level*78979);
      shop(anchor,0);
    }
    return [last,run.relicPurchases,run.relics,run.stage.name];
  }
  // Use the same star limit in both trials. Change only the item being tested.
  function paired(id, scene, n) {
    const {level,stage,peers,stock}=scene;
    const key=testKey(id), party=[id,...peers.filter(i=>i!==id)];
    const core=stock.filter(k=>k!==key).slice(0,level===10?5:3);
    const test=withItem=>{
      run=fresh();
      run.benchmarkCampaign=false;
      run.level=level;run.stage=clone(stage);
      run.relics=withItem?core.concat(key):core.slice();
      seed(n);
      party.forEach(i=>gainUnit(i));
      return Number(prepare());
    };
    return [test(false),test(true)];
  }
  function scene(n, j) {
    seed(n+2011);
    const level=[8,9,10,10][j%4];
    const stage=pick(encounterOptions(level));
    const peers=[...sample(pcs,5),...sample(basics,2)];
    const stock=sample(['hit','evade','max','hitDie','evadeDie','speed','revive','hp','pp'],6);
    return {level,stage,peers,stock};
  }
  return {version:gameVersion,units:list.map(named),relicNames:Object.fromEntries(Object.entries(relicBook).map(([k,v])=>[k,v[0]])),
    play(j,seed0){
      battles=0;
      const n=seed0+15485863*j;
      seed(n);
      const starters=sample(pcs,pcs.length);
      const opened=new Map(), camps=[];
      for(const id of starters){
        const level=opening(id,n);
        opened.set(id,level);
        if(level===3 && run.sharedFactor>=hireRules.price)camps.push(clone(run));
      }
      const route=scene(n,j);
      const rows=list.map(id=>{
        let base=camps.find(c=>!isPC(id)||!c.owned.includes(id));
        // Repeat the opening with fresh drops if every eligible camp already owns this PC.
        for(let k=1; !base && k<=100; k++){
          const first=starters[k%starters.length];
          if(first!==id && opening(first,n+k*211)===3 && run.sharedFactor>=hireRules.price && !run.owned.includes(id))base=clone(run);
        }
        if(!base)throw Error('No matching camp');
        const [last,buys,items,stage]=midgame(base,id,n);
        const [off,on]=paired(id,route,n+3719);
        return [opened.get(id)??null,last,buys,off,on,items,stage];
      });
      return {j,battles,level:route.level,stage:route.stage.name,rows};
    }};
}

async function main(){
  const [file, trials='100', threads='2', initial='22501']=process.argv.slice(2);
  const count=Number(trials), jobs=Number(threads), seed=Number(initial);
  if(!file || !Number.isInteger(count)||count<1||count>5000||!Number.isInteger(jobs)||jobs<1||jobs>8||!Number.isSafeInteger(seed)) {
    throw Error('Usage: node scripts/tier.cjs <new.json> [1..5000] [1..8] [seed]');
  }
  if(fs.existsSync(file))throw Error('Choose a new output path');
  const url=pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true,
    args:['--disable-gpu','--disable-renderer-backgrounding','--disk-cache-size=2000000']});
  const start=Date.now();
  let next=0, done=0, battles=0, meta;
  const rows=[];
  try{
    await Promise.all(Array.from({length:Math.min(jobs,count)}, async()=>{
      const p=await browser.newPage({offline:true});
      p.on('pageerror',err=>console.error(err.message));
      await p.addInitScript(()=>{window.yggBenchmark=true;window.requestAnimationFrame=()=>0;});
      await p.goto(url);
      const lab=await p.evaluateHandle(createBenchmark);
      meta=await lab.evaluate(({version,units,relicNames})=>({version,units,relicNames}));
      while(next<count){
        const j=next++;
        const result=await lab.evaluate((api,args)=>api.play(...args),[j,seed]);
        rows[j]=result;
        battles+=result.battles;
        if(++done%10===0 || done===count)console.log(done+'/'+count,battles+' battles',Math.round((Date.now()-start)/1000)+'s');
      }
    }));
  }finally{await browser.close()}
  fs.writeFileSync(file,JSON.stringify({schema:'ygg-campaign-v1',...meta,seed,count,battles,
    columns:['earlyCleared','lastCleared','purchases','without','with','relics','lastStage'],rows}),{flag:'wx'});
}
main().catch(err=>{console.error(err);process.exitCode=1});

