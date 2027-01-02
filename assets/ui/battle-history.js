'use strict';

// A journey is an ordered list of observations, never the save object or player-supplied text.
const battleHistory=(()=>{
 const {schema,isId,valid,hasDamageBreakdown}=yggHistoryFormat,legacy='ygg-play-v1',option='ygg.history.enabled';
 const modes={rogue:'ローグライク',training:'トレーニング'};
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 const round=n=>Math.round(n*100)/100;
 const memory=new Map(),uncommitted=new Map();
 let pending, db, warning='', writes=Promise.resolve();
 let enabled=true;
 try{enabled=localStorage.getItem(option)!=='off'}catch{}
 const cloud=createCloudHistory(access,()=>enabled,id);
 function enroll(){
  const permission=cloud.grant();
  if(permission)run.historyGrant=permission;
 }

 function access(action){
  return new Promise((resolve,reject)=>{
   function transact(){
    try{
     if(typeof action==='function'){
      const tx=db.transaction('outbox','readwrite');
      const request=action(tx.objectStore('outbox'));
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error);
      return;
     }
     const tx=db.transaction(['battles','steps','outbox'],action==='read'?'readonly':'readwrite');
     const battles=tx.objectStore('battles'),steps=tx.objectStore('steps');
     if(action==='read'){
      const a=battles.getAll(),b=steps.getAll();
      tx.oncomplete=()=>resolve(a.result.filter(r=>r.mode!=='auto').map(upgrade).concat(b.result));
     }else{
      const outbox=tx.objectStore('outbox');
      if(action==='clear'){battles.clear();steps.clear();outbox.clear()}
      else for(const {_grant,...r} of action){
       (r.kind==='battle'?battles:steps).put(r);
       cloud.enqueue(outbox,r,_grant);
      }
      tx.oncomplete=()=>resolve();
     }
     tx.onabort=()=>reject(tx.error);
    }catch(e){reject(e)}
   }
   if(db)return transact();
   const open=indexedDB.open('ygg.history',3);
   open.onupgradeneeded=()=>{
    for(const store of ['battles','steps','outbox'])if(!open.result.objectStoreNames.contains(store))open.result.createObjectStore(store,{keyPath:'id'});
   };
   open.onblocked=()=>reject(Error('blocked'));
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    db=open.result;
    db.onversionchange=()=>{db.close();db=null};
    transact();
   };
  });
 }
 // A quick reload may interrupt several consecutive commits (e.g. buy, leave, next event).
 const recoveryKey='ygg.history.pending';
 function journal(){
  try{
   if(uncommitted.size)localStorage.setItem(recoveryKey,JSON.stringify([...uncommitted.values()]));
   else localStorage.removeItem(recoveryKey);
  }catch{}
 }
 function save(rows,recovering=false){
  if(!recovering&&rows[0].mode==='rogue'&&run.historyGrant&&run.historyGrant===cloud.grant()){
   rows=rows.map(r=>({...r,_grant:run.historyGrant}));
  }
  for(const r of rows)uncommitted.set(r.id,r);
  journal();
  writes=writes.then(()=>access(rows)).then(()=>{
   if(rows.some(r=>r._grant))cloud.schedule();
  }).catch(()=>{
   for(const {_grant,...row} of rows)memory.set(row.id,row);
   warning='端末に保存できなかった戦績は、この画面を閉じる前に出力してください。';
  }).finally(()=>{
   for(const row of rows)uncommitted.delete(row.id);
   journal();
  });
 }
 async function localRows(){
  await writes;
  try{return (await access('read')).concat([...memory.values()])}
  catch{warning='端末の戦績を読み込めません。現在のタブで記録した分だけ表示します。';return [...memory.values()]}
 }
 function active(){return enabled&&!window.yggBenchmark&&mode==='rogue'&&!!run}
 function prepareRun(){
  if(!active())return;
  run.historyId??=id();
  run.historySeq??=0;
  run.historyMembers??=0;
 }
 function entry(kind){
  prepareRun();
  const campaign=mode==='rogue';
  return {schema,id:id(),kind,mode,version:gameVersion,at:Date.now(),level:campaign?run.level:0,
   runId:campaign?run.historyId:null,seq:campaign?++run.historySeq:0};
 }
 const key=i=>unitKey(templates[i]);
 function identity(slot){
  // Slot numbers change on dismissal. Conditions move with their owner, including duplicates.
  const c=unitCondition(slot);
  c.historyMember??=++run.historyMembers;
  return {slot,member:c.historyMember,key:key(run.owned[slot])};
 }
 function profile(slot){
  const {hp,pp,maxHP,maxPP,rage,c}=nextDeployment(slot);
  return {...identity(slot),hp,pp,maxHP,maxPP,rage,depth:c.depth,deployed:run.party.includes(slot)};
 }
 function camp(){
  return {balance:run.sharedFactor,funds:run.funds??0,relics:run.relics.slice(),roster:run.owned.map((_,i)=>profile(i))};
 }
 function route(s){
  return {name:s.name,terrain:terrainKey(s.terrain),shape:s.shape,shopKind:s.shopKind,enemyRelics:(s.enemyRelics??[]).slice(),enemies:s.ids.map(key),
   reinforcement:s.reinforcement||null,extra:Array.from({length:reinforcementCount(s)},()=>key(reinforcementId(s)))};
 }
 function step(kind,details={},slot){
  if(!active())return;
  const row=entry(kind);
  Object.assign(row,{phase:run.phase,balance:run.sharedFactor,funds:run.funds??0},details);
  if(run.phase==='shop'||run.phase==='event')row.afterBattle=run.historyBattle;
  if(Number.isInteger(slot)&&slot>=0&&run.owned[slot]!=null)row.unit=profile(slot);
  save([row]);
 }
 function screen(){
  if(!active())return;
  prepareRun();
  const tag=[run.level,run.losses,run.phase].join('/');
  if(run.historyScreen===tag)return;
  run.historyScreen=tag;
  switch(run.phase){
   case 'starter': step('starter',{options:run.options.map(key)});break;
   case 'route':
    delete run.historyRoute;
    step('routes',{attempt:run.losses+1,options:run.routes.map(route),...camp()});
    break;
   case 'prep':
    if(run.routes?.includes(run.stage))run.historyRoute=run.routes.indexOf(run.stage);
    step('choice',{attempt:run.losses+1,choice:run.historyRoute,stage:route(run.stage),...camp()});
    break;
   case 'shop':{
    const pool=shopCandidates();
    step('shop',{...camp(),stock:run.shop.stock.slice(),shopKind:run.stage?.shopKind,price:isNiji()?relicPrice():null,purchases:run.relicPurchases,
     pickup:pool.pickup.flat().map(key),available:pool.all.flat().map(key),hirePrice:hireRules.price,treatPrice:treatmentPrice(),boostPrice:1});
    break;
   }
   case 'event':step('event',{event:run.event.id,...camp()});break;
  }
 }
 function checkpoint(kind,details){
  if(!active())return;
  prepareRun();
  step(kind,{...details,...camp()});
 }
 function eventResult(ev,ambush){
  if(!active()||!ev)return;
  // Reports, dialogue and custom character names never leave the save.
  const result=ev.result||{},options={};
  for(const k of ['choice','part','action','skill','method','target','contact','ending','passed','found','helping','relic','success','refused','outcome','ignored']){
   const value=result[k]??ev[k];
   if(['boolean','string','number'].includes(typeof value))options[k]=value;
  }
  checkpoint('eventEnd',{event:ev.id,options,ambush,cost:result.cost});
 }
 function describeMember(u){
  return {key:unitKey(u),side:u.side,id:u.id,x:round(u.x),y:round(u.y),tactic:tacticOf(u),
   orders:Number(['move','focus'].includes(u.order?.kind)),hp:u.hp,pp:u.pp,
   haloFunds:u.haloFunds,rage:u.rageNow,depth:u.depth,stats:{...u.s},params:u.p.slice(),attack:u.atk.slice(),unlimitedPP:u.pp===Infinity};
 }
 // Only retain the editable properties needed to rerun the opening in the developer tools.
 function trainingSlot(u){
  const {id,side,x,y,tactic,p,atk,range,normal,skill,power,cost,every,srange,rage,order}=u;
  const command=order?.kind==='focus'?{kind:'focus',id:order.id}:order?.kind==='move'?{kind:'move',x:order.x,y:order.y}:undefined;
  return {key:unitKey(u),id,side,x,y,tactic,p,atk,range,normal,skill,power,cost,every,srange,rage,order:command};
 }
 function begin(){
  pending=null;
  if(!enabled||window.yggBenchmark)return;
  const campaign=mode==='rogue',members=units.slice();
  const record={...entry('battle'),attempt:campaign?run.losses+1:1,
   stage:campaign?run.stage.name:'',terrain:currentTerrain(),settings:settings(),plan:teamTactic(),
   balance:campaign?run.sharedFactor:0,purchases:campaign?run.relicPurchases:0,openingFunds:battleFunds.slice(),
   relics:[...activeRelics()],events:campaign?[...(run.seenEvents||[])]:[],
   members:members.map(u=>({...describeMember(u),...(campaign&&Number.isInteger(u.slot)?identity(u.slot):{})})),
   reinforcements:[]};
  if(campaign){
   run.historyBattle=record.id;
   record.before=camp();
   record.choice=run.historyRoute;
   record.options=(run.routes||[]).map(route);
  }else record.formation=clone(roster.map(trainingSlot));
  pending={record,members,extras:[]};
 }
 function join(u){
  if(!pending||state!=='running')return;
  pending.extras.push(u);
  pending.record.reinforcements.push({...describeMember(u),joined:round(time)});
 }
 function command(u){
  if(!pending)return;
  const i=pending.members.indexOf(u);
  if(i>=0)pending.record.members[i].orders++;
 }
 function finish(winner){
  if(!pending)return;
  const {record,members,extras}=pending;
  pending=null;
  // v2 の reward.level はステージ分の獲得Rd。ステージ番号は record.level に残す。
  const pay=mode==='rogue'&&winner===0?run.clearPay:null;
  Object.assign(record,{seconds:round(time),result:winner===0?'win':winner===null?'draw':'loss',
   triggered:[...spentRelics],ending:mode==='rogue'?runEnding():null,
   closingFunds:battleFunds.slice(),reward:pay?{level:pay.base??pay.level,...(pay.loot?{loot:pay.loot}:{}),...(pay.lootRd?{lootRd:pay.lootRd}:{})}:null});
  if(mode==='rogue'){
   record.after=camp();
   if(winner===0&&run.requestResults?.length)record.requestResults=run.requestResults;
  }
  const end=(m,u)=>Object.assign(m,{
   hpEnd:Math.max(0,u.hp),ppEnd:u.pp,rageEnd:u.rageNow,burstDebt:u.burstDebt,haloFundsEnd:u.haloFunds,
   hpBurstRd:u.hpBurstRd,ppBurstRd:u.ppBurstRd,reviveBurstRd:u.reviveBurstRd,earnedRd:u.earnedRd,
   status:u.faint?'faint':u.hp<=0?'down':units.includes(u)?'alive':'gone',
   damage:round(u.damageBeforeTransformation??u.dealt??0),friendlyDamage:round(u.friendlyDamage),selfDamage:round(u.selfDamage),
   healing:round(u.healed||0),actions:u.actions,finalTactic:u.tactic,
   ...(u.transformed?{transformedDamage:round(u.dealt-u.damageBeforeTransformation)}:{})
  });
  members.forEach((u,i)=>end(record.members[i],u));
  extras.forEach((u,i)=>end(record.reinforcements[i],u));
  save([record]);
 }
 const upgrade=r=>r.schema===legacy?{...r,kind:'battle',schema}:r;
 function groupRuns(rows){
  const runs=new Map();
  for(const row of rows){
   if(row.mode!=='rogue')continue;
   if(!runs.has(row.runId))runs.set(row.runId,{id:row.runId,entries:[]});
   runs.get(row.runId).entries.push(row);
  }
  for(const r of runs.values())r.entries.sort((a,b)=>(a.seq??0)-(b.seq??0)||a.at-b.at);
  return [...runs.values()].sort((a,b)=>b.entries.at(-1).at-a.entries.at(-1).at);
 }
 function unpack(data){
  let rows;
  if(data?.schema===legacy&&Array.isArray(data.battles)){
   rows=data.battles.filter(r=>r.mode!=='auto').map(upgrade);
  }else if(data?.schema===schema&&Array.isArray(data.runs)&&Array.isArray(data.training)){
   if(!data.training.every(r=>r.mode==='training'))throw Error('mode');
   rows=data.training.concat(data.runs.flatMap(r=>{
    if(!isId(r.id)||!Array.isArray(r.entries)||!r.entries.every(e=>e.mode==='rogue'&&e.runId===r.id))throw Error('run');
    return r.entries;
   }));
  }else throw Error('format');
  if(!rows.every(valid))throw Error('record');
  return rows;
 }
 function download(rows){
  const data={schema,runs:groupRuns(rows),training:rows.filter(r=>r.mode==='training').sort((a,b)=>a.at-b.at)};
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
  downloadFile(blob,'ygg-plays-'+new Date().toISOString().slice(0,10)+'-'+data.runs.length+'runs.json');
 }
 function downloadFile(blob,name){
  const a=node('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 async function saveImage(event,read){
  const control=event.currentTarget;
  control.disabled=true;
  try{
   const entries=await read();
   if(!entries?.length){alert('このランの戦績が端末にありません。');return}
   const {blob,name}=await runImage(entries,unitNames(),relicName,resultName);
   downloadFile(blob,name);
  }catch(error){
   console.error(error);
   alert('戦績画像を保存できませんでした。戦績画面からもう一度お試しください。');
  }finally{control.disabled=false}
 }
 function offerRunImage(grid,runId){
  if(!enabled||!runId||window.yggBenchmark)return;
  const save=choice(ui.icon('download'),'戦績を画像保存','このランの全戦績をPNGで保存',
   e=>saveImage(e,async()=>groupRuns((await localRows()).filter(r=>r.runId===runId))[0]?.entries));
  save.querySelector('.cardAction').textContent='PNG保存';
  grid.append(save);
 }
 const rate=(w,n)=>n?(100*w/n).toFixed(1)+'%':'—';
 const wins=rows=>rows.reduce((n,x)=>n+(x.result==='win'),0);
 const unitNames=()=>new Map(templates.map(u=>[unitKey(u),u.name]));
 const relicName=k=>Object.hasOwn(relicBook,k)?relicBook[k][0]:k;
 function select(parent,label,options,initial){
  const box=node('label',label),input=node('select');
  for(const [value,name] of options)input.add(new Option(name,value));
  if(initial!=null)input.value=initial;
  box.append(input);parent.append(box);
  return input;
 }
 function line(host,values){
  const tr=node('tr');
  for(const v of values)tr.append(node('td',String(v)));
  host.append(tr);
 }
 function table(host,cols){
  const wrap=node('div',undefined,'historyTable');
  host.append(wrap);
  return guideTable(wrap,cols);
 }
 const statusName=m=>({faint:'気絶',down:'戦闘不能',gone:'離脱',alive:'生存'}[m.status]||(m.hpEnd>0?'生存':'戦闘不能'));
 const resultName=v=>({win:'勝利',loss:'敗北',draw:'引き分け'}[v]);
 const mapName=k=>Object.hasOwn(battleMaps,k)?battleMaps[k].name:k;
 const memberLabel=(m,names)=>(names.get(m.key)||m.key)+(m.member?' #'+m.member:'');
 function battleDetails(host,r,names){
  const box=node('details');
  box.append(node('summary','出撃と戦闘結果　'+r.seconds+'秒 ／ '+mapName(r.terrain)));
  box.append(node('p','所持レリック　'+(r.relics.map(relicName).join('、')||'なし')));
  const split=hasDamageBreakdown(r.members[0]);
  const list=table(box,['陣営','ユニット','終了時','HP','PP',...(split?['与ダメージ（敵）','味方へのダメージ','自傷']:['ダメージ（旧集計）']),'回復','行動']);
  const show=(m,extra)=>line(list,[m.side===2?(m.key==='suma/'?'第3陣営':'中立'):(m.side?'敵':'味方')+(extra?'・増援':''),memberLabel(m,names),
   statusName(m),m.hp+' → '+m.hpEnd,m.unlimitedPP?'∞':m.pp+' → '+m.ppEnd,m.damage+(m.transformedDamage?'（変貌後 ＋'+m.transformedDamage+'）':''),
   ...(split?[m.friendlyDamage,m.selfDamage]:[]),m.healing,m.actions??'—']);
  r.members.forEach(m=>show(m,false));
  for(const m of r.reinforcements||[])show(m,true);
  if(r.reward)box.append(node('p','クリア報酬 ＋'+r.reward.level+'Rd'+(r.reward.halo!=null?' ／ ヘイロー ＋'+r.reward.halo+'Rd ／ 超過分 ＋'+r.reward.overflow+'Rd ／ その他 ＋'+r.reward.sharedAwards+'Rd':'')));
  if(typeof r.reward?.loot==='string')box.append(node('p','戦利品　'+relicName(r.reward.loot)));
  if(r.reward?.lootRd===5)box.append(node('p','戦利品　全て所持済みのためクリア報酬に＋5Rd'));
  if(r.openingFunds&&r.closingFunds)box.append(node('p',['青','赤'].map((team,i)=>team+'軍資 '+r.openingFunds[i]+' → '+r.closingFunds[i]+'Rd').join(' ／ ')));
  if(r.members[0]?.hpBurstRd!=null){
   const usage=table(box,['陣営','軍資の内訳（Rd）','HP回復B','PP回復B','復活B','うち専用','うち借入','獲得']);
   for(const m of r.members.concat(r.reinforcements||[])){
    if(m.side===2||!(m.hpBurstRd||m.ppBurstRd||m.reviveBurstRd||m.earnedRd))continue;
    line(usage,[m.side?'敵':'味方',memberLabel(m,names),m.hpBurstRd,m.ppBurstRd,m.reviveBurstRd,
     (m.haloFunds??0)-(m.haloFundsEnd??0),m.burstDebt,m.earnedRd]);
   }
   if(!usage.children.length)usage.closest('.historyTable').remove();
  }
  if(Array.isArray(r.requestResults))for(const job of r.requestResults){
   if(job?.name)box.append(node('p','依頼「'+job.name+'」 '+job.detail+' ／ 予算＋'+job.paid+'Rd'));
  }
  if(r.after)showCamp(box,r.after,names,'精算後の仲間と所持品');
  host.append(box);
 }
 function showCamp(box,c,names,title){
  const detail=node('details');
  detail.append(node('summary',title+'　'+c.roster.length+'人 ／ 予算 '+c.balance+'Rd'+(c.funds!=null?' ／ 軍資 '+c.funds+'Rd':'')));
  detail.append(node('p','所持レリック　'+(c.relics.map(relicName).join('、')||'なし')));
  const legacyFactors=c.roster.some(m=>m.factor!=null);
  const list=table(detail,['仲間','HP','PP','暴走率','深度',...(legacyFactors?['旧個人因子']:[])]);
  for(const m of c.roster)line(list,[memberLabel(m,names),m.hp+'/'+m.maxHP,m.pp+'/'+m.maxPP,m.rage+'%',m.depth,...(legacyFactors?[(m.factor??0)+'Rd']:[])]);
  box.append(detail);
 }
 function showStage(box,entries,names){
  const name=k=>names.get(k)||k;
  const label=i=>['A','B','C'][i]||'—';
  const routeTitle=s=>[encounterName(s.name),mapName(s.terrain),deploymentLabel(s),s.shopKind&&shopName(s)].filter(Boolean).join(' ／ ');
  const enemies=keys=>Array.from(new Set(keys),k=>name(k)+(keys.indexOf(k)!==keys.lastIndexOf(k)?' ×'+keys.filter(x=>x===k).length:'')).join('、');
  const emit=(text,cls)=>box.append(node('p',text,cls));
  let choices=false;
  function offers(routes,idx){
   for(const [i,s] of routes.entries()){
    const row=node('div',undefined,'historyOption');
    row.append(node('b',(i===idx?'選択 ':'')+label(i)+'　'+routeTitle(s)),node('div',enemies(s.enemies)+(s.extra.length?' ／ 増援 '+enemies(s.extra):'')));
    if(Array.isArray(s.enemyRelics)&&s.enemyRelics.length)row.append(node('div','敵レリック　'+s.enemyRelics.filter(k=>typeof k==='string').map(relicName).join('、')));
    if(i===idx)row.classList.add('chosen');
    box.append(row);
   }
  }
  entries.forEach((r,i)=>{
   const unit=r.unit?memberLabel(r.unit,names):'',pay='　−'+r.cost+'Rd　残り '+r.balance+'Rd';
   const event=()=>journeyEvents.find(e=>e.id===r.event)?.title||r.event;
   switch(r.kind){
    case 'starter':emit('最初の候補　'+r.options.map(name).join('、'));break;
    case 'pick':emit('最初の仲間　'+unit,'historyAccent');break;
    case 'routes':
     choices=true;
     emit('ルート候補　'+(r.attempt===1?'初回':'再挑戦'),'historyAccent');
     offers(r.options,entries.slice(i+1).find(x=>x.kind==='choice'||x.kind==='battle')?.choice);
     break;
    case 'choice':
     if(!choices){
      emit('選択 '+label(r.choice)+'　'+routeTitle(r.stage),'historyAccent');
      emit(enemies(r.stage.enemies.concat(r.stage.extra)));
     }
     break;
    case 'battle':
     if(!choices&&r.options?.length)offers(r.options,r.choice);
     emit(resultName(r.result)+'　'+encounterName(r.stage)+'　'+(r.attempt===1?'初回':'再挑戦'),'historyAccent');
     emit('出撃　'+r.members.filter(m=>!m.side).map(m=>memberLabel(m,names)+'（'+statusName(m)+(hasDamageBreakdown(m)?'・対敵 ':'・旧集計 ')+m.damage+'）').join('、'));
     battleDetails(box,r,names);choices=false;break;
    case 'shop':
     emit((r.shopKind?shopName(r):r.treatPrice===2?'死神の宿':'ショップ')+'　入店時 '+r.balance+'Rd','historyAccent');
     emit(r.shopKind==='regular'?'依頼受付 ／ 治療 '+r.treatPrice+'Rd':r.treatPrice===2?'治療 2Rd ／ レリック販売なし':'入店時の価格 '+r.price+'Rd　'+(r.stock.map(relicName).join('、')||'売り切れ'));
     emit('雇用 '+r.hirePrice+'Rd ／ ピックアップ候補　'+(r.pickup.map(name).join('、')||'なし'));break;
    case 'buy':
     if(r.key==='starUpgrade')emit('出撃枠の拡張　星上限 '+r.amount+pay);
     else if(r.key==='starInvestment')emit('出撃枠の先行投資　ステージ'+(r.level+2)+'クリアで★＋'+r.amount+pay);
     else emit('購入　'+relicName(r.relic)+pay+(r.nextPrice!==r.cost?'　次は '+r.nextPrice+'Rd':''));
     break;
    case 'hire':emit((r.random?'ランダム雇用':'勧誘')+(r.pickup?'（ピックアップ）':'')+'　'+(unit||name(r.key))+(r.pending?'　入替待ち':' が加入')+pay);break;
    case 'hireDecision':case 'invitation':emit((unit||name(r.key))+(r.accepted?' が加入':' の加入を辞退'));break;
    case 'boost':emit(unit+'　'+r.stat+'B　＋'+r.amount+pay);break;
    case 'transfer':emit(unit+'　'+(r.delta>0?'共有から'+r.delta+'Rd譲渡':'共有に'+(-r.delta)+'Rd返却')+'　個人 '+r.unit.factor+'Rd ／ 共有 '+r.balance+'Rd');break;
    case 'allocate':emit((r.delta>0?'軍資に＋'+r.delta+'Rd配分':'軍資から'+(-r.delta)+'Rd引き上げ')+'　予算 '+r.balance+'Rd ／ 軍資 '+r.funds+'Rd');break;
    case 'dismiss':emit(unit+' を解雇'+(r.unit.factor!=null?'　返却 '+r.unit.factor+'Rd':'')+' ／ 予算 '+r.balance+'Rd');break;
    case 'treat':emit(unit+'　治療　HP＋'+r.hp+' ／ PP＋'+r.pp+' ／ 深度−'+r.depth+pay);break;
    case 'leave':
     if(Array.isArray(r.requests))for(const job of r.requests)if(Array.isArray(job?.accepted)){
      emit('依頼「'+job.name+'」　'+job.accepted.map(name).join('、')+' ／ '+job.duration+'戦 ／ 帰還時の報酬 '+job.reward+'Rd');
     }
     showCamp(box,r,names,'退店時の仲間と所持品');break;
    case 'event':emit('イベント　'+event(),'historyAccent');break;
    case 'check':{
     // 「猫ちゃん、こっちおいで！」の旧記録は5未満で成功。
     const limit=r.below?r.difficulty+(r.event==='lostCat'&&r.difficulty===5?'未満':'以下'):'難易度 '+r.difficulty;
     emit(unit+'　'+r.skill+'　'+(r.certain?'確定':r.total)+(r.difficulty?' ／ '+limit:''));break;
    }
    case 'eventEnd':{
     const info=r.options||{};
     const outcome=info.refused?'辞退':info.ignored?'見送り':info.success===true?'成功':info.success===false?'失敗':'終了';
     if(r.cost)emit(event()+pay);
     showCamp(box,r,names,'イベント'+outcome+'後');break;
    }
   }
  });
 }
 function journeys(host,runs,names){
  if(!runs.length)return;
  const panel=node('section',undefined,'historyJourneys');
  panel.append(node('h3','ランの経過'));
  const label=r=>{
   const first=r.entries[0],last=r.entries.at(-1);
   const end=last.ending==='clear'?'クリア':last.ending==='lost'?'敗北':'未完';
   const date=first.dayOnly?new Date(first.at).toLocaleDateString('ja-JP',{timeZone:'UTC'}):new Date(first.at).toLocaleString('ja-JP');
   return date+'　Lv'+last.level+' '+end+' ／ '+r.id.slice(0,6);
  };
  const tools=node('div',undefined,'historyRunPick');
  const pick=select(tools,'対象のラン',runs.map((r,i)=>[i,label(r)]));
  const save=button('戦績を画像保存',e=>saveImage(e,()=>runs[+pick.value].entries));
  save.prepend(ui.icon('download'));
  tools.append(save);panel.append(tools);
  const stages=node('div');
  panel.append(node('p','条件に合うランの全ステージを表示します。# はラン内の仲間の番号です。','hint'),stages);
  function draw(){
   stages.replaceChildren();
   const entries=runs[+pick.value].entries;
   for(const lv of new Set(entries.map(r=>r.level))){
    const group=entries.filter(r=>r.level===lv);
    const stage=node('details',undefined,'historyStage');
    const picks=group.filter(r=>r.kind==='battle').map(r=>encounterName(r.stage)+'・'+resultName(r.result));
    const purchases=group.filter(r=>r.kind==='buy'||r.kind==='hire').length;
    stage.append(node('summary','Lv'+lv+'　'+(picks.join(' → ')||'準備中')+(purchases?' ／ 購入・雇用 '+purchases+'件':'')));
    stage.ontoggle=()=>{
     if(!stage.open||stage.childElementCount>1)return;
     const content=node('section',undefined,'historyStageBody');
     showStage(content,group,names);stage.append(content);
    };
    stages.append(stage);
   }
  }
  pick.onchange=draw;draw();host.append(panel);
 }
 // Attribute offers to the preceding battle, including when a different lineup goes out next.
 // An unfinished visit remains readable, but is not a decision to pass on the stock.
 function shopStats(host,runs,rows){
  const selected=new Set(rows.map(r=>r.id)),items=new Map();
  let visits=0;
  for(const run of runs){
   let shop=null,purchases=new Map();
   for(const r of run.entries){
    if(!selected.has(r.afterBattle))continue;
    if(r.kind==='shop'){shop=r;purchases.clear()}
    if(r.kind==='buy'&&r.relic)purchases.set(r.relic,r.cost);
    if(r.kind!=='leave'||shop?.afterBattle!==r.afterBattle)continue;
    visits++;
    for(const key of shop.stock){
     const item=items.get(key)||{key,offers:0,bought:0,cost:0};
     item.offers++;
     if(purchases.has(key)){item.bought++;item.cost+=purchases.get(key)}
     items.set(key,item);
    }
    shop=null;
   }
  }
  if(!items.size)return;
  const detail=node('details',undefined,'historyShopStats');
  detail.append(node('summary','店頭レリックの購入率　'+visits+'回の来店'),
   node('p','表示中の戦闘の直後に入店し、退店まで記録された分を集計します。','hint'));
  const list=table(detail,['レリック','店頭に出た回数','購入数','購入率','平均購入額']);
  for(const s of [...items.values()].sort((a,b)=>b.bought-a.bought||b.offers-a.offers)){
   line(list,[relicName(s.key),s.offers,s.bought,rate(s.bought,s.offers),s.bought?(s.cost/s.bought).toFixed(1)+'Rd':'—']);
  }
  host.append(detail);
 }
 function describe(host,rows,names,endings,runs){
  host.replaceChildren();
  journeys(host,runs,names);
  if(!rows.length){
   if(runs.length)return;
   host.append(node('p','該当する戦績はありません。戦闘が終了するとここに記録されます。','hint'));
   return;
  }
  const w=wins(rows), d=rows.filter(r=>r.result==='draw').length;
  const heading=node('div',undefined,'historyTotal');
  heading.append(node('strong','自軍勝率 '+rate(w,rows.length)),node('span',rows.length+'戦　'+w+'勝 '+(rows.length-w-d)+'敗 '+d+'分'));
  const campaign=rows[0].mode==='rogue';
  const clears=runs=>{
   const done=[...runs].filter(id=>endings.has(id));
   return done.filter(id=>endings.get(id)==='clear').length+' / '+done.length;
  };
  if(campaign)heading.append(node('span','クリア / 完走　'+clears(new Set(rows.map(r=>r.runId)))));
  host.prepend(heading);
  if(campaign)shopStats(host,runs,rows);
  const groups=new Map(),relics=new Map();
  for(const row of rows){
   const seen=new Set();
   for(const m of row.members){
    if(m.side)continue;
    if(!groups.has(m.key))groups.set(m.key,{key:m.key,n:0,w:0,damage:0,friendlyDamage:0,selfDamage:0,classified:0,legacyDamage:0,heal:0,alive:0,count:0,runs:new Set()});
    const stats=groups.get(m.key);
    if(campaign)stats.runs.add(row.runId);
    if(!seen.has(m.key)){stats.n++;stats.w+=Number(row.result==='win');seen.add(m.key)}
    stats.count++;stats.heal+=m.healing;stats.alive+=Number(m.hpEnd>0);
    if(hasDamageBreakdown(m)){
     stats.classified++;stats.damage+=m.damage;stats.friendlyDamage+=m.friendlyDamage;stats.selfDamage+=m.selfDamage;
    }else stats.legacyDamage+=m.damage;
   }
   for(const k of new Set(row.relics)){
    const s=relics.get(k)||{key:k,w:0,n:0};
    s.n++;s.w+=Number(row.result==='win');relics.set(k,s);
   }
  }
  const sorted=map=>[...map.values()].sort((a,b)=>b.w/b.n-a.w/a.n||b.n-a.n);
  const fighters=sorted(groups),hasOld=fighters.some(s=>s.classified<s.count);
  host.append(node('h3','出撃ユニット'),node('p','同種のユニットが複数いても出撃は1戦。ダメージ・回復量・生存率は出撃した本人ごとの平均です。味方へのダメージには自傷を含みません。','hint'));
  if(hasOld)host.append(node('p','内訳のない戦績は「旧集計」に分け、敵・味方・自傷の平均から除いています。','hint'));
  if(campaign)host.append(node('p','クリア数は条件に合う戦闘に参加し、クリアかゲームオーバーまで記録されたランで集計します。','hint'));
  const stats=table(host,['ユニット','出撃','勝率',...(campaign?['クリア / 完走']:[]),'与ダメージ（敵）','味方へのダメージ','自傷',...(hasOld?['旧集計']:[]),'回復量','生存率']);
  const average=(total,count)=>count?(total/count).toFixed(1):'—';
  for(const s of fighters)line(stats,[names.get(s.key)||s.key,s.n,rate(s.w,s.n),...(campaign?[clears(s.runs)]:[]),
   ...[s.damage,s.friendlyDamage,s.selfDamage].map(n=>average(n,s.classified)),
   ...(hasOld?[average(s.legacyDamage,s.count-s.classified)]:[]),average(s.heal,s.count),rate(s.alive,s.count)]);
  if(relics.size){
   host.append(node('h3','レリックとの相性'),node('p','所持した戦闘と所持しなかった戦闘を比べます。編成やステージによって勝率は変わります。','hint'));
   const list=table(host,['レリック','所持','所持時勝率','非所持','非所持時勝率']);
   for(const s of sorted(relics))line(list,[relicName(s.key),s.n,rate(s.w,s.n),rows.length-s.n,rate(w-s.w,rows.length-s.n)]);
  }
  host.append(node('h3','直近の戦闘（最大20件）'));
  for(const r of rows.slice(0,20)){
   const detail=node('details'),map=Object.hasOwn(battleMaps,r.terrain)?battleMaps[r.terrain].name:r.terrain;
   const label=[new Date(r.at).toLocaleDateString('ja-JP'),r.level?'Lv'+r.level+' '+encounterName(r.stage):map,{win:'勝利',loss:'敗北',draw:'引き分け'}[r.result],r.seconds+'秒'].join('　');
   detail.append(node('summary',label));
   for(const side of [0,1]){
    detail.append(node('p',(side?'敵軍　':'自軍　')+r.members.filter(m=>m.side===side).map(m=>names.get(m.key)||m.key).join(' ／ ')));
   }
   detail.append(node('small',[map,'Ver. '+r.version,...r.relics.map(relicName)].join(' ／ ')));
   battleDetails(detail,r,names);
   host.append(detail);
  }
 }

 async function open(){
  const host=guidePage('戦績・集計'), page=node('section',undefined,'historyPage');
  host.append(page);
  const local=await localRows();
  if(!page.isConnected)return;
  const localMap=new Map(local.map(r=>[r.id,r])), all=new Map(localMap);
  const names=unitNames();
  const tools=node('div',undefined,'historyTools');
  const toggle=node('input');toggle.type='checkbox';toggle.checked=enabled;
  const label=node('label','端末に記録');
  label.prepend(toggle);
  const exportButton=button('自分の戦績を出力',()=>download([...localMap.values()]));
  exportButton.disabled=!localMap.size;
  const files=node('input');files.type='file';files.accept='.json,application/json';files.multiple=true;files.hidden=true;
  const add=button('ファイルを合算',()=>files.click(),'primary');
  const clear=button('端末の戦績を消去',async()=>{
   if(!confirm('この端末の全モードの戦績を消去します。ランの続きや図鑑は残ります。よろしいですか？'))return;
   try{
    cloud.disable();
    await writes;await access('clear');memory.clear();uncommitted.clear();warning='';
    if(run){
     for(const k of ['historyId','historySeq','historyMembers','historyScreen','historyRoute','historyBattle','historyGrant'])delete run[k];
     for(const c of Object.values(run.conditions||{}))delete c.historyMember;
     storeRun();
    }
    pending=null;
    try{localStorage.removeItem(recoveryKey)}catch{}
    open();
   }catch{status.textContent='端末から消去できませんでした。'}
  });
  clear.disabled=!localMap.size;
  const status=node('p',warning,'historyNotice');status.setAttribute('role','status');
  toggle.onchange=()=>{
   enabled=toggle.checked;
   if(!enabled){pending=null;cloud.disable()}
   else if(active()&&state==='setup'){screen();storeRun()}
   cloud.update();
   try{localStorage.setItem(option,enabled?'on':'off')}catch{status.textContent='記録設定はこのタブの間だけ有効です。'}
  };
  tools.append(label,exportButton,add,files,clear);
  const filters=node('div',undefined,'historyFilters'), results=node('div',undefined,'historyResults');
  const count=node('p',undefined,'historyCount');
  page.append(tools,node('small','端末に保存したランの経過とトレーニングの戦績を出力します。読み込んだ分はこの画面でだけ合算し、重複を除きます。'),cloud.panel(),count,status,filters,results);
  const defaultMode=['rogue','training'].includes(mode)?mode:local.slice().sort((a,b)=>b.at-a.at)[0]?.mode||'rogue';
  function rebuild(chosen){
   const entries=[...all.values()].sort((a,b)=>b.at-a.at);
   const rows=entries.filter(r=>r.kind==='battle'),runs=groupRuns(entries);
   const own=rows.filter(r=>localMap.has(r.id)).length;
   count.textContent='端末 '+own+'戦　＋　読込 '+(rows.length-own)+'戦　／　'+runs.length+'ラン';
   filters.replaceChildren();
   const which=select(filters,'集計対象',Object.entries(modes).map(([k,v])=>[k,v+'（'+rows.filter(r=>r.mode===k).length+'）']),chosen);
   const versions=[...new Set(entries.map(r=>r.version))];
   const version=select(filters,'バージョン',[['','すべて'],...versions.map(v=>[v,'Ver. '+v])],versions.includes(gameVersion)?gameVersion:'');
   const stage=select(filters,'ステージ',[['','すべて'],['early','序盤 1～3'],['middle','中盤 4～7'],['late','終盤 8・9'],...Array.from({length:10},(_,i)=>[String(i+1),i===9?'Lv10 ボス':'Lv'+(i+1)])]);
   const bySide=s=>{
    const keys=new Set(rows.flatMap(r=>r.members.filter(m=>m.side===s).map(m=>m.key)));
    return [['','すべて'],...[...keys].map(k=>[k,names.get(k)||k]).sort((a,b)=>a[1].localeCompare(b[1],'ja'))];
   };
   const allies=bySide(0);
   const unit=select(filters,'出撃',allies),ally=select(filters,'組み合わせ',allies),enemy=select(filters,'敵',bySide(1));
   const items=new Set(rows.flatMap(r=>r.relics));
   const relic=select(filters,'所持レリック',[['','すべて'],...[...items].map(k=>[k,relicName(k)])]);
   const controls=select(filters,'個別指示',[['','すべて'],['yes','あり'],['no','なし']]);
   const phase=l=>l<4?'early':l<8?'middle':l<10?'late':'boss';
   const endings=new Map(rows.filter(r=>r.mode==='rogue'&&['clear','lost'].includes(r.ending)).map(r=>[r.runId,r.ending]));
   const draw=()=>{
    const rogue=which.value==='rogue';
    stage.parentNode.hidden=!rogue;
    const hit=(r,field,s)=>!field.value||r.members.some(m=>m.side===s&&m.key===field.value);
    const paired=r=>!unit.value||unit.value!==ally.value||r.members.filter(m=>!m.side&&m.key===unit.value).length>=2;
    const matches=rows.filter(r=>r.mode===which.value&&(!version.value||version.value===r.version)&&
     (!rogue||!stage.value||stage.value===String(r.level)||stage.value===phase(r.level))&&
     hit(r,unit,0)&&hit(r,ally,0)&&paired(r)&&hit(r,enemy,1)&&
     (!relic.value||r.relics.includes(relic.value))&&
     (!controls.value||r.members.some(m=>!m.side&&m.orders>0)===(controls.value==='yes')));
    const ids=new Set(matches.map(r=>r.runId)),needsBattle=[stage,unit,ally,enemy,relic,controls].some(c=>c.value);
    const subset=rogue?runs.filter(r=>needsBattle?ids.has(r.id):!version.value||r.entries.some(e=>e.version===version.value)):[];
    describe(results,matches,names,endings,subset);
   };
   filters.onchange=draw;draw();
  }
  files.onchange=async()=>{
   add.disabled=true;
   let skipped=0,dupes=0,dupSteps=0,first;
   for(const file of files.files){
    try{
     const incoming=unpack(JSON.parse(await file.text()));
     for(const r of incoming){
      if(all.has(r.id)){if(r.kind==='battle')dupes++;else dupSteps++;continue}
      first??=r.mode;all.set(r.id,r);
     }
    }catch{skipped++}
   }
   status.textContent='重複 '+dupes+'戦・経過 '+dupSteps+'件を除外　読込不可 '+skipped+'ファイル。'+warning;
   add.disabled=false;files.value='';
   rebuild(first||defaultMode);
  };
  rebuild(defaultMode);
 }

 if(enabled&&!window.yggBenchmark){
  try{
   const value=JSON.parse(localStorage.getItem(recoveryKey));
   const rows=(Array.isArray(value)?value:[value]).filter(Boolean).map(upgrade).filter(valid);
   if(rows.length)save(rows,true);
  }catch{}
 }
 return {initCloud:cloud.init,enroll,prepareRun,screen,step,checkpoint,eventResult,begin,join,command,finish,open,offerRunImage};
})();

