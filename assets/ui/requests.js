'use strict';

// 名前・判定項目・目標値の基準。各段から1件ずつ掲示して店を出るまで固定する。
const requestBoard=[
 [
  ['港の荷下ろし','力技',10],['巡回代行','察知',10],['街角の聞き込み','話術',10],
  ['速達便','俊敏',10],['写真の照合','観察眼',10],['廃品の仕分け','知識',10],
  ['…あいつどこ行った？','幸運',10]
 ],
 [
  ['密売人の尾行','隠密',16],['盗聴器の修理','技術',16],['証人の護衛','耐久',13],
  ['取引現場の威嚇','威圧',16],['偽証の見極め','読心',16],['暗号文の解読','閃き',16]
 ],
 [
  ['瓦礫の撤去','力技',40],['地下道の一斉捜索','察知',40],['区画の停電復旧','技術',40],
  ['逃走車の追跡','俊敏',40],['資料庫の復元','知識',40],['倉庫街の夜警','耐久',32]
 ]
];
function dispatchOf(slot){return run.conditions?.[slot]?.dispatch}
function availableSlots(){return run.owned.map((_,i)=>i).filter(i=>!dispatchOf(i))}
// 表示用のスロットだけを分け、派遣や所持データの添字は維持する。
function reserveGroups(){
 const reserves=[],away=[];
 for(const slot of run.owned.keys()){
  if(!run.party.includes(slot))(dispatchOf(slot)?away:reserves).push(slot);
 }
 return {reserves,away};
}
function dispatchLabel(job){return 'ステージ'+job.until+'クリアで帰還'}
function presentUnit(id){return run.owned.some((v,i)=>v===id&&!dispatchOf(i))}
function requestEstimate(slot,skill,eligible){
 const unit=ownedUnit(slot);
 const estimate=eventSkillEstimate(unit,skill,false,slot,{eligible:eligible??new Set([slot])});
 if(!estimate)return null;
 const {value,bonus,pp,dice,triple,score}=estimate;
 const base=value+bonus;
 const formula=base+'＋'+dice+'D6';
 return {formula:triple?'('+formula+')×3':formula,pp,score};
}
// 最終戦の準備に間に合うよう、最後のショップまでに帰還する。
const lastRequestReturn=9;
function requestReward(tier,duration){
 return [3,6,9][tier]+(duration-1)*[2,3,4][tier];
}
function requestTarget(base,tier,roll){
 const spread=[2,4,10][tier],low=Math.max(8,base-spread);
 return low+F(roll*(base+spread-low+1));
}
function newRequests(){
 if(run.level>=lastRequestReturn)return [];
 const slots=availableSlots();
 return requestBoard.map((pool,tier)=>{
  // 目標を先に抽選し、初級はその値に届きそうな技能を優先する。
  const targetRoll=rng();
  const candidates=pool.map(([name,skill,base])=>[name,skill,requestTarget(base,tier,targetRoll)]);
  const ready=tier===0?candidates.filter(([,skill,need])=>slots.some(i=>requestEstimate(i,skill)?.score>=need)):[];
  const [name,skill,need]=pick(ready.length?ready:candidates);
  const roll=rng();
  const duration=Math.min(lastRequestReturn-run.level,roll<.03?3:roll<.18?2:1);
  // 掲示時の金額を保存し、再表示や帰還時には抽選し直さない。
  const spread=tier+1;
  const reward=requestReward(tier,duration)+F(rng()*(spread*2+1))-spread;
  return {name,skill,need,reward,duration,team:tier===2};
 });
}
function requestCheck(job,slots){
 const eligible=new Set(slots);
 const estimates=slots.map(i=>requestEstimate(i,job.skill,eligible));
 const valid=job.duration>=1&&run.level+job.duration<=lastRequestReturn&&
    (job.team?slots.length>=2:slots.length===1)&&estimates.every(Boolean)&&slots.length<availableSlots().length;
 return {total:estimates.reduce((n,e)=>n+(e?.score??0),0),valid};
}
function dispatchRequest(job,slots){
 if(run.phase!=='shop'||!offersRequests()||!run.shop?.requests?.includes(job)||job.accepted||
    slots.length!==new Set(slots).size||slots.some(i=>!Number.isInteger(i)||run.owned[i]==null||dispatchOf(i))||
    !requestCheck(job,slots).valid)return false;
 const until=run.level+job.duration;
 job.accepted=slots.map(i=>unitKey(templates[run.owned[i]]));
 for(const i of slots)unitCondition(i).dispatch={
  name:job.name,start:run.level,until,skill:job.skill,need:job.need,reward:job.reward
 };
 run.party=fitParty(run.party);
 if(!run.party.length)run.party.push(availableSlots()[0]);
 return true;
}
// 判定は派遣した仲間の間だけで支援する。複数人でも目標と倍差報酬は依頼ごとに1つ。
function settleRequest({name,skill,need,reward},slots){
 const before=run.sharedFactor;
 const pp=slots.map(i=>nextDeployment(i).pp);
 const ev={silent:true,eligible:new Set(slots)};
 const team=slots.length>1;
 if(team)ev.groupRolls=new Map();
 const results=slots.map(i=>resolveEventSkill(i,skill,null,team?0:need,false,ev));
 let total=results.reduce((n,r)=>n+r.total,0);
 if(team){
  for(const [i,{limit,reroll}] of ev.groupRolls){
   const r=results[slots.indexOf(i)];
   for(let n=0;n<limit&&total<need;n++){
    const next=reroll();
    total+=next.total-r.total;
    Object.assign(r,next);
   }
  }
  if(total>=need*2)run.sharedFactor++;
  if(total>=need&&slots.some(i=>ownedUnit(i).type==='shunya'))run.sharedFactor++;
 }
 const success=total>=need;
 if(success)run.sharedFactor+=reward;
 const paid=run.sharedFactor-before;
 const detail=skill+'　達成値 '+total+' / 目標 '+need+'　'+(total>=need*2?'倍差成功':success?'成功':'失敗');
 const rolls=results.map((r,n)=>{
  const cost=pp[n]-nextDeployment(slots[n]).pp;
  return ownedUnit(slots[n]).name+'　'+r.total+'（出目 '+r.detail+'）'+(cost?'　PP−'+cost:'');
 });
 return {name,detail,paid,rolls,total};
}
// 派遣情報はユニットの状態とともに移動するので、解雇やロストで番号が詰まっても追跡できる。
function returnDispatches(report,append=false){
 const groups=new Map();
 run.owned.forEach((_,i)=>{
  const job=dispatchOf(i);
  if(!job||job.until>run.level)return;
  const key=job.start+'/'+job.name;
  if(!groups.has(key))groups.set(key,{job,slots:[]});
  groups.get(key).slots.push(i);
  delete unitCondition(i).dispatch;
 });
 // 旧版で入店時にまだ派遣中だった分は、精算済みの結果に追記する。
 if(!append)run.requestResults=[];
 run.requestResults??=[];
 if(!append)run.pendingReturns=[];
 run.pendingReturns??=[];
 for(const {job,slots} of groups.values()){
  const {rolls,total,...result}=settleRequest(job,slots);
  run.pendingReturns.push({job,slots,total,paid:result.paid});
  run.requestResults.push(result);
  report.push('依頼「'+job.name+'」　'+rolls.join(' ／ '));
 }
 run.returnReport=run.requestResults.map(r=>'依頼から帰還「'+r.name+'」　'+r.detail+' ／ 予算＋'+r.paid+'Rd').join('　／　');
 if(groups.size&&!run.party.length)run.party.push(availableSlots()[0]);
}
// 旧版の受注済み依頼は報酬を維持し、未受注分だけ短縮後の額に合わせる。
function updateRequestDeadlines(){
 const remaining=lastRequestReturn-run.level;
 if(remaining<0||remaining>=3)return;
 if(run.phase==='shop'&&remaining>0)run.shop?.requests?.forEach((job,tier)=>{
  if(job.duration<=remaining)return;
  job.duration=remaining;
  if(!job.accepted)job.reward=requestReward(tier,remaining);
 });
 let overdue=false;
 for(const slot of run.owned.keys()){
  const job=dispatchOf(slot);
  if(!job||job.until<=lastRequestReturn)continue;
  job.until=lastRequestReturn;
  overdue=true;
 }
 if(overdue&&remaining===0&&run.phase==='shop'){
  const report=run.restReport??=[];
  returnDispatches(report,true);
  report.push(run.returnReport);
 }
}
// 結果の表示だけを行う。再描画時に判定や支払いを繰り返さない。
function showFieldReports(notices,box){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced&&notices.length)sound.play('reportStamp');
 notices.forEach((entry,i)=>{
  const {patient,slot,saved,lost,medic,skill,tries,total,job,members,paid}=entry;
  const success=job?total>=job.need:!lost;
  const card=node('article',undefined,'fieldReport '+(job?'returning':'resuscitation')+(success?'':' missed'));
  const cue=Math.min(i,5);
  card.style.setProperty('--cue',cue*.12+'s');
  const faces=node('div',undefined,'reportFaces');
  const party=job?members:[patient];
  for(const u of party.slice(0,3)){
   const img=unitFace(u);img.title=u.name;faces.append(img);
  }
  if(party.length>3)faces.append(node('small','+'+(party.length-3)));
  const body=node('div',undefined,'reportBody');
  const heading=node('strong',job?job.name:(slot+1)+'. '+patient.name);
  heading.prepend(node('small',job?'依頼帰還':'蘇生判定'));
  body.append(heading);
  let outcome;
  if(job){
   outcome=total>=job.need*2?'倍差成功':success?'成功':'失敗';
   const gauge=node('div',undefined,'reportGauge');
   gauge.style.setProperty('--score',Math.max(0,Math.min(100,total/job.need*100))+'%');
   body.append(node('span',job.skill+'　達成値 '+total+' ／ 目標 '+job.need),gauge);
   card.title=members.map(v=>v.name).join('、');
  }else{
   outcome=saved?'蘇生成功':'蘇生失敗';
   const detail=node('span',medic?medic+'　':'蘇生可能な仲間なし');
   if(medic)detail.append(node('span',skill+' '+total+' ／ 目標 '+entry.target+'（'+tries+'回目）','reportCheck'));
   body.append(detail);
   const trace=document.createElementNS('http://www.w3.org/2000/svg','svg');
   trace.setAttribute('viewBox','0 0 180 20');trace.setAttribute('aria-hidden','true');
   const line=document.createElementNS(trace.namespaceURI,'path');
   line.setAttribute('d','M0 11H20L24 8L28 11H35L40 18L45 1L50 14L55 11H80'+(saved?'L84 7L89 11H105L110 18L115 1L120 14L125 11H150L155 7L160 11H180':'H180'));
   trace.append(line);body.append(trace);
  }
  const stamp=node('div',undefined,'reportStamp');
  stamp.append(node('b',outcome));
  // 同時に押される印はまとめて一音。画面を離れたら鳴らさない。
  if(!reduced&&i===cue)stamp.addEventListener('animationend',event=>{
   if(event.animationName==='reportStamp'&&stamp.isConnected&&stamp.getClientRects().length)sound.play('reportStamp');
  },{once:true});
  if(job||lost)stamp.append(node('span',job?(paid?'予算 ＋'+paid+'Rd':'報酬なし'):saved?'深度5・ロスト':'ロスト'));
  card.append(faces,body,stamp);box.append(card);
 });
}
function renderRequests(list,complete,active){
 const jobs=run.shop.requests;
 function board(){
  list.replaceChildren(node('p','帰還時に探索判定。合計達成値が目標以上で報酬、倍差成功でさらに＋1Rd。失敗しても全員戻ります。','shopHelp'));
  const slots=availableSlots();
  jobs.forEach((job,tier)=>{
   const {name,skill,need,reward,duration,team,accepted}=job;
   const row=node('article',undefined,'shopRow requestRow'+(accepted?' sold':''));
   const info=node('div',undefined,'shopInfo');
   const title=node('strong',name);
   const required=team?2:1;
   const ready=slots.length>required&&slots.filter(i=>requestEstimate(i,skill)).length>=required;
   if(!accepted&&ready)title.append(node('small','派遣可','requestReady'));
   info.append(title,node('p',(team?'2人以上・合算':'1人')+' ／ '+skill+'　目標 '+need));
   const due=node('small',duration+'戦 ／ ステージ'+(run.level+duration)+'クリアで帰還');
   info.append(due);
   if(accepted){
    const names=run.owned.flatMap((_,i)=>dispatchOf(i)?.name===name&&dispatchOf(i).start===run.level?[ownedUnit(i).name]:[]);
    info.append(node('small','派遣中　'+names.join('、')));
   }
   const select=button(accepted?'派遣済み':'人選',()=>choose(job),'shopPrice');
   select.disabled=!!accepted;
   select.append(node('small','＋'+reward+'Rd'));
   row.append(ui.icon(['flag','star','units'][tier]),info,select);
   list.append(row);
  });
  if(slots.length<2)list.append(node('p','部隊に1人残してください。雇用した仲間も派遣できます。','shopHelp'));
  list.scrollTop=0;
 }
 function choose(job){
  const selected=new Set(),buttons=new Map();
  const {skill,need,team}=job;
  const available=availableSlots();
  const slots=available.map(i=>({i,estimate:requestEstimate(i,skill)})).filter(s=>s.estimate);
  const head=node('section',undefined,'requestHead');
  const back=button('戻る',board);
  const status=node('div',undefined,'shopInfo'),summary=node('p');
  summary.setAttribute('aria-live','polite');
  status.append(node('strong',job.name+' ／ '+job.duration+'戦'),summary);
  const accept=button('派遣する',()=>{
   if(active()&&accept.isConnected&&dispatchRequest(job,[...selected])){
    list.scrollTop=0;
    complete('request',job.name+'　'+selected.size+'人派遣 ／ ステージ'+(run.level+job.duration)+'クリアで帰還',ui.icon('forward'));
    list.querySelectorAll('.requestRow')[jobs.indexOf(job)]?.classList.add('dispatchSent');
   }
  },'shopPrice');
  accept.append(node('small','＋'+job.reward+'Rd'));
  head.append(back,status,accept);
  list.replaceChildren(head,node('p',skill+' ／ '+(team?'2人以上で合算':'1人を選択')+'。ステージ'+(run.level+job.duration)+'クリアで帰還し、その時点の補正・PPで判定します。部隊に1人残してください。','shopHelp'));
  const members=node('div',undefined,'requestMembers');
  if(slots.length<(team?2:1)||available.length<=(team?2:1))list.append(node('p','派遣できる仲間が足りません。雇用後にもう一度確認してください。','shopHelp'));
  list.append(members,node('p','派遣中は出撃・イベント参加・治療・解雇不可。帰還する戦闘まで睡眠回復もありません。目安は現在の能力で1D6を3.5として計算します。','shopHelp'));
  function update(){
   const {total,valid}=requestCheck(job,[...selected]);
   summary.textContent=selected.size+'人　達成値目安 '+Math.round(total*10)/10+' / 目標 '+need;
   summary.classList.toggle('ready',valid&&total>=need);
   accept.disabled=!valid;
   const order=[];
   for(const [i,b] of buttons){
    b.setAttribute('aria-pressed',String(selected.has(i)));
    const estimate=requestEstimate(i,skill,team?selected:undefined);
    b.querySelector('b').textContent=estimate.formula;
    order.push({i,b,score:estimate.score});
    b.disabled=available.length<2||team&&!selected.has(i)&&selected.size>=available.length-1;
   }
   order.sort((a,b)=>b.score-a.score||a.i-b.i);
   order.forEach(({b},i)=>{if(members.children[i]!==b)members.insertBefore(b,members.children[i])});
  }
  for(const {i,estimate} of slots){
   const u=runMember(i);
   const b=button('',()=>{
    if(selected.has(i))selected.delete(i);
    else{if(!team)selected.clear();selected.add(i)}
    update();
   });
   b.dataset.slot=i;
   const name=node('span',u.name);
   name.append(node('small',(run.party.includes(i)?'出撃中':'控え')+(estimate.pp?' ／ PP'+estimate.pp:'')));
   b.append(unitFace(u),name,node('b'));
   bindUnitDetails(b,()=>inspectMember(i));
   buttons.set(i,b);members.append(b);
  }
  update();list.scrollTop=0;
 }
 board();
}
