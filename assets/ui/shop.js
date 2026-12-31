'use strict';

function holdsFactors(unit){return unit.type!=='goldHam'&&unit.type!=='hyaku'&&unit.type!=='beckoningCat'&&unit.type!=='snowGolem'&&unitCategory(unit)!=='generic'}
// 総消費を復活させる場合は 5 に戻す。戦闘処理とキーワードで共用。
const ppPerFactor=0;
// 戦闘中の factorD は制限しない。出撃人数は実際に戦った時点で固定する。
function factorLimit(slot,haloSize=unitCondition(slot).haloSize??0){
 const unit=templates[run.owned[slot]];
 if(!holdsFactors(unit))return 0;
 // 絆と奉仕者は加入時の付与分だけ持ち越し枠も増やす。同行者の分は加算しない。
 return 5+initialFactor(unit)+(unit.type==='hamcel'?haloSize:0);
}
function bankSurplus(slot){
 const c=unitCondition(slot),excess=Math.max(0,c.factor-factorLimit(slot));
 c.factor-=excess;
 run.sharedFactor+=excess;
 return excess;
}
function awardPersonalFactor(slot,amount){
 unitCondition(slot).factor+=amount;
 return bankSurplus(slot);
}
// 敵編成欄と同じ内訳で計算する。開戦後に増える同行者や召喚は含めない。
function stageClearReward(stage){
 return enemyEntries(stage).reduce((sum,[i,count])=>{
  const kind=unitCategory(templates[i]);
  return sum+count*(kind==='pc'||kind==='boss'?3:1);
 },0);
}
function settleFactors(deployed,won,sharedAwards=0,omikuji=0){
 let overflow=0,halo=0;
 run.owned.forEach((id,slot)=>{
  if(id===byKey.hamcel){
   const size=deployed.has(slot)?deployed.size:0;
   unitCondition(slot).haloSize=size;
   halo+=size;
  }
  overflow+=bankSurplus(slot);
 });
 if(!won)return;
 const base=run.stage?.ids?stageClearReward(run.stage):run.level; // 敵編成が残っていない旧セーブのみ旧報酬
 run.clearPay={level:run.level,base:base+omikuji,halo,overflow,sharedAwards,omikuji};
 run.sharedFactor+=run.clearPay.base+halo+sharedAwards;
}
function clearPayText(){
 const {level,base=level,halo,overflow,sharedAwards}=run.clearPay;
 return 'クリア報酬 ＋'+base+'Rd'+(run.clearPay.omikuji?'（おみくじ＋'+run.clearPay.omikuji+'Rd含む）':'')+(halo?'　ヘイロー ＋'+halo+'Rd':'')+(overflow?'　超過分 ＋'+overflow+'Rd':'')+(sharedAwards?'　★１・★２分 ＋'+sharedAwards+'Rd':'');
}
function prepareRunEconomy(){
 // 旧版の未選択報酬は、元のレリック候補を含む店に一度だけ移行する。
 run.sharedFactor??=0;
 run.relicPurchases??=0;
 if(run.phase==='shop'&&run.clearPay?.level!==run.level)settleFactors(new Set(run.party),true);
 else run.owned.forEach((_,slot)=>bankSurplus(slot));
 if(run.phase!=='shop'||run.shop)return;
 const pool=availableRelics();
 const first=pool.includes(run.rewardRelic)?[run.rewardRelic]:[];
 run.shop={stock:first.concat(sample(pool.filter(k=>!first.includes(k)),3-first.length))};
 delete run.rewardRelic;
}
const hireRules={price:2,pickup:50,pickupUnique:50,normalUnique:15,randomUnique:30};
function shopCandidates(random=false){
 const generic=basics.filter(i=>!templates[i].eventOnly),unique=pcs.filter(i=>!run.owned.includes(i));
 const enemies=new Set(!random&&run.stage?enemyEntries(run.stage).map(([i])=>i):[]);
 return {all:[generic,unique],pickup:[generic.filter(i=>enemies.has(i)),unique.filter(i=>enemies.has(i))]};
}
function drawShopHire(pools,random=false){
 const pickup=!random&&rng()<hireRules.pickup/100&&pools.pickup.some(list=>list.length);
 const pool=pickup?pools.pickup:pools.all;
 const uniqueRate=random?hireRules.randomUnique:pickup?hireRules.pickupUnique:hireRules.normalUnique;
 const kind=rng()<uniqueRate/100?1:0;
 const list=pool[kind].length?pool[kind]:pool[1-kind];
 if(!list.length)return;
 return {i:pick(list),pickup};
}
function hireAtShop(random=false){
 const cost=hireRules.price;
 if(run.phase!=='shop'||run.sharedFactor<cost||run.shop.pendingHire)return;
 const drawn=drawShopHire(shopCandidates(random),random);
 if(!drawn)return;
 const {i,pickup}=drawn,type=templates[i].type;
 const looks=pickup&&(type==='grigori'||memberVariants[type])?enemyLooks(run.stage,type):[];
 const look=looks.length?pick(looks):undefined;
 run.sharedFactor-=cost;
 const slot=gainUnit(i,look);
 battleHistory.step('hire',{key:unitKey(templates[i]),random,pickup,cost,pending:false},slot);
 return {slot,pickup};
}
// イベントでの入手や没収とは独立して、ラン中の購入数だけで価格を決める。
function relicPrice(){return 5+F(run.relicPurchases/2)}
const starUpgradePrice=5,maxPartyStars=30,deploymentLimit=15;
function canExpandParty(){return partyStarLimit()<maxPartyStars}
function expandParty(){
 if(run.phase!=='shop'||run.shop?.pendingHire||run.sharedFactor<starUpgradePrice||!canExpandParty())return false;
 run.sharedFactor-=starUpgradePrice;
 run.starUpgrades=(run.starUpgrades??0)+1;
 // v2の購入記録ではレリック以外の商品は空欄にし、商品キーと購入後の上限を残す。
 battleHistory.step('buy',{key:'starUpgrade',relic:'',amount:partyStarLimit(),cost:starUpgradePrice});
 sound.play('reward');
 return true;
}
function buyRelic(key){
 const price=relicPrice();
 if(run.phase!=='shop'||run.sharedFactor<price||!run.shop.stock.includes(key)||!availableRelics().includes(key))return false;
 run.sharedFactor-=price;
 acquireRelic(key);
 run.relicPurchases++;
 battleHistory.step('buy',{relic:key,cost:price,nextPrice:relicPrice(),purchases:run.relicPurchases});
 sound.play('reward');
 return true;
}
function treatAtShop(slot){
 if(run.phase!=='shop'||run.sharedFactor<10||!Number.isInteger(slot)||run.owned[slot]==null)return false;
 const c=unitCondition(slot);
 if(!c.hpMissing&&!c.ppMissing&&!c.depth)return false;
 const healed={hp:c.hpMissing,pp:c.ppMissing,depth:Math.min(1,c.depth)};
 run.sharedFactor-=10;
 c.hpMissing=c.ppMissing=0;
 c.depth=Math.max(0,c.depth-1);
 battleHistory.step('treat',{cost:10,...healed},slot);
 sound.play('reward');
 return true;
}
function transferFactor(slot,delta){
 if(run.phase!=='shop'||!Number.isInteger(slot)||run.owned[slot]==null||!holdsFactors(ownedUnit(slot))||!Number.isSafeInteger(delta)||!delta)return false;
 const c=unitCondition(slot);
 if(run.sharedFactor<delta||c.factor+delta<0||c.factor+delta>factorLimit(slot))return false;
 c.factor+=delta;
 run.sharedFactor-=delta;
 battleHistory.step('transfer',{delta},slot);
 return true;
}


// 口調と表情は取引ごとに変える。演出で抽選用の乱数を進めない。
const shopLines={
 welcome:[
  '誇りだと？　フン、そんなもんは1クレジットの価値もありゃしねぇなぁ。',
  '……いらっしゃい。血のついた上着はそこで脱ぎな。椅子が汚れる。',
  '事情はいい。俺が聞いてんのは、アンタがいくら出せるかだ。'
 ],
 short:['……足りねぇな。仲間の分を使うんなら、「因子の譲渡」で共有に戻しな。'],
 expand:['……枠は空けた。そいつを埋める人手は別勘定だ。','通行証は用意した。……誰を連れてくかは、アンタが決めな。'],
 hire:[
  '腕は保証する。……忠義は別勘定だ。',
  'ちょうど一人、空きが出た。前の雇い主が死んでな。'
 ],
 pickup:[
  '……さっきまで敵だった？　今度はアンタが金を払う。それだけの話だ。',
  '顔は知ってるようだな。……紹介料は引かねぇよ。'
 ],
 relic:[
  '前の持ち主か。……聞いたところで、値は下がらねぇよ。',
  '……包みは捨てな。どこで手に入れたか聞かれても、俺は知らねぇ。',
  '傷が気になるか？　……そいつで命拾いした奴は、気にしなかったがね。'
 ],
 boost:[
  '……出た目の分だ。運までは俺も売っちゃいねぇ。',
  'これでしばらくは保つ。……しばらくはな。'
 ],
 treat:[
  '……傷は塞いだ。何を使ったかは聞かねぇほうがいい。',
  '……これでまた戦える。ありがたい話だな、雇い主にとっちゃ。'
 ],
 transfer:[
  '……勘定は合ってる。誰の懐に入れようが、俺には同じだ。',
  'そいつの取り分はそれでいいんだな。……なら、そうしとく。'
 ]
};
function sharedFactorDisplay(){
 const box=node('div',undefined,'sharedFactor');
 const value=node('strong',run.sharedFactor+'Rd');
 if(run.phase!=='event')value.id='sharedBalance';
 box.append(ui.icon('factor'),node('span','共有因子'),value);
 box.setAttribute('aria-live','polite');
 return box;
}

function rosterManager(){
 const manager=node('div',undefined,'rosterManager');
 const count=node('strong','所持 '+run.owned.length+'人');
 const open=button('解雇',chooseDismissal);
 open.disabled=run.owned.length<2;
 manager.append(count,open);
 return manager;
}

function dismissUnit(slot){
 if(!Number.isInteger(slot)||run.owned[slot]==null||run.owned.length<=1)return false;
 run.sharedFactor+=unitCondition(slot).factor;
 battleHistory.step('dismiss',{},slot);
 removeLostSlots([slot]);
 if(!run.party.length)run.party.push(0);
 return true;
}

function chooseDismissal(){
 if(document.querySelector('.dismissDialog'))return;
 const d=node('dialog',undefined,'dismissDialog');
 d.setAttribute('aria-labelledby','dismissTitle');
 const title=node('h2','仲間を解雇');
 title.id='dismissTitle';
 const reason='解雇する仲間を選んでください。';
 const list=node('div',undefined,'dismissList'),detail=node('p','所持因子はすべて共有因子に戻ります。');
 detail.setAttribute('aria-live','polite');
 const actions=node('div',undefined,'dismissActions');
 let chosen=null;
 function finish(accept){
  if(!d.open)return;
  if(accept&&!dismissUnit(chosen))return;
  d.close();d.remove();
  if(accept)showRun();
 }
 const cancel=button('キャンセル',()=>finish(false));
 const confirm=button('解雇する',()=>finish(true));
 confirm.disabled=true;
 run.owned.forEach((_,slot)=>{
  const member=runMember(slot),{hp,maxHP,pp,c}=nextDeployment(slot);
  const row=button('',()=>{
   chosen=slot;
   for(const el of list.children)el.setAttribute('aria-pressed',String(el===row));
   confirm.disabled=false;
   detail.textContent=(slot+1)+'. '+member.name+' を解雇します。共有因子 ＋'+c.factor+'Rd';
  });
  const info=node('span',member.name);
  info.append(node('small',(run.party.includes(slot)?'出撃':'控え')+'　HP '+hp+'/'+maxHP+'　PP '+pp+'　深度 '+c.depth+(holdsFactors(member)?'　'+c.factor+'Rd':'')));
  row.setAttribute('aria-pressed','false');
  row.append(node('small',String(slot+1)),starredFace(member),info);
  list.append(row);
 });
 d.oncancel=e=>{e.preventDefault();finish(false)};
 actions.append(cancel,confirm);
 d.append(title,node('p',reason),list,detail,actions);
 document.body.append(d);
 d.showModal();
}

function renderShop(el){
 const shop=run.shop;
 const header=node('header',undefined,'shopHead'),title=node('div',undefined,'shopTitle');
 const stage=node('small','STAGE '+String(run.level).padStart(2,'0')+' CLEAR');
 stage.prepend(ui.icon('trophy'));
 title.append(stage,node('h1','ショップ'));
 const leave=button('店を出る',()=>{if(active())rewardDone()},'primary');
 leave.append(ui.icon('forward'));
 const manager=rosterManager();
 header.append(title,node('div',clearPayText(),'shopPay'),manager,sharedFactorDisplay(),leave);
 const layout=node('div',undefined,'shopLayout');
 const counter=node('section',undefined,'shopCounter'),room=node('div',undefined,'shopRoom');
 const merchant=node('div',undefined,'shopMerchant');
 merchant.setAttribute('aria-hidden','true');
 room.append(merchant);
 const dialog=node('div',undefined,'shopDialog'),line=node('p'),receipt=node('div',undefined,'shopReceipt');
 dialog.setAttribute('role','status');
 dialog.append(node('b','公 未未'),line,receipt);
 counter.append(room,dialog);
 const rack=node('section',undefined,'shopRack'),tabs=node('nav',undefined,'shopTabs'),list=node('div',undefined,'shopList');
 tabs.setAttribute('aria-label','ショップのメニュー');
 rack.append(tabs,list);
 layout.append(counter,rack);
 el.append(header,layout);
 let page=shop.page??'goods';
 function active(){return run?.phase==='shop'&&run.shop===shop&&layout.isConnected}
 function speak(kind,message,icon){
  const lines=shopLines[kind];
  const choices=lines.length>1?lines.filter(text=>text!==line.textContent):lines;
  line.textContent=choices[F(Math.random()*choices.length)];
  receipt.replaceChildren();
  if(message)receipt.append(icon,node('span',message));
  merchant.classList.remove('talk');
  void merchant.offsetWidth;
  merchant.classList.add('talk');
 }
 function complete(kind,message,icon){
  storeRun();
  updateRunIcons();
  $('sharedBalance').textContent=run.sharedFactor+'Rd';
  speak(kind,message,icon);
  refresh();
 }
 for(const [id,caption,icon] of [['goods','レリック','relic'],['hire','雇用','recruit'],['care','回復・治療','heart'],['give','因子の譲渡','factor'],['party','編成','units']]){
  const tab=button(caption,()=>{
   if(!active()||page===id)return;
   shop.page=page=id;
   list.scrollTop=0;
   refresh();
  });
  tab.prepend(ui.icon(icon));
  tab.dataset.page=id;
  tabs.append(tab);
 }
 function refresh(){
  manager.querySelector('strong').textContent='所持 '+run.owned.length+'人';
  manager.querySelector('button').disabled=run.owned.length<2;
  for(const t of tabs.children)t.setAttribute('aria-pressed',String(t.dataset.page===page));
  const y=list.scrollTop,key=document.activeElement?.dataset.shopKey;
  list.replaceChildren();
  list.dataset.page=page;
  if(page==='goods')goods();
  else if(page==='hire')hires();
  else if(page==='party')formation();
  else services();
  list.scrollTop=y;
  if(key)list.querySelector('[data-shop-key="'+key+'"]')?.focus({preventScroll:true});
 }
 function control(key,caption,cost,enabled,label,action){
  const b=button(caption,()=>{if(active()&&!b.disabled&&b.isConnected)action()},'shopPrice');
  b.dataset.shopKey=key;
  if(cost)b.append(node('small',cost+'Rd'));
  b.setAttribute('aria-label',label+(cost?'　'+cost+'Rd':''));
  b.disabled=!enabled||run.sharedFactor<cost;
  if(enabled&&run.sharedFactor<cost)b.title='共有因子があと'+(cost-run.sharedFactor)+'Rd必要です';
  return b;
 }

 function formation(){
  const offer=node('article',undefined,'shopRow shopHire'),info=node('div',undefined,'shopInfo');
  const limit=partyStarLimit(),available=canExpandParty();
  info.append(node('strong','出撃枠の拡張'),node('p','このランの星上限　'+limit+(available?' → '+(limit+1):'（最大）')+' ／ 出撃は最大'+deploymentLimit+'体'));
  const buy=control('expand',available?'★＋1':'最大',available?starUpgradePrice:0,available,'出撃枠を星1個分拡張',()=>{
   if(expandParty())complete('expand','出撃枠を拡張　★ '+limit+' → '+partyStarLimit(),ui.icon('units'));
  });
  offer.append(ui.icon('units'),info,buy);
  const grid=node('section',undefined,'formation');
  partyEditor(grid,()=>{
   storeRun();
   updateRunIcons();
   refresh();
  });
  list.append(offer,grid);
 }
 function hiredMember({slot,pickup}){
  const member=runMember(slot);
  complete(pickup?'pickup':'hire',unitLabel(member)+' ／ '+member.name+' が加入',unitFace(member));
 }
 function hires(){
  const row=node('article',undefined,'shopRow shopHire');
  const pool=shopCandidates(),candidates=pool.pickup.flat();
  const info=node('div',undefined,'shopInfo');
  const uniqueRate=([generic,unique],rate)=>!unique.length?'★１・★２のみ':!generic.length?'★３以上のみ':'★３以上 '+rate+'％';
  const normal=uniqueRate(pool.all,hireRules.normalUnique);
  const odds=candidates.length?hireRules.pickup+'％で直近の敵をピックアップ（'+uniqueRate(pool.pickup,hireRules.pickupUnique)+'）。それ以外は全候補から抽選（'+normal+'）。':'全候補から抽選（'+normal+'）。';
  info.append(node('strong','勧誘'),node('p',odds));
  if(candidates.length){
   const faces=node('div',undefined,'shopPickup');
   faces.append(node('small','直近の敵'));
   for(const i of candidates){
    const img=face(i,run.stage);
    img.title=img.alt=templates[i].name;
    faces.append(img);
   }
   faces.title='候補が片方の種別しかない場合は、その種別から抽選します。';
   info.append(faces);
  }
  function hireButton(random){
   return control(random?'randomHire':'hire','雇う',hireRules.price,pool.all.some(a=>a.length),random?'ランダム雇用で1人雇う':'1人勧誘する',()=>{
    const hired=hireAtShop(random);
    if(hired)hiredMember(hired);
   });
  }
  row.append(ui.icon('recruit'),info,hireButton(false));
  const random=node('article',undefined,'shopRow shopHire'),summary=node('div',undefined,'shopInfo');
  const rates=pool.all.every(a=>a.length)?'★３以上 '+hireRules.randomUnique+'％ ／ ★１・★２ '+(100-hireRules.randomUnique)+'％':uniqueRate(pool.all,hireRules.randomUnique);
  summary.append(node('strong','ランダム雇用'),node('p','直近の敵に関係なく全候補から抽選。'+rates+'。'));
  random.append(ui.icon('recruit'),summary,hireButton(true));
  list.append(node('p','★１・★２は重複可。★３以上は各1人まで。','shopHelp'),row,random);
 }
 function goods(){
  const price=relicPrice();
  if(shop.stock.some(key=>!run.relics.includes(key))){
   const remaining=2-run.relicPurchases%2;
   list.append(node('p','累計購入 '+run.relicPurchases+'点　あと'+remaining+'点買うと次から'+(price+1)+'Rd','shopHelp'));
  }
  for(const key of shop.stock){
   const [name,description]=relicBook[key],owned=run.relics.includes(key);
   const item=node('article',undefined,'shopRow'+(owned?' sold':''));
   const info=node('div',undefined,'shopInfo');
   info.append(node('strong',name),node('p',description));
   const buy=control(key,owned?'売切れ':'購入',owned?0:price,!owned,name+(owned?' 売切れ':'を購入'),()=>{
    if(buyRelic(key))complete('relic',name+' を購入（'+price+'Rd）',ui.relicIcon(key));
   });
   item.append(ui.relicIcon(key),info,buy);
   list.append(item);
  }
  if(!shop.stock.length)list.append(node('p','レリックはすべて所持しています。','shopHelp'));
 }
 function services(){
  const care=page==='care';
  const text=care?'HPB・PPBは各1D6回復。治療はHP・PP全快、崩壊深度を1軽減。':'共有因子が足りないときは、残っている分だけ渡します。★１・★２は因子を持てません。';
  list.append(node('p',text,'shopHelp'));
  const order=[...run.party,...run.owned.map((_,i)=>i).filter(i=>!run.party.includes(i))];
  for(const slot of order){
   if(!care&&!holdsFactors(ownedUnit(slot)))continue;
   const member=runMember(slot),{hp,maxHP,pp,maxPP,c}=nextDeployment(slot);
   const row=node('article',undefined,'shopRow shopMember'),info=node('div',undefined,'shopInfo');
   const name=node('strong',member.name);
   name.prepend(node('small',run.party.includes(slot)?'出撃':'控え'));
   info.append(name);
   const controls=node('div',undefined,'shopControls');
   if(care){
    const stats=node('p');
    stats.append(node('span','HP '+hp+'/'+maxHP),node('span','PP '+pp+'/'+maxPP),node('span','深度 '+c.depth));
    info.append(stats);
    for(const [key,stat] of [['hpMissing','HP'],['ppMissing','PP']]){
     controls.append(control(key+slot,stat+'B',1,c[key]>0,member.name+'の'+stat+'B',()=>{
      const amount=recoverBeforeStage(slot,key);
      if(amount)complete('boost',member.name+'　'+stat+' ＋'+amount,unitFace(member));
     }));
    }
    controls.append(control('treat'+slot,'治療',10,c.hpMissing||c.ppMissing||c.depth,member.name+'を治療',()=>{
     if(treatAtShop(slot))complete('treat',member.name+'　全快 ／ 深度 '+c.depth,unitFace(member));
    }));
   }else{
    const cap=factorLimit(slot);
    const reason=isTrio(member)?'（絆 ＋3・奉仕者 ＋2）':hasBond(member)?'（絆 ＋3）':cap>5?'（ヘイロー ＋'+(cap-5)+'）':'';
    const value=node('p','個人因子 '+c.factor+' / '+cap+'Rd');
    if(reason)value.append(node('small',reason));
    value.className='shopAmount';
    value.style.setProperty('--fill',100*c.factor/cap+'%');
    info.append(value);
    const available=Math.min(run.sharedFactor,cap-c.factor);
    function moveButton(key,label,give,amount){
     const desc=member.name+'　'+label+(amount?'（'+(give?'共有から':'共有へ')+amount+'Rd）':'');
     const b=control(key+slot,label,0,amount>0,desc,()=>{
      if(!transferFactor(slot,give?amount:-amount))return;
      complete('transfer',member.name+(give?' に'+amount+'Rd譲渡':' から共有に'+amount+'Rd返却'),unitFace(member));
     });
     if(amount)b.title=desc;
     return b;
    }
    controls.append(
     moveButton('take','1Rd戻す',false,Math.min(1,c.factor)),
     moveButton('give','1Rd渡す',true,Math.min(1,available)),
     moveButton('takeAll','全て戻す',false,c.factor),
     moveButton('giveMax','上限まで渡す',true,available)
    );
   }
   row.append(starredFace(member),info,controls);
   list.append(row);
  }
 }
 // 旧セーブで雇用料を支払って入れ替え待ちだった仲間は、再抽選・再徴収せず迎える。
 if(shop.pendingHire){
  const {i,look,pickup}=shop.pendingHire;
  delete shop.pendingHire;
  const slot=gainUnit(i,look);
  battleHistory.step('hireDecision',{key:unitKey(templates[i]),accepted:true},slot);
  return hiredMember({slot,pickup});
 }
 speak(run.sharedFactor<hireRules.price&&run.owned.some((_,i)=>unitCondition(i).factor)?'short':'welcome');
 refresh();
}
