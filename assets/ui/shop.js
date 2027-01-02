'use strict';

// 戦闘中のみ。編成・ショップのHPBとPPBは★を問わず予算で利用できる。
function hasBurstAccess(unit){
 return !unit.summoned&&unitCategory(unit)!=='boss'&&battleStars(unit)>=3;
}
// 総消費を復活させる場合は 5 に戻す。戦闘処理とキーワードで共用。
const ppPerFactor=0;
const fundLimit=10;
function distributableFunds(){return Math.min(run.sharedFactor,fundLimit-(run.funds??0))}
// sharedFactor は旧セーブとの互換性のため、予算の保存名として残す。
function prepareFunds(){
 run.sharedFactor??=0;
 run.funds??=0;
 // 旧セーブの超過分は、初回の読み込み時に予算へ戻す。
 if(run.funds>fundLimit){
  run.sharedFactor+=run.funds-fundLimit;
  run.funds=fundLimit;
 }
 for(const c of Object.values(run.conditions??{})){
  if(!c)continue;
  if(Number.isSafeInteger(c.factor)&&c.factor>0)run.sharedFactor+=c.factor;
  delete c.factor;
  delete c.haloSize;
 }
}
function allocateFunds(amount){
 if(!['shop','prep'].includes(run.phase)||!Number.isSafeInteger(amount)||!amount)return false;
 const budget=run.sharedFactor-amount,funds=(run.funds??0)+amount;
 if(!Number.isSafeInteger(budget)||budget<0||!Number.isSafeInteger(funds)||funds<0||funds>fundLimit)return false;
 run.sharedFactor=budget;
 run.funds=funds;
 battleHistory.step('allocate',{delta:amount});
 storeRun();
 return true;
}
function fundControls(onChange){
 const panel=node('div',undefined,'fundControls');
 const direction=node('select');
 direction.setAttribute('aria-label','配分の方向');
 direction.add(new Option('予算 → 軍資','1'));
 direction.add(new Option('軍資 → 予算','-1'));
 if(!run.sharedFactor&&run.funds)direction.value='-1';
 const label=node('label'),input=node('input');
 input.type='number';input.inputMode='numeric';input.min='1';input.step='1';input.value='1';
 input.setAttribute('aria-label','移動するRd');
 label.append(input,' Rd');
 const available=()=>direction.value==='1'?distributableFunds():run.funds??0;
 const max=button('全額',()=>{input.value=String(available());update()});
 const apply=button('配分する',()=>{
  if(!panel.isConnected||!input.validity.valid||!allocateFunds(Number(direction.value)*input.valueAsNumber))return;
  onChange();
 });
 function update(){
  input.max=String(available());
  max.textContent=direction.value==='1'&&available()<run.sharedFactor?'上限まで':'全額';
  input.disabled=max.disabled=available()<1;
  apply.textContent=direction.value==='1'?'配分する':'引き上げる';
  apply.disabled=input.disabled||!input.value||!input.validity.valid;
 }
 direction.onchange=()=>{input.value='1';update()};
 input.oninput=update;
 panel.append(direction,label,max,apply);
 panel.update=update;
 update();
 return panel;
}
// 敵編成欄と同じ内訳で計算する。開戦後に増える同行者や召喚は含めない。
function enemyStarTotal(stage){
 return enemyEntries(stage).reduce((sum,[i,count])=>{
  const unit=templates[i],kind=unitCategory(unit);
  // 開戦前の★を使う。カイルは参戦後の★３ではなく単独で★５。
  const stars=kind==='boss'?5:kind==='summon'?1:deploymentCost(unit,stage.taromanCost);
  return sum+count*stars;
 },0);
}
function stageClearReward(stage){
 return run?.level!==10&&stage?.ids?enemyStarTotal(stage)+(run?.level??0):0;
}
function collectorReward(slots){
 if(run?.level===10||!owns('collector'))return 0;
 let highest=0;
 for(const slot of slots)highest=Math.max(highest,unitStars(templates[run.owned[slot]]));
 return highest;
}
function clearRewardPreview(stage,slots){
 if(run.level===10)return '';
 const extra=collectorReward(slots);
 return 'クリア報酬 ＋'+(stageClearReward(stage)+extra)+'Rd'+'（ステージ＋'+run.level+'Rd'+(extra?'・取り立て人＋'+extra+'Rd':'')+'含む）';
}
function settleFactors(deployed,won,omikuji=0){
 // 前ステージの報酬を最終戦の戦績に残さない。
 if(run.level===10){delete run.clearPay;return}
 if(!won)return;
 const base=stageClearReward(run.stage);
 const collector=collectorReward(deployed);
 run.clearPay={level:run.level,levelBonus:run.level,base:base+omikuji+collector,omikuji,collector};
 // 戦闘後に抽選するため、獲得した取り立て人などは次戦から有効。
 const spoils=run.stage?.enemyRelics;
 if(spoils?.length){
  const missing=spoils.filter(k=>!owns(k));
  if(missing.length){
   run.clearPay.loot=pick(missing);
   acquireRelic(run.clearPay.loot);
  }else{
   run.clearPay.lootRd=5;
   run.clearPay.base+=run.clearPay.lootRd;
  }
 }
 run.sharedFactor+=run.clearPay.base;
}
function relicLootText(){
 const {loot,lootRd}=run.clearPay??{};
 return loot?'戦利品　'+relicBook[loot][0]+' を獲得':lootRd?'戦利品　全て所持済みのため予算＋'+lootRd+'Rd':'';
}
function clearPayText(){
 if(!run.clearPay)return '';
 // 精算済みの旧セーブには、当時の内訳をそのまま表示する。
 const {level,levelBonus,base=level,halo,overflow,sharedAwards,omikuji,collector}=run.clearPay;
 const extras=[levelBonus&&'ステージ＋'+levelBonus+'Rd',collector&&'取り立て人＋'+collector+'Rd',omikuji&&'おみくじ＋'+omikuji+'Rd',run.clearPay.lootRd&&'敵レリック重複＋'+run.clearPay.lootRd+'Rd'].filter(Boolean);
 return 'クリア報酬 ＋'+base+'Rd'+(extras.length?'（'+extras.join('・')+'含む）':'')+(halo?'　ヘイロー ＋'+halo+'Rd':'')+(overflow?'　超過分 ＋'+overflow+'Rd':'')+(sharedAwards?(collector===undefined?'　★１・★２分 ＋':'　蘇生失敗時の返却 ＋')+sharedAwards+'Rd':'')+(run.clearPay.loot?'　'+relicLootText():'');
}
function assignRouteShops(routes,level){
 if(level<1||level>lastRequestReturn||!routes.length)return;
 const shops=level===lastRequestReturn?['clinic','niji']:['regular','clinic','niji'];
 for(const stage of routes)stage.shopKind=pick(shops);
}
function isClinic(stage=run?.stage){return stage?.shopKind==='clinic'}
function isNiji(stage=run?.stage){return stage?.shopKind==='niji'}
function offersRequests(stage=run?.stage){return !isClinic(stage)&&!isNiji(stage)}
function shopIcon(stage=run?.stage){
 const icon=node('i',undefined,'shopIcon '+(isClinic(stage)?'clinic':isNiji(stage)?'niji':'regular'));
 icon.setAttribute('aria-hidden','true');
 return icon;
}
function shopName(stage=run?.stage){return isClinic(stage)?'死神の宿':isNiji(stage)?'左沢 虹の店':'未未の店'}
function treatmentPrice(stage=run?.stage){return isClinic(stage)?2:isNiji(stage)?10:7}
function routeShopLabel(stage){
 const clinic=isClinic(stage),niji=isNiji(stage);
 const label=node('div',undefined,'routeShop'+(clinic?' clinic':niji?' niji':''));
 label.append(shopIcon(stage),node('b',shopName(stage)),
  node('span',(clinic?'診療所':niji?'レリック販売':'依頼・派遣')+' ／ 治療'+treatmentPrice(stage)+'Rd'));
 return label;
}
function prepareRunEconomy(){
 // 旧版の未選択報酬は、元のレリック候補を含む店に一度だけ移行する。
 prepareFunds();
 run.relicPurchases??=0;
 updateRequestDeadlines();
 if(run.level===lastRequestReturn){
  // 旧セーブでも既存の左沢・トキのルートと購入済みの在庫は変更しない。
  if(['route','prep'].includes(run.phase)){
   assignRouteShops((run.routes??[]).filter(offersRequests),run.level);
   if(run.phase==='prep'&&run.stage&&offersRequests())assignRouteShops([run.stage],run.level);
  }else if(run.phase==='shop'&&offersRequests()&&!run.rewardRelic&&!run.shop?.stock?.length){
   (run.stage??={}).shopKind='clinic';
   if(run.shop)delete run.shop.requests;
  }
 }
 if(run.phase==='shop'&&run.clearPay?.level!==run.level)settleFactors(new Set(run.party),true);
 if(run.phase!=='shop')return;
 // 旧版で入店済みのセーブは、残っている在庫を左沢に引き継ぐ。
 if(offersRequests()&&(run.rewardRelic||run.shop?.stock?.length&&!run.shop.requests)){
  (run.stage??={}).shopKind='niji';
 }
 if(offersRequests()){
  run.shop??={stock:[],page:'requests'};
  run.shop.requests??=newRequests();
  return;
 }
 if(run.shop)return;
 if(isClinic()){
  run.shop={stock:[],page:'care'};
  return;
 }
 const pool=availableRelics();
 const first=pool.includes(run.rewardRelic)?[run.rewardRelic]:[];
 run.shop={stock:first.concat(sample(pool.filter(k=>!first.includes(k)),3-first.length))};
 delete run.rewardRelic;
}
const hireRules={price:2,pickup:50,pickupUnique:50,normalUnique:15,randomUnique:30};
function shopCandidates(random=false){
 const generic=basics.filter(i=>!templates[i].eventOnly),unique=pcs.filter(i=>canJoinLineup(i,run.owned));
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
function relicPricing(){
 const bought=Number.isSafeInteger(run.relicPurchases)?Math.max(0,run.relicPurchases):0;
 const interval=3;
 return {price:5+Math.floor(bought/interval),remaining:interval-(bought%interval)};
}
function relicPrice(){return relicPricing().price}
const starUpgradePrice=5,maxPartyStars=30,deploymentLimit=10;
const investmentDelay=2,investmentStars=2;
function reservedStars(){
 return Object.values(run.starInvestments??{}).reduce((sum,n)=>sum+n,0);
}
function canExpandParty(invest=false){
 const space=maxPartyStars-partyStarLimit()-reservedStars();
 return invest?run.level+investmentDelay<10&&space>=investmentStars:space>=1;
}
function expandParty(invest=false){
 if(run.phase!=='shop'||run.shop?.pendingHire||run.sharedFactor<starUpgradePrice||!canExpandParty(invest))return false;
 run.sharedFactor-=starUpgradePrice;
 if(invest){
  const due=run.level+investmentDelay,orders=run.starInvestments??={};
  orders[due]=(orders[due]??0)+investmentStars;
 }else run.starUpgrades=(run.starUpgrades??0)+1;
 battleHistory.step('buy',{key:invest?'starInvestment':'starUpgrade',relic:'',amount:invest?investmentStars:partyStarLimit(),cost:starUpgradePrice});
 sound.play('reward');
 return true;
}
function settleStarInvestments(report){
 const stars=run.starInvestments?.[run.level];
 if(!stars)return;
 delete run.starInvestments[run.level];
 const before=partyStarLimit();
 run.starUpgrades=(run.starUpgrades??0)+stars;
 const message='先行投資で出撃枠を拡張　★'+before+' → ★'+partyStarLimit();
 run.clearPay.expansion=message;
 report.push(message);
}
function buyRelic(key){
 const price=relicPrice();
 if(run.phase!=='shop'||!isNiji()||run.sharedFactor<price||!run.shop.stock.includes(key)||!availableRelics().includes(key))return false;
 run.sharedFactor-=price;
 acquireRelic(key);
 run.relicPurchases++;
 battleHistory.step('buy',{relic:key,cost:price,nextPrice:relicPrice(),purchases:run.relicPurchases});
 sound.play('reward');
 return true;
}
function treatAtShop(slot){
 const price=treatmentPrice();
 if(run.phase!=='shop'||run.sharedFactor<price||!Number.isInteger(slot)||run.owned[slot]==null||dispatchOf(slot))return false;
 const c=unitCondition(slot);
 if(!c.hpMissing&&!c.ppMissing&&!c.depth)return false;
 const healed={hp:c.hpMissing,pp:c.ppMissing,depth:Math.min(1,c.depth)};
 run.sharedFactor-=price;
 c.hpMissing=c.ppMissing=0;
 c.depth=Math.max(0,c.depth-1);
 battleHistory.step('treat',{cost:price,...healed},slot);
 sound.play('reward');
 return true;
}


// 口調と表情は取引ごとに変える。演出で抽選用の乱数を進めない。
const clinicLines={
 welcome:['……そこに座れ。腕を出してくれ。','……名は聞かん。痛むところを言え。','……背を向けろ。肩の力を抜け。'],
 short:['……横になっていろ。しばらくは、ここで休め。'],
 HPB:['……動かしてみろ。まだ痛むか。','……指先に感覚が戻ったか。握ってみろ。'],
 PPB:['……ゆっくり息を吸ってみろ。','……どうだ。腹に力が入るだろう。'],
 treat:['……もういい。ゆっくり立ってみろ。','……少し歩いてみろ。もう痛むまい。','……今夜は休め。無理をするな。'],
 hire:['……待たせてある。連れていけ。'],
 pickup:['……知った顔のようだな。'],
 invest:['……二戦先だ。無事に戻ってこい。'],
 expand:['……もう一人、肩を貸せるな。'],
 transfer:['……備えはしておけ。']
};
const nijiLines={
 welcome:['おっ、その袋、いい音するっすねぇ。オイラがちょいと軽くしてあげるっすよ！','オイラの品揃え、圧倒的っしょ？　ささ、財布の紐をゆるめるっす！'],
 short:['その予算じゃ、オイラの取り分が圧倒的に足りないっす……。'],
 relic:['まいどっす！　オイラ、このチャリンって音がたまらなく好きなんすよねぇ。','圧倒的お買い得！　……オイラの仕入れ値？　それは黙秘するっす。'],
 hire:['紹介料、確かにいただいたっす！'],
 luna_viznar:['あ、ビシュナルくんっす。そこの人たちがうな重驕ってくれるらしいっすよ～？'],
 luna_salt:['ソルトくん！　そこの人たちが電車のデリバリーでお困りらしいっすよ！\n……というわけで、後はよろしく頼むっす！'],
 luna_aiou:['げっ、靉翁さん！？　……こ、このお金っすか？　今まさに拾得物の届けを書こうと……。'],
 luna_luster:['ラスターさん、やるなら外で頼むっす！　ここの備品、壊すとオイラの給料から引かれるんすよ！'],
 luna_taroman:['タローマン！？　待つっす！　ここで爆発させていいのは売り上げだけっす！'],
 pickup:['さっきの敵が今度は味方！　お金の力って圧倒的っすねぇ。'],
 invest:['今のうちに押さえれば、同じ値段で枠が倍っすよ！'],
 expand:['枠が増えたら雇用も増える。オイラも嬉しいっす！'],
 boost:['これでもうひと稼ぎできるっすね！'],
 treat:['健康はお金で買えるっす。領収書は出ないっすけど。'],
 transfer:['軍資に回しすぎるとオイラの売上が……いや、なんでもないっす！']
};
const shopLines={
 request:['……預かった連中は、仕事が済んだらきっちり帰す。','……話はついた。そいつらが戻るまで、無茶はするなよ。'],
 welcome:[
  '誇りだと？　フン、そんなもんは1クレジットの価値もありゃしねぇなぁ。',
  '……いらっしゃい。血のついた上着はそこで脱ぎな。椅子が汚れる。',
  '事情はいい。俺が聞いてんのは、アンタがいくら出せるかだ。'
 ],
 short:['……懐が寂しいなら、掲示板を見ていけ。報酬は仕事が済んでからだ。'],
 invest:['……二戦しのげ。そんときゃ倍の枠を用意しとく。'],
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
 transfer:['……配分はこれでいいな。戦いの前なら何度でも変えられるぞ。']
};
function sharedFactorDisplay(){
 const box=node('div',undefined,'sharedFactor');
 const value=node('strong',run.sharedFactor+'Rd');
 if(run.phase!=='event')value.id='sharedBalance';
 const funds=node('strong',(run.funds??0)+'/'+fundLimit+'Rd','fundBalance');
 box.append(ui.icon('factor'),node('span','予算'),value,node('span','軍資'),funds);
 box.setAttribute('aria-live','polite');
 return box;
}

function rosterManager(){
 const manager=node('div',undefined,'rosterManager');
 const count=node('strong','所持 '+run.owned.length+'人');
 const open=button('解雇',chooseDismissal);
 open.disabled=availableSlots().length<2;
 manager.append(count,open);
 return manager;
}

function dismissUnit(slot){
 if(!Number.isInteger(slot)||run.owned[slot]==null||dispatchOf(slot)||availableSlots().length<=1)return false;
 battleHistory.step('dismiss',{},slot);
 removeLostSlots([slot]);
 if(!run.party.length)run.party.push(availableSlots()[0]);
 return true;
}

function chooseDismissal(){
 if(document.querySelector('.dismissDialog'))return;
 const d=node('dialog',undefined,'dismissDialog');
 d.setAttribute('aria-labelledby','dismissTitle');
 const title=node('h2','仲間を解雇');
 title.id='dismissTitle';
 const reason='解雇する仲間を選んでください。';
 const list=node('div',undefined,'dismissList'),detail=node('p','');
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
 availableSlots().forEach(slot=>{
  const member=runMember(slot),{hp,maxHP,pp,c}=nextDeployment(slot);
  const row=button('',()=>{
   chosen=slot;
   for(const el of list.children)el.setAttribute('aria-pressed',String(el===row));
   confirm.disabled=false;
   detail.textContent=(slot+1)+'. '+member.name+' を解雇します。';
  });
  const info=node('span',member.name);
  info.append(node('small',(run.party.includes(slot)?'出撃':'控え')+'　HP '+hp+'/'+maxHP+'　PP '+pp+'　深度 '+c.depth));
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
 const shop=run.shop,clinic=isClinic(),niji=isNiji();
 const header=node('header',undefined,'shopHead'),title=node('div',undefined,'shopTitle');
 const stage=node('small','STAGE '+String(run.level).padStart(2,'0')+' CLEAR');
 stage.prepend(ui.icon('trophy'));
 title.append(shopIcon(),stage,node('h1',shopName()));
 const leave=button('店を出る',()=>{if(active()&&!leave.disabled)rewardDone()},'primary');
 leave.append(ui.icon('forward'));
 const manager=rosterManager();
 header.append(title,node('div',clearPayText(),'shopPay'),manager,sharedFactorDisplay(),leave);
 const layout=node('div',undefined,clinic?'shopLayout clinicShop':niji?'shopLayout nijiShop':'shopLayout');
 const counter=node('section',undefined,'shopCounter'),room=node('div',undefined,'shopRoom');
 const merchant=node('div',undefined,'shopMerchant');
 merchant.setAttribute('aria-hidden','true');
 room.append(merchant);
 const dialog=node('div',undefined,'shopDialog'),line=node('p'),receipt=node('div',undefined,'shopReceipt');
 dialog.setAttribute('role','status');
 dialog.append(node('b',clinic?'トキ':niji?'左沢 虹':'公 未未'),line,receipt);
 counter.append(room,dialog);
 const rack=node('section',undefined,'shopRack'),tabs=node('nav',undefined,'shopTabs'),list=node('div',undefined,'shopList');
 tabs.setAttribute('aria-label','ショップのメニュー');
 rack.append(tabs,list);
 layout.append(counter,rack);
 el.append(header,layout);
 const commonPages=['hire','care','give','party'];
 let page=commonPages.includes(shop.page)?shop.page:clinic?'care':niji?'goods':'requests';
 function active(){return run?.phase==='shop'&&run.shop===shop&&layout.isConnected}
 function speak(kind,message,icon){
  const lines=(clinic?clinicLines:niji?nijiLines:shopLines)[kind];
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
  header.querySelector('.fundBalance').textContent=run.funds+'/'+fundLimit+'Rd';
  speak(kind,message,icon);
  refresh();
 }
 for(const [id,caption,icon] of [['requests','依頼','book'],['goods','レリック','relic'],['hire','雇用','recruit'],['care','回復・治療','heart'],['give','軍資の配分','factor'],['party','編成','units']]){
  if((!niji&&id==='goods')||(!offersRequests()&&id==='requests'))continue;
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
  const present=availableSlots().length;
  manager.querySelector('button').disabled=present<2;
  // 長期派遣中の仲間だけが残った場合、クリア報酬で次戦の要員を雇えるようにする。
  leave.disabled=!present;
  if(!present)page='hire';
  for(const t of tabs.children){
   t.disabled=!present&&t.dataset.page!=='hire';
   t.setAttribute('aria-pressed',String(t.dataset.page===page));
  }
  const y=list.scrollTop,key=document.activeElement?.dataset.shopKey;
  list.replaceChildren();
  list.dataset.page=page;
  if(page==='goods'&&niji)goods();
  else if(page==='requests'&&offersRequests())renderRequests(list,complete,active);
  else if(page==='hire'){
   if(!present)list.append(node('p','残る仲間は全員派遣中です。次の戦闘に出る仲間を雇ってください。','shopHelp'));
   hires();
  }
  else if(page==='party')formation();
  else if(page==='give')allocation();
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
  if(enabled&&run.sharedFactor<cost)b.title='予算があと'+(cost-run.sharedFactor)+'Rd必要です';
  return b;
 }

 function allocation(){
  const budget=distributableFunds(),funds=run.funds??0;
  function transfer(amount){
   if(allocateFunds(amount)){
    const message=(amount>0?'予算 → 軍資':'軍資 → 予算')+'　'+Math.abs(amount)+'Rd';
    complete('transfer',message,ui.icon('factor'));
   }
  }
  function quickRow(direction,title,source,available,icon){
   const row=node('article',undefined,'shopRow shopAllocation'+(direction>0?' shopHire':''));
   const info=node('div',undefined,'shopInfo'),buttons=node('div',undefined,'shopControls');
   info.append(node('strong',title),node('p',source+'残高　'+(direction>0?run.sharedFactor:funds)+'Rd'));
   for(const key of [1,5,'all']){
    const all=key==='all',amount=all?available:key;
    const maxLabel=direction>0&&available<run.sharedFactor?'上限まで':'全額';
    const b=control((direction>0?'give-':'return-')+key,all?maxLabel:amount+'Rd',0,
     amount>0&&amount<=available,title+'　'+(all?maxLabel+' ':'')+amount+'Rd',()=>transfer(direction*amount));
    if(all)b.append(node('small',available+'Rd'));
    buttons.append(b);
   }
   row.append(ui.icon(icon),info,buttons);
   list.append(row);
  }
  quickRow(1,'軍資に配分','予算',budget,'units');
  quickRow(-1,'予算に戻す','軍資',funds,'factor');
  const custom=node('article',undefined,'shopRow shopAllocation shopCustom');
  const label=node('label',undefined,'shopInfo'),input=node('input');
  input.type='number';input.inputMode='numeric';input.min='1';input.max=String(Math.max(budget,funds));input.step='1';
  input.placeholder='0';input.setAttribute('aria-label','移動するRd');
  label.append(node('strong','金額を指定'),input,'Rd');
  const buttons=node('div',undefined,'shopControls');
  const give=control('give-custom','軍資へ',0,false,'指定額を軍資に配分',()=>transfer(input.valueAsNumber));
  const take=control('return-custom','予算へ',0,false,'指定額を予算に戻す',()=>transfer(-input.valueAsNumber));
  input.oninput=()=>{
   const amount=input.valueAsNumber,valid=Number.isSafeInteger(amount)&&amount>0;
   give.disabled=!valid||amount>budget;
   take.disabled=!valid||amount>funds;
  };
  buttons.append(give,take);
  custom.append(label,buttons);
  list.append(custom,node('p','軍資は最大'+fundLimit+'Rd。戦闘中に味方全員で使います。勝利後も残額を持ち越せます。','shopHelp'));
 }
 function formation(){
  const offer=node('article',undefined,'shopRow shopHire'),info=node('div',undefined,'shopInfo');
  const limit=partyStarLimit(),available=canExpandParty(),due=run.level+investmentDelay;
  const space=maxPartyStars-limit-reservedStars();
  info.append(node('strong','出撃枠の拡張'),node('p','現在 ★'+limit+' ／ 上限 ★'+maxPartyStars+'（最大'+deploymentLimit+'体）'));
  if(!available)info.append(node('p',reservedStars()?'予約分を含めて上限です。':'上限に達しました。'));
  const buttons=node('div',undefined,'shopControls');
  buttons.append(control('expand','即時 ★＋1',starUpgradePrice,available,'出撃枠を今すぐ★＋1',()=>{
   if(expandParty())complete('expand','出撃枠を拡張　★ '+limit+' → '+partyStarLimit(),ui.icon('units'));
  }));
  if(due<10){
   if(available)info.append(node('p',space<investmentStars?'先行投資には空きが★2必要です。':'先行投資はステージ'+due+'クリア時に反映。'));
   buttons.append(control('invest','先行投資 ★＋'+investmentStars,starUpgradePrice,canExpandParty(true),'ステージ'+due+'クリア時に出撃枠を★＋'+investmentStars,()=>{
    if(expandParty(true))complete('invest','ステージ'+due+'クリア時に★＋'+run.starInvestments[due]+'（予約合計）',ui.icon('units'));
   }));
  }
  offer.classList.add('starOffer');
  offer.append(ui.icon('units'),info,buttons);
  const grid=node('section',undefined,'formation');
  partyEditor(grid,()=>{
   storeRun();
   updateRunIcons();
   refresh();
  });
  list.append(offer,grid);
 }
 function hiredMember({slot,pickup}){
  const member=runMember(slot),bonus=recruitBudget(member);
  // 全所属扱いのユニットは含めず、実際の同僚にだけ反応する。
  const special='luna_'+member.type;
  const kind=niji&&member.squad==='LUNA隊'&&nijiLines[special]?special:pickup?'pickup':'hire';
  complete(kind,unitLabel(member)+' ／ '+member.name+' が加入'+(bonus?'　予算＋'+bonus+'Rd':''),unitFace(member));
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
  const {price,remaining}=relicPricing();
  if(shop.stock.some(key=>!run.relics.includes(key))){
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
  const text='HPB・PPBは各5回復。治療はHP・PP全快、崩壊深度を1軽減。';
  list.append(node('p',text,'shopHelp'));
  const order=[...run.party,...availableSlots().filter(i=>!run.party.includes(i))];
  for(const slot of order){
   const member=runMember(slot),{hp,maxHP,pp,maxPP,c}=nextDeployment(slot);
   const row=node('article',undefined,'shopRow shopMember'),info=node('div',undefined,'shopInfo');
   const name=node('strong',member.name);
   name.prepend(node('small',run.party.includes(slot)?'出撃':'控え'));
   info.append(name);
   const controls=node('div',undefined,'shopControls');
   const stats=node('p');
   stats.append(node('span','HP '+hp+'/'+maxHP),node('span','PP '+pp+'/'+maxPP),node('span','深度 '+c.depth));
   info.append(stats);
   for(const [key,stat] of [['hpMissing','HP'],['ppMissing','PP']]){
    controls.append(control(key+slot,stat+'B',1,c[key]>0,member.name+'の'+stat+'B',()=>{
     const amount=recoverBeforeStage(slot,key);
     if(amount)complete(clinic?stat+'B':'boost',member.name+'　'+stat+' ＋'+amount,unitFace(member));
    }));
   }
   controls.append(control('treat'+slot,'治療',treatmentPrice(),c.hpMissing||c.ppMissing||c.depth,member.name+'を治療',()=>{
    if(treatAtShop(slot))complete('treat',member.name+'　全快 ／ 深度 '+c.depth,unitFace(member));
   }));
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
 speak(run.sharedFactor<hireRules.price?'short':'welcome');
 refresh();
}
