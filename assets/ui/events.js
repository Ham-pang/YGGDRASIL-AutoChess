'use strict';
const ydfStopTitle='YDFの職務質問';
// イベント図鑑の番号は登録順。新規イベントは続編も含めて必ず末尾に追加する。
const journeyEvents = [
 {id:'face', title:'あの顔を撃つのはあなた', render:renderFaceEvent},
 {id:'cart',title:'恐怖！暴走人食いトロッコ！！①',impactDice:3,cartHP:10,render:renderCartEvent},
 {id:'factoryCart',after:'cart',title:'恐怖！暴走人食いトロッコ！！②',impactDice:4,cartHP:15,render:renderCartEvent},
 {id:'districtCart',after:'factoryCart',title:'恐怖！暴走人食いトロッコ！！③',canStart:()=>!run.owned.includes(byKey.hamcel),impactDice:5,cartHP:20,render:renderCartEvent},
 {id:'wisdom',title:'知恵の試練',canStart:()=>!run.owned.includes(byKey.kagami),render:renderWisdom},
 {id:'socrates',title:'全てを知りし者',render:renderSocrates},
 {id:'eggChicken',title:'卵が先か鶏が先か',render:renderEggChicken},
 {id:'wall',title:'最強の壁①',render:renderWallEvent},
 {id:'wall2',title:'最強の壁②',after:'wall',render:renderWallEvent},
 {id:'ydfStop',title:ydfStopTitle,render:renderYdfStop,
  canStart:()=>run.level<9&&!run.owned.includes(byKey.aiou)},
 {id:'wall3',title:'最強の壁③',after:'wall2',render:renderWallEvent},
 {id:'fallenAngel',title:'駄目駄目な天使、駄天使',canStart:()=>!run.owned.includes(byKey.marina),render:renderFallenAngel},
 {id:'picking',title:'ピッキング',render:renderPicking,
  canStart:()=>!run.owned.some(id=>{
   const unit=templates[id];
   return unit.type==='cherry'||hasAffiliation(unit,'テセウス');
  })},
 {id:'lostCat',title:'猫ちゃん、こっちおいで！',canStart:()=>!run.owned.includes(byKey.hakurato),render:renderLostCat},
 {id:'collector',title:'取り立て人',canStart:()=>presentUnit(byKey.omerta),render:renderCollector},
 {id:'beauty',title:'美しくありたい①',seriesStart:true,render:renderBeauty,
  canStart:()=>!run.owned.some(i=>templates[i].eventOnly&&['girl','carol','workBot'].includes(templates[i].type))},
 {id:'beauty2',after:'beauty',title:'美しくありたい②',render:renderBeauty2,canStart:()=>presentUnit(byKey.girl)&&(!run.owned.some((_,i)=>dispatchOf(i))||availableSlots().length>=2)},
 {id:'beauty3',after:'beauty2',title:'美しくありたい③',render:renderBeauty3},
 {id:'handyman',title:'千里眼の便利屋',render:renderHandyman,
  canStart:()=>!run.owned.some(id=>id===byKey.seer||id===byKey.hayato)},
 {id:'unagi',title:'うなぎの時間です。',render:renderUnagi,
  canStart:()=>availableSlots().length>=2&&run.sharedFactor>=10},
 {id:'theft',title:'レリック泥棒',render:renderTheft,
  canStart:()=>run.relics.length>0&&!run.owned.includes(byKey.soboro)},
 {id:'sibling',title:'血の繋がっていない妹',render:renderSibling,
  canStart:()=>!run.owned.some(id=>isSister(templates[id]))},
];

function eventPool(events,seen){
 const pool=[];
 for(const e of events){
  if(seen.includes(e.id)||e.canStart&&!e.canStart())continue;
  if(e.after){
   if(!seen.includes(e.after)||run.skippedCartId===e.after)continue;
   if(e.after==='beauty'&&!run.beautyRescued)continue;
   if(e.after==='beauty2'&&run.beauty2Outcome!=='give')continue;
   if(e.after==='wall'&&run.wallOutcome!=='broken')continue;
   if(e.after==='wall2'&&!['broken','point'].includes(run.wall2Outcome))continue;
   pool.push(e); // A continuation gets two tickets in total.
  }else if(run.level<=3&&(e.id==='face'||e.id==='socrates'||e.seriesStart||events.some(next=>next.after===e.id))){
   pool.push(e);
  }
  pool.push(e);
 }
 return pool;
}

function advanceAfterRewards(){
 const seen=run.seenEvents??=[];
 const pool=eventPool(journeyEvents,seen);
 const event=pool.length?pick(pool):null;
 if(event){
  seen.push(event.id);
  run.event={id:event.id,block:0,line:0};
  run.phase='event';
  showRun();
 }else finishInterlude();
}

// 会話中は加入候補だけを保存。所持枠の変更はイベント終了時にまとめる。
function eventHire(id,name){
 run.event.invite={id,name};
}
function joinEventUnit(ev){
 const {id,name}=ev.invite;
 if(id===byKey.girl){
  const slot=recruitGirl(name);
  if(slot>=0)run.beautyRescued=true;
  return slot;
 }
 if(id===byKey.workBot)return recruitWorkBot();
 if(id===byKey.carol){
  const slot=recruitCarol();
  if(slot>=0){
   if(ev.part==='alias')unitCondition(slot).givenName=name;
   else delete unitCondition(slot).givenName;
  }
  return slot;
 }
 return run.owned.includes(id)?run.owned.indexOf(id):gainUnit(id);
}
function saveInterlude(){
 storeRun();
 updateRunIcons();
}
function battleNotice(replay,text){
 return !replay&&run.level===9?'次はボス戦のため、戦闘の変更はありません。':text;
}
// 分岐の説明は選択時点で読めるようボタン内に置く。判定や報酬処理はクリック時だけ行う。
function eventOption(label,effect,action,style){
 const b=button('',action,style);
 b.classList.add('eventOption');
 const note=node('small',undefined,'eventEffect');
 if(typeof effect==='string')note.textContent=effect;
 else for(const [key,title] of [['success','成功'],['failure','失敗']]){
  const line=node('span',undefined,key);
  line.append(node('em',title),node('span',effect[key]));
  note.append(line);
 }
 b.append(node('span',label,'eventLabel'),note);
 return b;
}
function relicGain(key){
 const [name,effect]=relicBook[key];
 return '【'+name+'】を獲得。'+effect;
}
function finishInterlude(){
 const ev=run.event;
 if(ev?.invite){
  const slot=joinEventUnit(ev);
  battleHistory.step('invitation',{key:unitKey(templates[ev.invite.id]),accepted:slot>=0},slot);
  delete ev.invite;
 }
 const {id,result}=run.event||{};
 if(id==='sibling'&&result){
  if(result.success)acquireRelic('notBrother');
  else for(let i=0;i<5;i++){
   const slot=gainUnit(byKey.sister);
   battleHistory.step('invitation',{key:unitKey(templates[byKey.sister]),accepted:slot>=0},slot);
  }
 }
 const ambush=id==='sibling'&&result&&!result.success?'sibling':
  id==='unagi'&&result?.refused?'unagi':
  id==='picking'&&result?.success===false&&!result.refused?'picking':
  id==='factoryCart'&&result?.success?'factoryCart':
  id==='socrates'&&result?.success===false?'socrates':
  id==='wall3'&&result?.outcome!=='detour'?'wall3':
  (id==='wall'||id==='ydfStop')&&result?.outcome==='fight'?id:null;
 battleHistory.eventResult(ev,ambush);
 delete run.event;
 run.level++;
 nextLevel(ambush);
}

const faceDialogue=[
 [
  '人通りのない道を歩いていたあなたは見知らぬモヒカンに声をかけられます。',
  '「お前！！！」',
  '「俺の顔を撃ってくれ！！！！！！！！！！！！！」',
  '「顔だ！！！顔面だ！！！！難しいこたァナンにもない！！！！！！」',
  '「要るんだ！！欲しいんだ！！！需要に供給だ！！！！」',
  '「顔にズドン！！！顔にドカン！！！飛び散るアレ!！！！」',
  '「むしろ撃たなきゃ困るんだッ！！！！」',
  '「ンンンンッ、カオッ！！カオカオカオ！！！！！」'
 ],[
  '「なぜ撃ってほしいかだって！？撃ってほしいからが理由だ！さぁ撃ってくれ！」',
  '「さぁ撃て！この忌々しいフェイスに！！俺には必要なんだ！！！」',
  '「膝でも肘でも背骨でもないぞ！！顔だカオ！！フェイスだフェイス！！！」',
  '「待つのは飽きた！！！もう待てんッ！！！顔面ショットが必須です！！！！」',
  '「ズドン！！ビシャッ！！イエイ！！！」'
 ],[
  'しかし、モヒカンに回り込まれた。',
  '「……どうした？なぜ顔を撃ってくれない！？」',
  '「気がとがめる？心配するな！！頼むから俺のこの忌々しい顔を撃ってくれ！」',
  '「鐘が鳴るとき！！それは顔を撃つときだ！！」',
  '「カーン！こんこん、どーなたー？私の顔を撃ってください！」'
 ],[
  'しかし、モヒカンに回り込まれた。',
  '「俺は歌を歌うぞ！！歌い終わったら撃ってくれ！！」',
  '「フーフフーンラララララー」',
  '「…ぐずぐずするな！！」'
 ]
];
const faceReplies=['「なぜ撃ってほしい？」','「意味が解らない」','「付き合いきれない」','「他をあたってくれ」'];

// A click outside the message can advance text, never a choice or another control.
function eventAdvanceTarget(event){
 if(event.target.closest('.eventHistory'))return;
 if(event.defaultPrevented||event.button!==0||$('unitPanel').open||$('relicPanel').open)return;
 if(event.target.closest('button,a,input,select,textarea,label,summary,details,.topbar,.guideHead,#runStrip,[role="button"]'))return;
 const root=$('guide').open?$('guide'):$('journey');
 if(root.hidden||(root===$('guide')&&!root.contains(event.target)))return;
 return root.querySelector('.alleyLine:enabled');
}

// The log belongs to this encounter only. Guide replays use their own transient ev.
function mountEventPanel(scene,art,panel,ev,replay){
 const entries=ev.chatLog??=[];
 const open=button('チャットログ',()=>{
  const dialog=node('dialog',undefined,'eventHistory');
  dialog.setAttribute('aria-label','チャットログ');
  const head=node('header'),list=node('ol');
  head.append(node('strong','チャットログ'),button('閉じる',()=>dialog.close()));
  for(const {speaker,line} of entries){
   const row=node('li');
   if(speaker)row.append(node('b',speaker));
   row.append(node('div',line));
   list.append(row);
  }
  dialog.append(head,list);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  list.scrollTop=list.scrollHeight;
 },'openEventHistory');
 open.setAttribute('aria-haspopup','dialog');
 open.disabled=!entries.length;
 // Advance the same messages as a click, including the timed memory stills.
 // A choice, name prompt or roll always returns control to the player.
 const skip=button('スキップ ▶▶',()=>{
  while(scene.isConnected){
   const next=scene.querySelector('.alleyLine:enabled,.memoryStill:enabled');
   if(!next)break;
   next.click();
   if(next.isConnected)break;
  }
 },'skipEvent');
 skip.title='次の選択肢まで進む。選択肢がなければイベントを終了';
 const tools=node('div',undefined,'eventTools');
 tools.append(open,skip);
 scene.append(art,panel,tools);
 let initial=true;
 return message=>{
  panel.append(message);
  const speaker=message.querySelector('b').textContent;
  const line=message.querySelector('span').textContent;
  const prior=entries.at(-1);
  const resumed=initial&&prior?.speaker===speaker&&prior.line===line;
  initial=false;
  if(resumed||!line||line===ev.report||['判定結果','捜索結果','被害','イベント結果','レリック獲得'].includes(speaker))return;
  entries.push({speaker,line});
  open.disabled=false;
  if(!replay)storeRun();
 };
}

function isReunionEvent(id){return id==='beauty2'||id==='beauty3'}
// セーブ再開・図鑑・スキップでも現在の台詞に合う曲を選ぶ。
function reunionMusic(id,{part,line=0}){
 if(id==='beauty2'){
  // 少女を引き渡すとき、または追手がいなくなったとき。
  if(part==='give'||(part==='flee'&&line>=6))return 'reunion';
 }else if(id==='beauty3'){
  // 「……じゃあ、今さっきロボットを動かしてるのは？」から結末まで。
  if((part==='truth'&&line>=11)||['accept','search','report','lost','found'].includes(part))return 'reunion';
 }
 return 'inquiry';
}
let beforeEventPreview=null;
function stopEventPreviewMusic(){
 if(beforeEventPreview!==null&&['inquiry','reunion'].includes(sound.currentScene))sound.scene(beforeEventPreview);
 beforeEventPreview=null;
}
function openEventGuide(){
 const body=guidePage('イベント図鑑');
 body.append(node('p','すべての選択肢を試せます。報酬やペナルティはランに反映されません。'));
 const list=node('div',undefined,'eventList');
 journeyEvents.forEach((event,i)=>{
  const card=button('',()=>{
   const page=guidePage('イベント図鑑',{label:'イベント一覧へ',open:openEventGuide});
   if(isReunionEvent(event.id))beforeEventPreview=sound.currentScene;
   event.render(page,true);
  });
  card.dataset.event=event.id;
  card.append(node('small','EVENT '+String(i+1).padStart(2,'0')),node('strong',event.title),node('span','再生 ▶'));
  list.append(card);
 });
 body.append(list);
}

function hasRangedAttack(unit){
 const moves=attackByUnit.get(attackUnitKey(unit));
 if(moves)for(const move of moves.values())if(move.tags.includes('遠隔'))return true;
 return false;
}
function renderFaceEvent(el,replay=false){
 const ev=replay?{block:0,line:0}:run.event;
 const save=()=>{if(!replay)saveInterlude()};
 const scene=node('section',undefined,'alleyScene');
 const art=node('div',undefined,'alleyArt');
 const actor=node('div',undefined,'alleyActor');
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 function resolve(shot){
  if(ev.ending)return;
  ev.ending=shot?'shot':'fled';
  ev.line=0;
  if(shot){
   if(!replay)acquireRelic('cursedFace');
   sound.play('shot');
  }else if(!replay)run.fatigue=true;
  save();
  actor.className='alleyActor '+ev.ending;
  panel.replaceChildren();
  setTimeout(draw,shot?480:320);
 }
 function draw(){
  if((!replay&&run?.event!==ev)||!scene.isConnected)return;
  const shot=ev.ending==='shot';
  const lines=!ev.ending?faceDialogue[ev.block]:shot
   ? ['「センキュー！！」','モヒカンは死んだ。なんだったんだ。','レリック獲得　忌々しい顔　／　'+relicBook.cursedFace[1]]
   : ['追ってくるモヒカンを振り切った。','妙に疲れた…','疲労　／　次の戦闘の最初の1R、味方全員の行動値−5。'];
  const line=lines[ev.line];
  const talking=line?.startsWith('「');
  actor.hidden=!!ev.ending;
  actor.classList.toggle('talking',!!talking);
  panel.replaceChildren();
  if(line){
   const last=!!ev.ending&&ev.line===lines.length-1;
   const next=()=>{
    if(last){if(replay)openEventGuide();else finishInterlude();return}
    ev.line++;
    save();
    draw();
   };
   const text=button('',next,'alleyLine');
   const title=node('b',talking?'モヒカン':last?'イベント結果':'路地裏');
   if(last&&shot)title.prepend(ui.relicIcon('cursedFace'));
   text.append(title,node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
   showMessage(text);
   return;
  }
  const ready=replay||availableSlots().some(i=>hasRangedAttack(templates[run.owned[i]]));
  const shoot=eventOption('顔を撃つ',relicGain('cursedFace'),()=>resolve(true),'primary');
  shoot.disabled=!ready;
  if(!ready)shoot.append(node('small','「遠隔」属性の攻撃を持つ仲間が必要'));
  const finalReply=ev.block===faceDialogue.length-1;
  panel.append(shoot,eventOption(faceReplies[ev.block],finalReply?'逃げ切る。次戦の最初の1R、味方全員の行動値−5。':'会話を続ける。あとでまた撃つか選べる。',()=>{
   if(finalReply){resolve(false);return}
   ev.block++;
   ev.line=0;
   save();
   draw();
  }));
 }
 draw();
}

const cartIntro=[
 ['街を歩いているとトロッコが暴走して走っているのを見かけます。','rush'],
 ['「ゴロゴロゴロゴロｗｗｗｗｗｗｗｗ」','rush','トロッコ'],
 ['そのトロッコの前方には人影が','rush'],
 ['「ふんふ～ん。僕はただの歩行者～」','walk','男性'],
 ['どうやら彼はトロッコの接近に気が付いていないようです。','walk'],
 ['あぁ～このままじゃあの男性がトロッコに轢かれてしまう！！！','rush'],
 ['「ふんふ～ん。僕には仕事も家族もいる～」','walk','男性'],
 ['「最近仕事では重要な役割を持たせてもらえて子供も生まれた～」','walk','男性']
];
const cartSaved=[
 ['ゴンガラガッシャーン','brake'],
 ['「うわああああ！？なに！？なに！？」','surprise','男性'],
 ['「あ…ありがとうございました。」','thanks','男性'],
 ['トロッコは止まり、男性はお礼をして立ち去った。','stopped']
];
const cartMissed=[
 ['ドン！！！！！','impact'],
 ['「うわああああ！」','fly','男性'],
 ['男性はトロッコに轢かれて吹き飛ばされました。','gone'],
 ['トロッコは走り去っていきました。','empty']
];

const factoryIntro=[
 ['工業地帯を歩いているとトロッコが暴走して走っているのを見かけます。','rush'],
 cartIntro[1],cartIntro[2],
 ['「うおおおおお！！！トロッコが迫ってきている！！！」','surprise','モヒカン'],
 ['「俺は今白線の上の安全地帯だけを歩いていてそこ以外はマグマって設定なんだ！！！」','walk','モヒカン'],
 ['「このままじゃ避けれねぇ～～～！！！」','walk','モヒカン'],
 ['「俺は一度決めたルールを破ることができねぇんだ！！！！」','walk','モヒカン'],
 ['「負けを認めたくねぇ～～～～～！！！！」','walk','モヒカン'],
 ['「ちくしょおおおお！！！！」','surprise','モヒカン'],
 cartIntro[1]
];
const factorySaved=[
 cartSaved[0],
 ['「あ！！！！！」','surprise','モヒカン'],
 ['「よくも俺を助けてくれやがったな！！！！」','surprise','モヒカン'],
 ['「ありがとう！！！！！！！」','thanks','モヒカン'],
 ['「俺は白線の上にいたから無事だったぜ！！！！！」','thanks','モヒカン'],
 ['「よし！！！金目の物を置いていけ！！！！」','ambush','モヒカン'],
 ['モヒカンは火炎放射器を取り出し襲い掛かってきた。','ambush']
];
const factoryMissed=[
 cartMissed[0],
 ['「うわらば！！！！！！」','fly','モヒカン'],
 ['モヒカンはトロッコに轢かれて吹き飛ばされました。','gone'],
 cartMissed[3]
];

const eventDeathRule='HP0以下で★2以下は蘇生判定、失敗でロスト。★3以上か、出撃できる最後の1人はHP1で復帰';
function eventDamageResult(unit,slot,hp,loss,replay,joining=false){
 const remaining=hp-loss,low=unitStars(unit)<=2;
 const report='HP '+hp+' → ';
 if(replay)return report+(remaining>0?remaining:low?'0（本編では蘇生判定）':'1（HP1で復帰）');
 const {maxHP,c}=nextDeployment(slot);
 c.hpMissing=maxHP-Math.max(1,remaining);
 if(remaining>0)return report+remaining;
 if(!low)return report+'1（HP1で復帰）';
 // 担当者は控えからも選べる。蘇生と支援に参加するのは担当者以外の出撃者だけ。
 const field=run.party.filter(i=>i!==slot&&!dispatchOf(i)).map(i=>({...runMember(i),hp:nextDeployment(i).hp}));
 field.push({...unit,slot,hp:remaining});
 const details=new Map(),saved=resolveRescues(field,details).get(slot);
 const r=details.get(slot);
 const check=r?r.medic+'の'+r.skill+' '+r.total+'／目標'+r.target+'（'+r.tries+'回目）':'蘇生役なし';
 if(saved)return report+'1（'+check+'・蘇生成功）';
 if(!joining&&availableSlots().length===1)return report+'1（出撃可能な最後の1人のためHP1で復帰）';
 removeLostSlots([slot]);
 if(!run.party.length&&availableSlots().length)run.party.push(availableSlots()[0]);
 return report+'0（'+check+'・蘇生失敗、ロスト）';
}
function renderCartEvent(el,replay=false){
 // A saved result may itself have just recruited Hamcel. Let that ending play out.
 if(!replay&&this.canStart&&!run.event.result&&!this.canStart())return finishInterlude();
 const {impactDice,cartHP}=this;
 const factory=this.id==='factoryCart';
 const district=this.id==='districtCart';
 const intro=district?districtIntro:factory?factoryIntro:cartIntro;
 const saved=factory?factorySaved:cartSaved;
 const missed=district?districtMissed:factory?factoryMissed:cartMissed;
 const ev=replay?{line:0}:run.event;
 const scene=node('section',undefined,'alleyScene cartScene');
 scene.dataset.event=this.id;
 const art=node('div'),panel=node('div',undefined,'alleyPanel');
 art.append(node('div',undefined,'street'),node('div',undefined,'pedestrian'),node('div',undefined,'minecart'),node('div',undefined,'impactFlash'),node('h1',this.title));
 if(district)addDistrictArt(art);
 panel.setAttribute('aria-live','polite');
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 const pool=replay?[...basics,...pcs]:run.owned;
 const rescueEffect=district?'ハムセル・デュシャンが加入。':factory?'次戦の敵にモヒカン（火炎放射器）1体を追加。':'予算＋3Rd。';
 const blockEffect='必ず救出。'+impactDice+'D6ダメージ（防御適用）。'+eventDeathRule+'。'+rescueEffect;
 const missedEffect=district?'女の子だけが助かり、ハムセルは加入しない。':'救出できず、報酬なし。';
 const attackEffect={success:rescueEffect,failure:missedEffect};
 const skipEffect=district?missedEffect:'報酬なし。続きのトロッコイベントは発生しない。';
 function candidate(slot){
  const unit=replay?templates[pool[slot]]:ownedUnit(slot),stats=derive(unit);
  return {unit,def:stats.def,wish:eventWish(unit,replay),hp:replay?stats.hp:nextDeployment(slot).hp};
 }
 function update(){
  if(!replay)saveInterlude();
  draw();
 }
 function resolve(action,slot){
  if(ev.result)return;
  let success=false,report='',reward='報酬なし';
  if(action!=='skip'){
   const {unit,def,hp,wish}=candidate(slot);
   if(action==='block'){
    sound.play('dice');
    const rolls=Array.from({length:impactDice},die);
    const total=rolls.reduce((a,b)=>a+b,0),formula=rolls.join('＋');
    success=true;
    const loss=Math.max(0,total-def-wish);
    const joining=district&&!replay&&!run.owned.includes(byKey.hamcel);
    const result=eventDamageResult(unit,slot,hp,loss,replay,joining);
    report=unit.name+' が受け止めた！　（'+formula+'）− 防御'+def+(wish?' − '+apostleCamps[unit.type].passive+wish:'')+' → '+loss+'ダメージ。'+result;
   }else{
    const {total,formula}=rollEventSkill(slot,'ダメージ',replay?unit:null,cartHP,false,ev);
    success=total>=cartHP;
    report=unit.name+' の攻撃！　'+formula+' ＝ '+total+'ダメージ。トロッコ HP '+cartHP+' → '+Math.max(0,cartHP-total);
   }
   if(success&&district){
    const owned=!replay&&run.owned.includes(byKey.hamcel);
    reward=owned?'ハムセル・デュシャンはすでに仲間です。':'★４ユニット ハムセル・デュシャンが仲間になった！';
    if(!replay&&!owned)eventHire(byKey.hamcel);
   }else if(success&&factory){
    reward='次の戦闘にモヒカン（火炎放射器）が敵として1体追加される。';
   }else if(success){
    reward='予算＋3Rd';
    if(!replay)run.sharedFactor+=3;
   }
  }
  if(!replay&&action==='skip')run.skippedCartId=ev.id;
  ev.result={success,report,reward};
  ev.line=0;
  delete ev.action;
  update();
 }
 function selectUnit(){
  const block=ev.action==='block';
  const select=node('select');
  select.setAttribute('aria-label','行動するユニット');
  if(!block)addSkillOptions(select,pool,'ダメージ',replay,undefined,ev);
  else pool.forEach((_,slot)=>{
   if(!replay&&dispatchOf(slot))return;
   const {unit,hp,def,wish}=candidate(slot);
   const stat='★'+unitStars(unit)+' ／ HP '+hp+' ／ 防御 '+def+(wish?' ／ 被ダメージ−'+wish:'');
   select.add(new Option((slot+1)+'. '+unit.name+'　'+stat,slot));
  });
  panel.classList.add('cartSelect');
  panel.append(node('b',block?impactDice+'D6ダメージ（防御適用）。'+eventDeathRule+'。':'トロッコのHPは'+cartHP+'。攻撃は1回だけ！'),select,
   button('戻る',()=>{delete ev.action;update()}),
   eventOption(block?'受け止める':'攻撃する',block?'必ず救出。'+rescueEffect:attackEffect,()=>resolve(ev.action,Number(select.value)),'primary'));
 }
 function draw(){
  panel.replaceChildren();
  panel.classList.remove('cartSelect');
  const result=ev.result;
  const direction=ev.target==='men'?'rush reverse':'rush';
  const ending=district?'hero':factory?'ambush':'stopped';
  const rescue=district?districtSaved[ev.target]:saved;
  const lines=result?[...(result.report?[[result.report,direction,'判定結果']]:[]),
    ...(result.success?rescue:missed),[result.reward,result.success?ending:'empty','イベント結果']]:intro;
  const [line,pose,speaker]=lines[ev.line]||[null,district&&!ev.target?'split':direction];
  art.className='alleyArt '+pose;
  if(!line){
   if(district&&!ev.target){
    for(const [target,label] of [['girl','女の子のトロッコに対応する'],['men','おじさん3人のトロッコに対応する']]){
     const other=target==='girl'?'おじさん3人':'女の子';
     panel.append(eventOption(label,'受け止めるか攻撃するかを選ぶ。成功すると'+other+'も助かり、'+rescueEffect,()=>{ev.target=target;update()}));
    }
    panel.append(eventOption('トロッコを見過ごす',skipEffect,()=>resolve('skip')));
    return;
   }
   if(ev.action){selectUnit();return}
   for(const [action,label,effect] of [['block','トロッコを受け止める',blockEffect],['attack','トロッコを攻撃する（'+cartHP+'ダメージ以上）',attackEffect]]){
    panel.append(eventOption(label,effect,()=>{ev.action=action;update()}));
   }
   panel.append(eventOption('見過ごす',skipEffect,()=>resolve('skip')));
   return;
  }
  const last=result&&ev.line===lines.length-1;
  if(/^(impact|brake|catchCart)\b/.test(pose))sound.play('hit');
  const next=()=>{
   if(last){if(replay)openEventGuide();else finishInterlude();return}
   ev.line++;
   update();
  };
  const text=button('',next,'alleyLine');
  text.append(node('b',speaker||(district?'ニュー・ハムセル・デュシャン地区':factory?'工業地帯':'街中')),node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  showMessage(text);
 }
 draw();
}

const districtIntro=[
 ['ニュー・ハムセル・デュシャン地区を歩いているとトロッコが暴走して走っているのを見かけます。','rush'],
 cartIntro[1],
 ['そのトロッコの前方にはなんと女の子が！！','girl'],
 ['「きゃああああ」','girl','女の子'],
 ['女の子は突然のトロッコにパニックになり動けません','girl'],
 ['そして','empty'],
 ['別の場所でもう一台のトロッコが！！！','rush reverse'],
 [cartIntro[1][0],'rush reverse','トロッコ'],
 ['そしてそのトロッコの先にはおじさんが！！','men one'],
 ['2人も','men two'],
 ['3人も','men'],
 ['トロッコは完全に別方向に行っていてあなたの位置からでは二つ同時に対処することができない！！','split']
];
const heroCatch=['通りすがりの英雄がトロッコを受け止めます。','catchCart'];
const heroStop=[
 ['「なぁに、気にするな。弱者を守るのは英雄の仕事の内だからな」','hero','英雄'],
 ['トロッコは英雄に受け止められ動きを止めます。','stopped']
];
const heroThanks=[
 ['「おぉい、そこのお前！よくやった。誉めてやろう。英雄直々にな。」','hero','英雄'],
 ['「俺の街の市民の命を救ったんだ。俺様直々に礼をしてやろう。」','hero','英雄']
];
const saveGirl=[
 ['「きゃあああああああ！」','girl','女の子'],heroCatch,
 ['「た、助かった…」','girl','女の子'],
 ['「ぐおおおお！お嬢さん！俺にかまうな！逃げるんだ！！」','catchCart','英雄'],
 ['「ありがとう…あぁ私この町に住んでいてよかった…」','girl','女の子'],
 ...heroStop
];
const districtSaved={
 girl:[
  cartSaved[0],['「あ、え…？た、助かった？」','girl','女の子'],
  ['しかしもう一台のトロッコはおじさんたちに突っ込む！','rush reverse'],
  ['「う、うわあああああ！」','men','おじさん'],
  [heroCatch[0],'catchCart reverse'],
  ['「は、ハムセル様だ！！！」','men','おじさん２'],
  ['「なんてことだ！俺たちをかばって！！！」','men','おじさん３'],
  ['「ぐおおおお！市民たちよ！俺にかまうな！逃げるんだ！！」','catchCart reverse','英雄'],
  ['「英雄！英雄！」','men','おじさん'],
  ['「この町に住んでてよかった～！」','men','おじさん２'],
  ...heroStop,...heroThanks
 ],
 men:[
  [cartSaved[0][0],'brake reverse'],
  ['「た、助かった！？」','men','おじさん'],
  ['「ありがてぇ…！」','men','おじさん２'],
  ['「死ぬかと思った。」','men','おじさん３'],
  ['しかしもう一台のトロッコは女の子に突っ込む！','rush'],
  ...saveGirl,...heroThanks
 ]
};
const districtMissed=[
 ...saveGirl,
 ['しかし、おじさんたちに向かったトロッコは止まりません。','rush reverse'],
 ['ドン！！！！！','impact men reverse'],
 ['「ぐわあああ！」','men toss first','おじさん３'],
 ['「ぐわあああ！」','men toss second','おじさん２'],
 ['「ぐわあああ！」','men toss third','おじさん'],
 ['おじさんたちはトロッコに轢かれて吹き飛ばされました。','gone reverse'],
 cartMissed[3],
 ['「クソォ！いくら俺様がスーパーな英雄でも救える命には限界がある。」','hero','英雄']
];

function addDistrictArt(art){
 const crowd=node('div',undefined,'crowd');
 for(let i=0;i<3;i++)crowd.append(node('div',undefined,'citizen'));
 art.append(crowd,node('div',undefined,'districtHero'));
 for(const side of ['leftLane','rightLane']){
  const lane=node('div',undefined,'lane rush '+side);
  lane.append(node('div',undefined,'street'),node('div',undefined,'minecart'));
  art.append(lane);
 }
}

// Include reserves when an event checks the player's affiliations.
function ownsAffiliation(tag){
 return !!run?.owned.some((i,slot)=>!dispatchOf(slot)&&hasAffiliation(templates[i],tag));
}

// 候補欄と実際の判定で共通。猫を捕まえるときは研究で得た魔性も対象外。
function girlSupport(slot,replay,ev){
 if(replay||ev?.id==='lostCat')return 0;
 const eligible=ev?.eligible;
 return run.owned.some((id,i)=>i!==slot&&!dispatchOf(i)&&(!eligible||eligible.has(i))&&(isBeautyUnit(templates[id])||i===run.researchSupport&&templates[id].type==='ushiro'))?2:0;
}
function eventCheckPassed(total,difficulty,below){return below?total<=difficulty:total>=difficulty}
function eventDice(skill,preview){
 if(!preview&&skill==='話術'&&owns('essentialism'))return 2;
 return !preview&&['知識','閃き'].includes(skill)&&owns('socrates')?3:1;
}
function eventWish(unit,replay){
 return replay||!isApostle(unit)?0:holyNightAllies(unit,availableSlots().map(i=>templates[run.owned[i]]));
}
// 技や相手を指定せずに成立する効果だけを扱う。戦場の常時効果・開戦処理・汎用AEは参照しない。
// 精神凌駕など時間制の効果も除く。候補一覧では消費・抽選せず、判定時にだけ処理する。
function isEventCombatCheck(skill){return ['ダメージ','命中','回避'].includes(skill)}
function eventCombatStats(unit,skill,slot,replay,ev=replay?null:run.event){
 const s=derive(unit),type=unit.type;
 if(!replay)prepareBattleStats({...unit,slot,side:0},s);
 const {hp,pp,rage}=replay?{...s,rage:unit.rage}:nextDeployment(slot);
 const roland=rolandBonus({...unit,s,hp,rageNow:rage}),extra=checkBonusDice(unit,rage);
 const names=[];
 if(skill==='ダメージ'){
  const [base,fixed]=strongestAttack(unit);
  const dice=base+extra,value=fixed+enhancement(unit,rage)+roland;
  const drugs=type==='ham'?(replay?1:drugFactor({...unit,side:0})):0;
  if(roland)names.push('強者の剛');
  if(drugs)names.push('増強アンプル・バーサーカー');
  const label=(drugs===2?dice+'D6＋2D6×2':(dice+(drugs?2:0))+'D6')+eventSigned(value);
  return {dice,value,drugs,hp,label,names,score:value+3.5*(dice+2*drugs)};
 }
 const used=ev?.combatUses?.[slot]??{};
 const evade=skill==='回避',key=evade?'evade':'hit';
 const hidden=evade&&type==='ushiro'&&!used.hidden;
 let value=(hidden?s.ss+(s.ssEvadeBonus??0):s[key])+roland+(isReactionType(unit)?enhanced(rage):0);
 let dice=(s[key+'Dice']??s.dice)+extra+Number(!replay&&owns(key+'Die'));
 let use=null,cost=0,certain=false;
 if(roland)names.push('繋網の羅');
 if(type==='kagami'){value+=4*kagamiStage(unit,rage);names.push('遍くあれど、いずこにもなし')}
 if(type==='kuro'){value+=facelessOpposedBonus;names.push('無貌の隷')}
 if(!evade&&['soboro','hayato'].includes(type)&&(used.outlaw??0)<2){
  value-=3;dice+=3;use='outlaw';names.push('無頼漢');
 }
 if(evade){
  if(['marina','soboro'].includes(type)&&!used.miracle){
   certain=true;use='miracle';names.push('奇跡');
  }else if(pp>=11&&((type==='marina'&&!used.foresight)||(type==='tomi'&&(used.foresight??0)<2))){
   certain=true;use='foresight';cost=11;names.push(type==='marina'?'奇跡の御業':'未来視');
  }else if(hidden){use='hidden';names.push('潜伏上手／SS')}
  else if(type==='courier'){dice+=2;names.push('オキニのローラーシューズ')}
  else if(type==='omerta'){value+=5;names.push('投足回避')} // イベント判定ではラウンドが経過しない。
  else if(type==='soboro'&&pp>=6){dice++;cost=6;names.push('とんずら')}
 }
 if(cost)names.push('PP'+cost);
 const label=certain?'確定回避':value+'＋'+dice+'D6';
 return {value,dice,label,names,score:certain?Infinity:value+3.5*dice,use,cost,certain,pp};
}
function eventSigned(value){return value>0?'＋'+value:value<0?'−'+(-value):''}
function eventCombatLabel({label,names,drugs},note=drugs?'反動あり':''){
 const details=[...names,note].filter(Boolean);
 return label+(details.length?'（'+details.join('／')+'）':'');
}
function rollEventDamage(slot,stats,replay){
 sound.play('dice');
 const {value,dice,drugs,hp}=stats;
 const rolls=Array.from({length:dice},die);
 let total=rolls.reduce((sum,v)=>sum+v,value),formula=rolls.join('＋')+eventSigned(value),recoil='';
 if(drugs){
  const amp=die(),berserk=die();
  total+=(amp+berserk)*drugs;
  const loss=hammerRecoil(drugs)+hammerRecoil(drugs),left=Math.max(1,hp-loss);
  if(!replay)unitCondition(slot).hpMissing+=hp-left;
  formula+='＋（'+amp+'＋'+berserk+'）'+(drugs===2?'×2':'');
  recoil='反動'+loss+' HP '+hp+' → '+left;
 }
 return {total,formula:eventCombatLabel({...stats,label:formula},recoil)};
}
function rollEventCombat(slot,unit,skill,replay,difficulty,below,ev){
 const stats=eventCombatStats(unit,skill,slot,replay,ev);
 if(skill==='ダメージ')return rollEventDamage(slot,stats,replay);
 const {value,cost,use,names}=stats,type=unit.type;
 // セーブしたイベントを再開しても残り回数を維持し、次のイベントには引き継がない。
 const uses=ev.combatUses??={};
 const used=uses[slot]??={};
 if(use)used[use]=(used[use]??0)+1;
 if(!replay&&cost)unitCondition(slot).ppMissing+=cost;
 if(skill==='回避'&&type==='ia'&&stats.pp>=2&&rng()<.3){
  if(!replay)unitCondition(slot).ppMissing+=2;
  names.push('ゴースト・オブ・ア・チャンス・PP2');
  stats.certain=true;
 }
 if(stats.certain)return {certain:true,formula:eventCombatLabel({...stats,label:'確定回避'})};
 let dice=stats.dice;
 if(!replay)run.owned.forEach((id,i)=>{
  if(i===slot||dispatchOf(i)||templates[id].type!=='taroman'||nextDeployment(i).pp<5||rng()>=.3)return;
  unitCondition(i).ppMissing+=5;dice+=3;names.push('共鳴・PP5');
 });
 const luck=eventLuck(unit,slot,replay,!replay&&owns('luck'));
 const failed=total=>!eventCheckPassed(total,difficulty,below);
 const check=eventCheck(slot,dice,luck,replay);
 let total=value+check.total,detail=check.detail;
 if(!replay&&type==='kuro')unitCondition(slot).bonus+=facelessRage;
 if(failed(total)){
  const retry=skill==='命中'&&type==='seer'?'鷹の目':({hamcel:'英雄',waku:'プロタゴニスト',aaron:'リテイク'})[type];
  if(retry&&(used.retry??0)<2){
   used.retry=(used.retry??0)+1;
   const n=dice+(retry==='英雄'?3:0),reroll=eventCheck(slot,n,luck,replay);
   total=value+reroll.total;
   detail+=' → '+retry+' '+n+'D6で再判定 '+reroll.detail;
  }else if(type==='roland'&&check.ones&&!below){
   const better=rareSpeciesRoll(check);
   if(!failed(value+better.total)){
    total=value+better.total;
    detail+=' → 希少種で出目1を6に変更';
   }
  }
 }
 const formula=eventCombatLabel({label:value+'＋'+dice+'D6（'+detail+'）',names});
 return {value,dice,total,detail,formula};
}
const tomiSkills=[
 {name:'そういう卑怯なのも、実は得意なのだ。',skills:['隠密','察知'],pp:6,fixed:9},
 {name:'わし様って愛されキャラだからなぁ～',skills:['話術','威圧'],pp:5},
 {name:'あ～見た見た。知っておる知っておる。',skills:['観察眼','知識'],pp:5}
];
// 探索技能の表示・並び順・判定で同じ補正を参照する。PP消費と抽選は判定を確定したときだけ行う。
const eventSkillBoosts={
 soboro:[{skills:['俊敏','隠密','話術','幸運'],pp:6,extraDice:3}],
 tomi:tomiSkills.map(p=>({...p,bonus:9})),
 seer:[{skills:['観察眼','察知'],pp:3,bonus:8}],
 kagami:[
  {skills:['力技','俊敏'],pp:5,bonus:12},
  {skills:['閃き'],bonus:8,retry:'スフィンクスの叡智',retries:2}
 ],
 jill:[
  {skills:['威圧','隠密'],bonus:4,retry:'恐怖は新時代の鐘を鳴らす',retries:1},
  {skills:['察知','俊敏'],pp:3,bonus:2,extraDice:1}
 ],
 suma:[{skills:['俊敏'],pp:3,bonus:3,extraDice:1}],
 shunya:[{skills:['力技','威圧','俊敏'],pp:2,bonus:10}],
 gaston:[{skills:['力技','威圧'],pp:3,bonus:6}],
 marina:[{skills:['幸運','閃き'],pp:3,bonus:6}],
 omerta:[{skills:['威圧'],bonus:8,retry:'本職のスゴ味',retries:2}],
 ushiro:[{skills:['観察眼'],expert:true,bonus:8}],
 hakurato:[{skills:['力技','察知'],expert:true,bonus:4}]
};
function eventSkillInfo(unit,skill,replay,slot){
 const boost=eventSkillBoosts[unit.type]?.find(p=>p.skills.includes(skill)&&(!p.pp||replay||nextDeployment(slot).pp>=p.pp));
 const value=boost?.fixed??(skill==='耐久'?unit.p?.[1]:derive(unit).exploration?.checks[skill]);
 const {bonus=0,pp=0,expert=false,extraDice=0}=boost??{};
 const note=boost?.retry??(expert?'エキスパート':(unit.type==='marina'?'天啓！ ':'')+'PP'+pp);
 const label=String(value)+(bonus&&extraDice?'＋'+bonus:bonus?'＋'+bonus+'（'+note+'）':'');
 return {value,label,bonus,pp,expert,extraDice,retry:boost?.retry,retries:boost?.retries,triple:triplesIntimidation(unit,skill,replay)};
}
// 判定前の目安は1D6＝3.5。確率支援は発動率で重み付けし、抽選・PP消費はしない。
function eventSkillEstimate(unit,skill,replay,slot,ev){
 const info=eventSkillInfo(unit,skill,replay,slot);
 if(!Number.isFinite(info.value))return null;
 const support=girlSupport(slot,replay,ev);
 const yell=replay?0:frontEventYell(slot,unit,ev?.eligible,true);
 const dice=eventDice(skill,replay)+support+info.extraDice;
 const score=(info.value+info.bonus+(dice+yell)*3.5)*(info.triple?3:1);
 return {...info,support,dice,score};
}
function canAttemptEventCheck(id,slot,replay,ev){
 return (replay||!dispatchOf(slot))&&!(ev?.id==='collector'&&id===byKey.omerta);
}
function addSkillOptions(select,pool,skill,replay,displayName=(u,slot)=>(slot+1)+'. '+u.name,ev,below=false){
 const choices=[],dice=eventDice(skill,replay);
 pool.forEach((id,slot)=>{
  if(!canAttemptEventCheck(id,slot,replay,ev))return;
  const unit=replay?templates[id]:ownedUnit(slot);
  if(isEventCombatCheck(skill)){
   const stats=eventCombatStats(unit,skill,slot,replay,ev);
   choices.push({slot,score:stats.score,text:displayName(unit,slot)+'　'+skill+' '+eventCombatLabel(stats)});
   return;
  }
  const estimate=eventSkillEstimate(unit,skill,replay,slot,ev);
  if(!estimate)return;
  const {label,pp,extraDice,triple,support,score}=estimate;
  const boost=extraDice?'＋'+extraDice+'D6（PP'+pp+'）':'';
  const stat=label+boost+'＋'+(dice+support)+'D6'+(support?'（魔性込み）':'')+(triple?'（合計×3）':'');
  choices.push({slot,score,text:displayName(unit,slot)+'　'+skill+' '+stat});
 });
 // 同値は所持順。選択値には元のスロットを残し、同名の仲間でも本人に消費・報酬を反映する。
 choices.sort((a,b)=>(below?a.score-b.score:b.score-a.score)||a.slot-b.slot);
 for(const {text,slot} of choices)select.add(new Option(text,slot));
}
function eventLuck(unit,slot,preview,lucky=false){
 if(unit.type!=='marina'||preview)return luckTier(unit,lucky);
 return luckTier({...unit,...nextDeployment(slot)},lucky);
}
function eventCheck(slot,dice,luck,preview,ev=run?.event){
 if(!ev?.silent)sound.play('dice');
 const uses=!preview&&ev&&owns('halo')&&(ev.haloUses??={});
 const parts=[];
 let total,ones,refund;
 for(;;){
  total=ones=refund=0;
  let fumble=false;
  for(let i=0;i<dice;i++){
   const record={faces:[]};
   total+=roll(1,luck,record);
   ones+=record.ones;refund+=record.refund;
   fumble||=record.fumble;
   const label=record.critical?'クリティカル！':record.fumble?'ファンブル！':'';
   parts.push(label+record.faces.map((n,j)=>n<0?'−'+(-n):j?'＋'+n:n).join(''));
  }
  if(fumble&&!preview&&run.owned[slot]===byKey.gaston&&ev){
   const retries=ev.gastonRetries??={};
   if((retries[slot]??0)<2){retries[slot]=(retries[slot]??0)+1;parts.push('リテイクで振り直し');continue}
  }
  if(!fumble||!uses||uses[slot]>=2)break;
  uses[slot]=(uses[slot]??0)+1;
  parts.push('光輪で振り直し');
 }
 return {total,ones,refund,detail:parts.join('、')};
}
function rollEventSkill(slot,skill,previewUnit=null,difficulty=0,below=false,ev=previewUnit?{}:run.event){
 const result=resolveEventSkill(slot,skill,previewUnit,difficulty,below,ev);
 if(result&&!previewUnit)battleHistory.step('check',{event:ev?.id,skill,difficulty,below,total:result.total,certain:!!result.certain,doubleSuccess:!!result.doubleSuccess},slot);
 return result;
}
function resolveEventSkill(slot,skill,previewUnit,difficulty,below,ev){
 ev??={};
 if(!previewUnit&&!canAttemptEventCheck(run.owned[slot],slot,false,ev))return null;
 const unit=previewUnit??templates[run.owned[slot]];
 if(isEventCombatCheck(skill))return rollEventCombat(slot,unit,skill,!!previewUnit,difficulty,below,ev);
 const {value,label,bonus,pp,expert,extraDice,triple,retry,retries}=eventSkillInfo(unit,skill,!!previewUnit,slot);
 if(!Number.isFinite(value))return null;
 if(pp&&!previewUnit)unitCondition(slot).ppMissing+=pp;
 const luck=eventLuck(unit,slot,!!previewUnit);
 const dice=eventDice(skill,previewUnit)+extraDice+girlSupport(slot,previewUnit,ev)+(previewUnit?0:frontEventYell(slot,unit,ev.eligible));
 const roll=()=>eventCheck(slot,dice,luck,!!previewUnit,ev);
 let {total:rolled,detail}=roll();
 // 合算依頼では全員の出目を見てから、失敗時にだけ本人の分を再判定する。
 const canExpert=(expert||unit.type==='ushiro')&&(previewUnit||!ev.expertUsed?.[slot]);
 const limit=retries??Number(canExpert);
 const score=n=>(value+bonus+n)*(triple?3:1);
 function reroll(){
  if(canExpert&&!previewUnit)(ev.expertUsed??={})[slot]=true;
  const next=roll();
  rolled=next.total;
  detail+=' → '+(retry??'エキスパート')+'再判定 '+next.detail;
  return {total:score(rolled),detail};
 }
 if(ev.groupRolls){
  if(limit)ev.groupRolls.set(slot,{limit,reroll});
 }else{
  for(let i=0;i<limit&&!eventCheckPassed(score(rolled),difficulty,below);i++)reroll();
 }
 if(!previewUnit&&unit.type==='kuro')unitCondition(slot).bonus+=facelessRage;
 const total=score(rolled);
 const doubleSuccess=!below&&difficulty>0&&total>=difficulty*2;
 const artisan=unit.type==='shunya'&&difficulty>0&&(below?total<difficulty:total>=difficulty);
 if(!previewUnit&&(doubleSuccess||artisan))run.sharedFactor+=Number(doubleSuccess)+Number(artisan);
 if(artisan)detail+='、職人：予算＋1Rd';
 const resultLabel=extraDice?label+'（技能強化込み・PP'+pp+'）':label;
 return {value,label:resultLabel,bonus,roll:rolled,total,dice,detail,triple,doubleSuccess};
}
function skillResult(success,doubleSuccess){
 return doubleSuccess?'倍差成功！ 予算＋1Rd':success?'成功！':'失敗';
}
function renderWisdom(el,replay=false){
 // An old save may predate the entry check. Preserve the ending if this trial just recruited Kagami.
 if(!replay&&!run.event.result&&!this.canStart())return finishInterlude();
 const intro=[
  'スヴァリンの事務所に訪れると誰もいない。',
  'いや、大きな猫のような生物が寝ている。',
  '「…………」',
  'えっと…誰かいるかな？',
  '話しかけると、スフィンクスが起き上がり話しかけてきた。',
  '「【食いしん坊がたくさん現れたローマの時代、な～んだ】？」',
  'え？？？？？？？？'
 ];
 const solved=[
  'パクパクス・ロマーナ！','「………………」','「成程……」',
  '「正解だ。お前を知恵ある者として認めよう、賢いニンゲン」',
  'どうやら正解だったようだ。',
  '「この私……『カガミ・カスレフティス』がお前たちの道を開こう」'
 ];
 const missed=[
  '「……フン。時間切れだ」','「答えは【パクパクス・ロマーナ】だぞ。愚かなニンゲン」',
  '…………（なんだこいつ）','スフィンクスは再び寝始めた。','スフィンクスのお気に召さなかったようだ。'
 ];
 renderSkillScene(el,replay,this,{
  intro,actorName:'カガミ',location:'スヴァリン警備事務所',difficulty:15,
  effect:{success:'カガミ・カスレフティスが加入。',failure:'報酬なし。'},
  skills:['閃き'],decline:'答えない',ending:r=>r.success?solved:missed,
  resolve(success,pool){
   if(!success)return {reward:'報酬なし'};
   const owned=!replay&&pool.includes(byKey.kagami);
   if(!owned&&!replay)eventHire(byKey.kagami);
   return {reward:owned?'カガミ・カスレフティスはすでに仲間です。':'カガミ・カスレフティスが仲間になった！'};
  }
 });
}

// The two characters overlap. Keep their contact point and shared baseline in one sprite.
function debatePair(){
 const pair=node('div',undefined,'debatePair');
 pair.setAttribute('role','img');
 pair.setAttribute('aria-label','卵を持つエッグラとニワトリを抱えたチキーラが額を突き合わせている');
 const sheet=new Image();
 sheet.onload=()=>{
  const strip=node('canvas');
  const width=209,height=206,cell=sheet.naturalWidth/2,scale=cell/width;
  strip.width=width*4;strip.height=height;
  const ctx=strip.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  // Source x/y and vertical padding in game pixels, measured from the front boot.
  const frames=[[0,0,0],[cell,0,0],[0,cell,6],[cell,cell,4]];
  frames.forEach(([x,y,pad],i)=>{
   const h=height-pad;
   ctx.drawImage(sheet,x,y,cell,h*scale,i*width,pad,width,h);
  });
  pair.replaceChildren(strip);
 };
 sheet.src='assets/images/sprites/egg-debate.png';
 return pair;
}

function renderEggChicken(el,replay=false){
 const intro=[
  ['市街地','あなたたちは２人の男が言い争いをしているところに出くわした。'],
  ['デブ','「タマゴはえらいっ！　誰がなんと言おうと　タマゴのほうがえらいっ！」'],
  ['モヒカン','「いーや、ニワトリのほうがだんぜんえらいっ！」'],
  ['デブ','「タマゴの美しさ愛らしさ……あのツルツルの美学がおまえにはわからんのかっ!?」'],
  ['モヒカン','「いーや！　なんと言われようと、タマゴはしょせんニワトリにはかなわんぞっ。ニワトリがいなければ、タマゴは生まれんのだからな！」'],
  ['デブ','「アホかお前は!?　ニワトリこそタマゴから生まれるにきまっとるぞ！」'],
  ['デブ','「……ん？」'],
  ['モヒカン','「んん？」'],
  ['デブ','「おお！　ちょうどいい所に来た！」'],
  ['デブ','「おまえら！　タマゴとニワトリ、どっちが好きだ？」'],
  ['デブ','「いーや、タマゴに決まっとる！」'],
  ['モヒカン','「ニワトリだろ？」']
 ];
 const replies={
  birth:[
   ['モヒカン','「なにぃ!?」'],
   ['デブ','「わははっ。そら見た事か！　タマゴの方が偉大なのだ！」'],
   ['モヒカン','「ムキーーッ！」'],
   ['デブ','「見所のある連中だ、貴様にはこいつをやろう！　ほれっ」']
  ],
  creation:[
   ['デブ','「なにぃ!?」'],
   ['モヒカン','「ワハハハハッ！　聞いたか！　こいつはニワトリだぞっ」'],
   ['デブ','「ぐぬぬぬぬ……」'],
   ['モヒカン','「なかなか話のわかるヤツだ、よし！　貴様にはこいつをやろう！」']
  ]
 };
 const ending=[
  ['市街地','二人の言い争いは続いた。あなたたちには見向きもしない。'],
  ['市街地','その場を後にすることにした……。']
 ];
 const ev=replay?{line:0}:run.event;
 const scene=node('section',undefined,'alleyScene eggDebate');
 const art=node('div',undefined,'alleyArt'),panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(debatePair(),node('h1',this.title));
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 function draw(){
  const key=ev.choice;
  const lines=key?[...replies[key],['レリック獲得',relicBook[key].join('　／　')],...ending]:intro;
  const gift=key&&ev.line===replies[key].length;
  if(gift&&!ev.result){
   ev.result={relic:key};
   if(!replay&&!owns(key))acquireRelic(key);
   sound.play('reward');
  }
  if(!replay)saveInterlude();
  panel.replaceChildren();
  const [speaker,line]=lines[ev.line]||[];
  scene.dataset.speaker=speaker||'';
  if(!line){
   for(const [choice,label] of [['birth','タマゴの方が好き'],['creation','ニワトリの方が好き']]){
    const answer=eventOption(label,relicGain(choice),()=>{
     if(ev.choice)return;
     ev.choice=choice;ev.line=0;draw();
    },'debateChoice');
    answer.dataset.choice=choice;
    panel.append(answer);
   }
   return;
  }
  const last=key&&ev.line===lines.length-1;
  function next(){
   if(last)return replay?openEventGuide():finishInterlude();
   ev.line++;draw();
  }
  const text=button('',next,'alleyLine');
  const title=node('b',speaker);
  if(gift)title.prepend(ui.relicIcon(key));
  text.append(title,node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  showMessage(text);
 }
 draw();
}

function renderFallenAngel(el,replay=false){
 const intro=[
  '道の真ん中で項垂れている女性がいる。',
  '「うぉぉ……マジでやっべぇ……」','「あ…！あの！！この辺で封筒みませんでした！？」',
  'いや……見てないけど……','「だよねぇ……」',
  '「………ぶしつけで悪いんですけど、探すの手伝ってくれません？」',
  '「あれ無くしたらマジでやばくて…助けると思って！！おねがーい！！」'
 ];
 const help=['「やったー！！書類は見つかんねーけどいい人は見つけた！！」',
  '「これくらいのB４の封筒なんですよ！勘だけどこの辺にあるはずなんです！！」',
  '（なんか調子いいなこいつ……しかも勘って……）'];
 const found=['「それだー！！！！！！」','「やったやった！！よかった～なんとかなった～！！！」',
  '「……中身、見てないですよね？」','見てない見てない、良かったな。',
  '「いや～これでコニーちゃんに怒られずに済む～！」','「あ！そうだ！お礼を上げます！！！」',
  '女性が念じると、頭上に違和感が…光輪？','「それがあると運がよくなりますよー！！じゃ！私急いでるんで！！」',
  '女性は早足で消えていった。'];
 const goodbye=['「そんな～！！！」','「光輪仕事しろ～！！！！」','彼女はまだ探し続けているが、あとにした。'];
 const missed=['「ひぃーん！見つかんないよー！！コニーちゃんに怒られる～！」','悪いけど、そろそろ行かないといけない。',...goodbye];
 const ignored=['急いでるんで',...goodbye];
 renderSkillScene(el,replay,this,{
  intro,help,actorName:'女性',location:'オフィス街',skills:['観察眼','察知'],difficulty:10,
  decline:'探すふり',relic:'halo',
  offerNote:'観察眼か察知で10以上なら【光輪】を獲得。失敗時は報酬なし。',
  effect:{success:relicGain('halo'),failure:'報酬なし。'},
  ending:r=>r.success?found:r.ignored?ignored:missed,
  expression(line,ev){
   if(ev.result){
    if(line===found[8]||line===ev.result.reward)return 'gone';
    if(!ev.result.success||line===ev.result.report)return 'tears';
    if(line===found[6])return 'happy blessing';
    return line===found[2]||line===found[3]?'awkward':'happy';
   }
   if(ev.helping)return line===help[0]?'happy':'awkward';
   return [intro[0],intro[1],intro[4]].includes(line)?'sad':'tears';
  },
  resolve(success){
   if(!success)return {reward:'報酬なし'};
   if(!replay&&!owns('halo'))acquireRelic('halo');
   return {reward:'レリック獲得　'+relicBook.halo.join(' ／ ')};
  }
 });
}

function renderPicking(el,replay=false){
 const intro=['外壁付近を歩いていると、一人の少女を見かけた。',
  '「っかしいなぁ～～、いつもはもっと上手く行くんじゃが～...」',
  '「のわっ！？...なんじゃ！テセウスじゃないのか！驚かせおって！」',
  '「おい！お主！わらわを驚かせたバツとしてお主がこの鍵を開けろ！わらわは見張っててやるから！」'];
 const opened=['ガチャッ','鍵を開けることに成功した。',
  '「おお！？お主マジで開けたのか！やるやん！」','「お礼にこれやるわ。ばいび～！」','少女は扉の向こうへと消えた。'];
 const failed=['なかなか開かない...','「あー、やっぱ難しい？わらわも苦戦したもん。」',
  '「...っておい！やばいぞ！テセウスの見張りじゃ！逃げろ！」','少女は一足先に逃げ出してしまった！'];
 const refused=['「ケチ！」','少女を無視して先へと進むことにした。'];
 renderSkillScene(el,replay,this,{
  intro,actorName:'チェリー',location:'外壁付近',skills:['技術'],difficulty:10,decline:'お断りだ',
  effect:{success:!replay&&!availableRelics().length?'通常レリックを全て所持しているため報酬なし。':'未所持の通常レリックをランダムに1つ獲得。',failure:'次戦の敵にテセウス構成員2体を追加。'},
  declineNote:'報酬なし。敵の増援もなし。',
  ending:r=>r.success?opened:r.refused?refused:failed,
  expression(line,ev){
   if(!ev.result)return line===intro[2]?'alarm':line===intro[3]||!line?'pout':'focus';
   if(line===ev.result.report||[opened[0],opened[1],failed[0]].includes(line))return 'lockCloseup';
   if(!line.startsWith('「'))return 'gone';
   if(ev.result.success)return 'joy';
   return ev.result.refused?'pout':line===failed[2]?'alarm':'focus';
  },
  resolve(success,pool,attempted){
   if(!attempted)return {refused:true,reward:'報酬なし'};
   if(!success)return {reward:'次の戦闘にテセウス構成員が敵として2体追加される。'};
   if(replay)return {reward:'未所持のランダムなレリックを1つ獲得（イベントレリックを除く）'};
   const relic=pick(availableRelics());
   if(!relic)return {reward:'対象のレリックはすべて所持している。'};
   acquireRelic(relic);
   return {relic,reward:'レリック獲得　'+relicBook[relic].join(' ／ ')};
  }
 });
}

function renderBeauty(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const rescue=skill=>({
  success:'少女を救出。名前を付けて仲間にできる。',
  failure:skill==='俊敏'?'力技かダメージ判定で撃退を試みる。':'担当者に3D6＋2ダメージ。'+eventDeathRule+'。少女は加入しない。'
 });
 const pool=replay?[...basics,...pcs]:run.owned;
 const actor=slot=>replay?templates[pool[slot]]:ownedUnit(slot);
 const scene=node('section',undefined,'alleyScene cartScene beauty');
 const art=node('div',undefined,'alleyArt'),panel=node('div',undefined,'alleyPanel');
 const bot=node('div',undefined,'beautyBot'),girl=node('div',undefined,'beautyGirl');
 art.append(bot,girl,node('div',undefined,'beautySteam'),node('h1',this.title));
 panel.setAttribute('aria-live','polite');
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);el.append(scene);
 function namedLines(girlName){
  const reading=girlName.normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  return [['「ぁ…'+reading+'？」','solo shy','少女'],['そうだ。「'+girlName+'」だ。','solo shy'],
   ['「…！ '+reading+'！ '+reading+'！」','solo smile',girlName],['……わかってんのかな？……まぁいいか。','solo smile']];
 }
 const smoke=pose=>[['あたり一面が真っ白の煙に覆われていきます。',pose+' fog'],['何も見えない。',pose+' white']];
 const lines={
  intro:[
   ['夜の道を歩いていると一人の少女が飛び出してきます。','solo run'],
   ['「ﾊｧ…ﾊｧ…ﾊｧ…」','solo run','少女'],
   ['そして少女の後ろからは2mはあろうロボットが現われ少女を追いかけています。','chase'],
   ['「ｸﾞﾓﾓ……」','chase','ロボット'],
   ['「キャッ」','shock','少女'],['少女はあなたにぶつかります。','shock'],
   ['ロボットは止まった少女に巨大な手を伸ばす。','reach shock']],
  skip:[['「きゃあああああ！！！！」','catch shock','少女'],
   ['あなたは少女がロボットに捕まるのを見送った。','catch shock'],
   ['何か事情はあったんだろうが、わざわざ介入することもない。','empty']],
  help:[['「ぁう！？」','reach shock rescue','少女'],
   ['少女の身を引き、ロボットの手から逃がした。','reach shock rescue'],
   ['「グボオオオオ！！！！」','angry','ロボット'],['ロボットは憤慨し、その巨大な腕を振り上げる。','angry']],
  escape:[['少女の手を引き逃げ出した。','chase'],['後ろでロボットが叫んでいるが追いつけないようだ。','solo run']],
  retry:[['少女の手を引き逃げ出した。','chase'],['しかしロボットはしつこく追いかけてくる。','chase'],['対処するしかないようだ。','angry']],
  get lost(){return [['ロボットは攻撃をものともせず乱暴に腕を振るってきた。','angry'],
   ['あなたは吹き飛ばされた。','angry impact'],[ev.damage,'angry','被害'],
   ['「きゃあああああ！！」','catch shock','少女'],['あなたが怯んでいる隙にロボットは少女を掴んだ。','catch shock'],
   ['直後、ロボットから大量の蒸気が噴き出す。','catch vent'],...smoke('catch'),
   ['煙が晴れた時、既にロボットと少女の姿はなかった。','empty'],['……助けられなかった。','empty']]},
  repel:[['「グボオオオオ！！」','broken','ロボット'],['ロボットはあなたの攻撃に大きくよろめいた。','broken'],
   ['損傷したロボットは蒸気を大量に吹き出します。','broken vent'],...smoke('broken'),
   ['煙が晴れた時、既にロボットの姿はなかった。','solo shy']],
  talk:['「ぁぅぅ……」','一体何があった？','「ぃった…ぃ？」','少女はあなたの言う事がわからないようだ。',
   '名前は？','「…な、ま…え？」','家はどこかわかるか？','「……？」','……困ったな。',
   '少女はあなたの腕を掴んでいる。','とりあえず連れて行くしかないようだ。','名前もないと呼びづらいな…',
   'いったん仮で名前を付けよう'].map(text=>[text,'solo shy',text.startsWith('「')?'少女':null]),
  get named(){return namedLines(ev.name)}
 };
 function go(part,report=''){
  Object.assign(ev,{part,line:0,report,method:null});draw();
 }
 function resolve(slot){
  const unit=actor(slot),skill=ev.method;
  const r=rollEventSkill(slot,skill,replay?unit:null,10,false,ev);
  const {total,doubleSuccess}=r;
  const formula=r.formula??(r.value+eventSigned(r.bonus)+'＋'+r.dice+'D6（'+r.detail+'）');
  const success=total>=10;
  const report=unit.name+'　'+skill+' '+formula+'＝'+total+' ／ 難易度10　'+skillResult(success,doubleSuccess);
  if(skill==='俊敏')return go(success?'escape':'retry',report);
  if(!success){
   sound.play('dice');
   const loss=Math.max(0,damage([3,2])-eventWish(unit,replay)),hp=replay?derive(unit).hp:nextDeployment(slot).hp;
   ev.damage=unit.name+' に3D6＋2で'+loss+'ダメージ　'+eventDamageResult(unit,slot,hp,loss,replay);
  }
  go(success?'repel':'lost',report);
 }
 function selectActor(){
  const skill=ev.method,select=node('select');
  select.setAttribute('aria-label',skill+'判定を行うユニット');
  addSkillOptions(select,pool,skill,replay,undefined,ev);
  const check=eventOption(skill+'判定',rescue(skill),()=>resolve(Number(select.value)),'primary');
  check.disabled=!select.length;
  panel.classList.add('cartSelect');
  panel.append(node('b',skill+'判定　難易度【10】'),select,button('戻る',()=>{ev.method=null;draw()}),check);
 }
 function nameEntry(){
  const input=node('input'),hint=node('b','名前を入力（5文字以内・漢字不可）');
  input.value=ev.suggestedName;input.setAttribute('aria-label','少女の名前');
  const confirm=()=>{
   const name=input.value.trim().normalize('NFC');
   if(!name||[...name].length>5||/[\p{Script=Han}\p{C}]/u.test(name.normalize('NFKC'))){
    hint.textContent='漢字を使わず、1～5文字で入力してください。';return;
   }
   ev.name=name;
   if(replay)beautyGuideName=name;
   else eventHire(byKey.girl,name);
   go('named');
  };
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();confirm()}};
  panel.classList.add('cartSelect');panel.append(hint,input,eventOption('この名前にする','入力した名前で少女が加入。続編の出現条件を満たす。',confirm,'primary'));
  input.focus();input.select();
 }
 function draw(){
  const part=ev.part||'intro',pages=lines[part].slice();
  if(ev.report)pages.unshift([ev.report,'angry','判定結果']);
  const end=['skip','lost','named'].includes(part);
  if(end)pages.push([ev.declined?'加入を断った。':ev.name?ev.name+'（少女）が仲間になった！':'報酬なし',ev.name?'solo smile':'empty','イベント結果']);
  const page=pages[ev.line];
  if(!page&&part==='talk')ev.suggestedName??=pick(['ポチ','アン','リア','やすこ','まと']);
  if(!replay)saveInterlude();
  panel.replaceChildren();panel.className='alleyPanel';
  art.className='alleyArt '+(page||pages.at(-1))[1];
  if(page){
   const last=end&&ev.line===pages.length-1;
   const next=button('',()=>{
    if(last)return replay?openEventGuide():finishInterlude();
    if(ev.line+1===pages.length&&['escape','repel'].includes(part))return go('talk');
    ev.line++;draw();
   },'alleyLine');
   next.append(node('b',page[2]||'中層・工業地帯'),node('span',page[0]),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
   showMessage(next);return;
  }
  if(part==='intro'){
   panel.append(eventOption('見過ごす','少女は加入せず、続編も発生しない。',()=>go('skip')),
    eventOption('少女を助ける。','逃走か撃退を選ぶ。成功で少女が加入。撃退に失敗すると担当者がダメージを受ける。',()=>go('help')));
   return;
  }
  if(part==='talk')return nameEntry();
  if(ev.method)return selectActor();
  for(const skill of part==='retry'?['力技','ダメージ']:['俊敏','力技','ダメージ']){
   const label=skill==='俊敏'?'少女を連れて逃げる。':'ロボットを撃退する';
   panel.append(eventOption(label+'（'+skill+'判定10）',rescue(skill),()=>{ev.method=skill;draw()}));
  }
 }
 draw();
}

let beautyGuideName;
function renderBeauty2(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const name=(replay&&beautyGuideName)||run?.girlName||'アン';
 const scene=node('section',undefined,'alleyScene cartScene reunion');
 const art=node('div',undefined,'alleyArt'),panel=node('div',undefined,'alleyPanel');
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);el.append(scene);
 const pages={
  intro:[
   ['いくつか分かったことがある。','happy'],
   ['少女は記憶がないというよりも、何も知らない生まれたての様だった。','happy'],
   ['それに驚くほど吸収が早い。少し教えただけで直ぐに色々な事を学習する。','happy'],
   ['いったい少女は何者なんだろうか。','happy'],
   ['それにあのロボットの事も。疑問は尽きない。','happy'],
   ['「アハハ……！」','happy',name],
   ['それに、少女を探している人がいるだろう。YDFに聞いてみることにした。','happy'],
   ['','',''],
   ['「なるほど、巨大なロボットに追われていた。」','guard wary','YDF'],
   ['「………ぅ、ん」','guard wary',name],
   ['少女はYDFを警戒している様子。まだ知らない人は恐ろしい様だ。','guard wary'],
   ['「名前も住所もわからない…と。人相から照合してみます。」','camera wary','YDF'],
   ['YDFは少女の顔を撮影し、端末を操作する。','camera wary'],
   ['「顔写真が一致しました。その子は捜索願が出ています。」','camera wary','YDF'],
   ['！！！！！！','camera wary'],
   ['「加納明博さんが加納華って娘の捜索届を出しています。」','guard wary','YDF'],
   ['そうか、少女は華って名前があったのか……。','shy'],
   ['「か…の？」','wary',name],
   ['少女は不安げにあなたの手をギュッと握りしめる。','wary'],
   ['「今から連絡を取ります。」','phone wary','YDF'],
   ['それから10分もしないうちに加納という医者が現れた。','doctor'],
   ['「あの…こちらで娘を保護していただいたと…」','doctor','加納'],
   ['「おお、華！無事だったかね？怪我はないか？」','reach wary','加納'],
   ['「……」','reach wary',name],
   ['少女はあなたの後ろに隠れています。','reach wary'],
   ['「彼が娘さんを保護したんですよ。なんでもロボットに追われていたとかで」','guard','YDF'],
   ['「あぁ…そうだったんですか…ありがとう。ほんとうに。華を助けていただいて…」','glad','加納'],
   ['「華の状態は…しばらく前からそうでして……以前、事故の後遺症……ショックで記憶喪失と幼児退行を患いまして」','doctor','加納'],
   ['「…それからというもの、何かあると飛び出してしまい…早くよくなってほしいのですが…ご迷惑をおかけしました。」','doctor','加納'],
   ['「華、帰ろう。こっちへおいで？」','reach wary','加納'],
   ['「ぅー」','reach wary',name],
   ['少女はあなたの背中にしがみついています。','reach wary']
  ],
  read:()=>[[ev.report,'doctor wary'],...(ev.passed?[
   ['加納という医者の言う事は正しいだろう。だが、どこか違和感を感じる。','doctor'],
   ['少女の様子は親が見つかったというのに、ひどく嫌がって見える。','wary']
  ]:[['よくわからなかった。','doctor wary']])],
  give:[
   ['「……」','tear',name],['少女は涙目であなたを見つめている。','tear'],
   ['親御さんが見つかってよかったな。','tear'],
   ['不安かもしれないけど、戻るのがきっといいはずだ。','tear'],
   ['きっとまた会えるから。','tear'],
   ['「……また？あ、える？」','tear',name],['うん。','tear'],
   ['少女は名残惜しそうにあなたの元から離れ加納のもとへ行きます。','reach tear'],
   ['「華、おかえり。さぁ帰ろうか。」','reach tear','加納'],
   ['「本当にありがとうございました。」','glad wave','加納'],
   ['「また…またね！」','wave',name],['あぁ、またね。','wave'],
   ['少女は加納に連れられ、家に帰っていった……。',''],
   ['……これでよかったんだよな。','']
  ],
  flee:[
   ['愚かな選択をした。','reach wary'],['少女の手を引き、交番から飛び出した。','getaway shock'],
   ['「きゃ、きゃああ！！」','getaway shock',name],
   ['後ろからYDFの叫ぶ声や加納という男の声が聞こえる。','getaway shock'],
   ['「きゃ、きゃは…あはは」','getaway laugh',name],
   ['あなたに手を引かれる少女は驚きながらも楽しげだ。','getaway laugh'],
   ['しばらくして、YDFの追手がいなくなった。','getaway shy'],
   ['「だ、ぃじょう…ぶ？」','getaway shy',name],
   ['……うん、大丈夫。','getaway shy'],['（取り返しのつかないことをしてしまった。）','getaway shy'],
   ['「ぁ…り…がと。」','getaway happy',name],['「こぁ…かった」','getaway tear',name],
   ['…………','getaway tear'],['でも、これで良かったんだよな。','getaway happy']
  ]
 };
 function go(part){ev.part=part;ev.line=0;draw()}
 function leave(part){
  if(replay)return openEventGuide();
  const slots=departures(part);
  run.beauty2Outcome=part;
  removeLostSlots(slots);
  if(!run.party.length&&availableSlots().length)run.party.push(availableSlots()[0]);
  finishInterlude();
 }
 function departures(part){
  return run.owned.flatMap((id,i)=>!dispatchOf(i)&&(part==='give'?id===byKey.girl:hasAffiliation(templates[id],'YDF'))?[i]:[]);
 }
 const reading={success:'少女の様子から手がかりを得て、選択に戻る。',failure:'情報を得ずに選択に戻る。再判定はできない。'};
 function choose(){
  const ydf=replay?'YDF所属ユニット':departures('flee').map(i=>ownedUnit(i).name).join('、');
  panel.append(eventOption(name+'を引き渡す。',name+'が離脱。「美しくありたい③」が出現候補に加わる。',()=>go('give')),
   eventOption(name+'を連れて逃げる。',name+'は残る。'+(ydf?ydf+'が離脱。':'離脱者なし。')+'続編は発生しない。',()=>go('flee')));
  if(!ev.report)panel.append(eventOption('読心（難易度12）',reading,()=>go('select')));
 }
 function select(){
  const pool=replay?[...basics,...pcs,byKey.girl]:run.owned;
  const actor=i=>replay?templates[pool[i]]:ownedUnit(i);
  const list=node('select');
  list.setAttribute('aria-label','読心判定を行うユニット');
  addSkillOptions(list,pool,'読心',replay,u=>u.type==='girl'?name:u.name);
  const check=eventOption('読心判定',reading,()=>{
   const i=Number(list.value),r=rollEventSkill(i,'読心',replay?actor(i):null,12);
   ev.passed=r.total>=12;
   ev.report=(pool[i]===byKey.girl?name:actor(i).name)+'　読心 '+r.value+'＋'+r.dice+'D6（'+r.detail+'）＝'+r.total+' ／ 難易度12　'+skillResult(ev.passed,r.doubleSuccess);
   go('read');
  },'primary');
  check.disabled=!list.length;
  panel.classList.add('cartSelect');
  panel.append(node('b','読心　難易度【12】'),list,button('戻る',()=>go('choice')),check);
 }
 const title=this.title;
 function draw(){
  if(!replay)saveInterlude();
  sound.scene(reunionMusic('beauty2',ev));
  const part=ev.part||'memory';
  panel.replaceChildren();art.replaceChildren();panel.className='alleyPanel';
  scene.classList.toggle('remember',part==='memory');
  if(part==='memory'){
   art.className='alleyArt';
   const still=button('',()=>{
    clearTimeout(timer);
    if(++ev.line===3)return go('intro');
    draw();
   },'memoryStill m'+ev.line);
   still.setAttribute('aria-label',['お腹を空かせた','オムライスに手を入れる','笑顔でスプーンを使う'][ev.line]+name+'（次へ）');
   art.append(still);
   const timer=setTimeout(()=>{if(still.isConnected)still.click()},3500);
   return;
  }
  const lines=part==='read'?pages.read():pages[part];
  const page=lines?.[ev.line];
  const [text,pose,who]=page||['','reach wary'];
  const arrival=pages.intro.findIndex(([line])=>line==='');
  const outside=part==='intro'&&ev.line<arrival;
  scene.classList.toggle('arriving',part==='intro'&&ev.line===arrival);
  art.className='alleyArt '+(outside?'approach ':'')+pose;
  const cast=['guard','camera','phone','doctor','glad','reach'].indexOf(pose.split(' ')[0]);
  if(cast>=0)art.append(node('div',undefined,'visitor v'+cast));
  if(cast<0?pose:pose.includes(' '))art.append(node('div',undefined,'child'+(cast>=0?' beside':'')));
  art.append(node('h1',title));
  if(part==='select')return select();
  if(!page)return choose();
  const last=ev.line===lines.length-1;
  const end=last&&(part==='give'||part==='flee');
  const next=button('',()=>{
   if(end)return leave(part);
   if(last)return go('choice');
   ev.line++;draw();
  },'alleyLine');
  next.append(node('b',who??(outside?'中層・通り':pose.includes('getaway')?'中層・路地':'YDF交番')),node('span',text.replaceAll('少女',()=>name)),node('small',end?(replay?'イベント一覧へ':'次のステージへ'):'次へ ▼'));
  showMessage(next);
 }
 draw();
}

function renderBeauty3(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const name=(replay&&beautyGuideName)||run?.girlName||'アン';
 const scene=node('section',undefined,'alleyScene cartScene reunion3');
 const art=node('div',undefined,'alleyArt'),panel=node('div',undefined,'alleyPanel');
 const title=this.title;
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);el.append(scene);
 const bot='ロボット',carol='キャロル';
 const pages={
  intro:[
   ['夜の道を歩いていると、少女が飛び出してきます。','runIn'],
   ['「ﾊｧ…ﾊｧ…ﾊｧ…」','runIn',name],
   ['そして少女の後ろからは2mはあろうロボットが現われ少女を追いかけています。','pursuit runIn'],
   ['「ｸﾞﾓﾓ……」','pursuit runIn',bot],
   ['「助けて！！」','pursuit plead',name],
   ['少女はあなたに抱き着いてきます。','plead closeUp'],
   ['少女！？','plead closeUp'],
   ['ロボットは足を止め、ゆっくりと巨大な手を伸ばす。','hesitate plead'],
   ['「キャア！まだ追ってきてる。」','hesitate plead',name],
   ['「ｸﾞ…ﾙ…」','hesitate',bot],
   ['ロボットは何か躊躇しているようだ。','withdraw'],
   ['「お願い…あなただけが頼りなの…あの化物を倒して…」','plead',name],
   ['んん、少女……記憶が戻ったのか？','plead'],
   ['「えぇ…そうよ。あなたのおかげよ…」','smirk',name],
   ['少女はあなたに力強く抱き着く。','smirk closeUp'],
   ['ロボットの手が迫ってくる。','hesitate plead']
  ],
  flee:[
   ['少女を連れて逃げ出した。','runIn'],['「ｸﾞ…ﾓ……」','withdraw',bot],['あれ…追ってこないな？','']
  ],
  fight:[
   ['「さぁ！アイツをやっつけて！」','plead',name],['ロボットに攻撃を加えようと構えた。','hesitate'],
   ['「ｸﾞ…ﾓ……」','withdraw',bot],['ロボットはそれを見て後ずさりして逃げて行った。','withdraw leaving'],
   ['あれ…様子が変だな。','']
  ],
  talk:[
   ['「…やっぱり頼りになる…信じてたわ…私のヒーロー…」','smirk',name],
   ['少女はずっとあなたに抱き着いている。','smirk closeUp'],
   ['少女…何があったか説明できる？','plead'],
   ['「あのロボットが追ってきて…私必死に逃げて…」','plead',name],
   ['「そうしたらあなたの姿が見えたの…私には、あなたしか、頼れる人がいないから…」','plead',name],
   ['家族はどうしたんだ？','cool'],
   ['「パパの事はどうでもいいの」','cool',name],
   ['「ねぇ…聞いて？」','smirk',name],
   ['「私ね…あなたのことが好きなの。愛してるの。」','smirk',name],
   ['は……？','smirk'],
   ['「あなたは、何度だって私を助けてくれる。…今日だって…これって、ロマンチックな運命だと思わない？」','smirk',name],
   ['「かっこいいわ、…お願い。あなたからも聞かせて。愛してるって言って」','smirk',name],
   ['少女は妖艶な笑みで顔を接近させてきます。','smirk closeUp'],
   ['ちょ、ちょっと待ってくれ！','smirk closeUp'],
   ['「どうしたの？照れてる？突然でびっくりしちゃった？」','smirk closeUp',name],
   ['「大丈夫。少しずつ慣らしていけばいいわ。これからもずっと一緒にいてくれるでしょ？」','smirk closeUp',name],
   ['少女の様子は明らかにおかしい。','smirk closeUp']
  ],
  alias:[
   ['記憶が戻るとこういう人だったんだな。','smirk'],['まぁ別に断る理由もないか。','smirk'],
   ['じゃあ、またよろしくな。','smirk'],['「えぇ！よろしくね。」','smirk',name]
  ],
  truth:[
   ['「……あら、もうわかっちゃったの？」','cool closeUp',name],
   ['少女はあなたから離れます。','cool'],
   ['「騙しててごめんなさい。でも、あなたを愛してるのは本当よ。」','smirk',name],
   ['「私の名はキャロル。事故で脳以外の全ての器官を機械化した全身サイボーグだったの。」','cool',carol],
   ['「加納先生のところでね。クローン技術を使えば、完全ナチュラルな体に戻れるって聞いて、クローンが出来上がるのを待ってた。」','cool',carol],
   ['「そしたら、私の身体が逃げ出したって聞いたじゃない？私はそれを追ってやっとの所で捕まえようとしたんだけど…」','cool',carol],
   ['「そこにあなたが現われたわ。最初はおじゃま虫だと思ったんだけど、あなた、あんなにも私を必死で守ってくれたじゃない。」','smirk',carol],
   ['「それを見て、私とあなたってほんとうにお似合いだと思ったのよ。」','smirk',carol],
   ['「だから、やり直そうって思ったの。」','smirk',carol],
   ['……つまり、あのロボットは元々お前の身体だったんだな。','cool'],
   ['「そういう事になるわね。でも、もうどうでもいいじゃない。こうして元の体に戻れたんだから」','cool',carol],
   ['……じゃあ、今さっきロボットを動かしてるのは？','cool'],
   ['「アッハッハ何を言わせたいの？私が少女で、あいつは化物、それでなにが問題があるというの？」','smirk',carol],
   ['「いくらクローンでも、脳を廃棄するのは可哀想だったからね。あげたのよ。」','cool',carol],
   ['「ねぇ、あんなに大事にしてくれたじゃない？あなたが望むなら何だってしてあげるわ。」','smirk',carol]
  ],
  accept:[
   ['……それでも、いいか。','cool'],['これから、よろしく。キャロル。','smirk'],['「えぇ！よろしくね。」','smirk',carol]
  ],
  search:[
   ['どいてくれ','cool'],['「きゃあ！！」','runIn',carol],['「どこにいくの！？」','plead',carol],
   ['あなたはロボットを探して走り始めた。','looking']
  ],
  lost:[['ロボットはついに見つからなかった。',''],['少女……ごめん。','']],
  found:[
   ['あなたはとある路地で小さく座り込んでいるロボットを見つけることに成功する。','huddle distant'],
   ['少女！！！','huddle'],['「ｸﾞﾓ…」','huddle',bot],
   ['ロボットはあなたを目視し、手を伸ばそうとするが','offerHand'],
   ['「ﾁﾞ､ｶﾞ…ｳ…ｺﾞ､ﾅｲﾃﾞ…」','offerHand',bot],
   ['腕を引っ込め、距離を取ろうとする。','huddle'],
   ['「ｸﾞ…ﾓ…ｶﾞﾗﾀﾞ…ﾁｶﾞｳ…少女、ｼﾞｬﾅｲ」','huddle',bot],
   ['大丈夫、姿なんて関係ない。少女は少女のままだよ。','huddle'],
   ['「…………」','huddle',bot],
   ['「………ｳﾞﾝ…ｳﾝ…ｱ､ﾘｶﾞﾄｳ」','offerHand',name],
   ['一緒に行こう。','offerHand'],['「……ｳﾝ」','offerHand',name],
   ['少女とこれからも一緒にいることにした。','offerHand']
  ]
 };
 const skills=['観察眼','察知','俊敏','幸運'];
 const searchEffect={success:'作業ボットが「'+name+'」の名前で加入。',failure:'見つからず、誰も加入しない。'};
 const options={
  intro:[[name+'を連れて逃げる。','flee','判定なしで逃げ切り、少女と話す。'],['ロボットを撃退する。','fight','戦闘なしでロボットが立ち去り、少女と話す。']],
  talk:[[name+'を受け入れる','alias','キャロルが「'+name+'」の名前で加入。'],['お前は誰だ','truth','正体を聞き、キャロルの加入かロボットの捜索を選ぶ。']],
  truth:[['キャロルを受け入れる。','accept','判定なしでキャロルが本名で加入。'],['ロボットを探す。','search','難易度15の捜索判定。成功で作業ボットが加入。失敗すると誰も加入しない。']]
 };
 const endings={alias:name,accept:carol,found:name,lost:null};
 function go(part){ev.part=part;ev.line=0;draw()}
 function finish(part){
  if(replay)return openEventGuide();
  finishInterlude();
 }
 function selectActor(skill){
  const pool=replay?[...basics,...pcs]:run.owned;
  const actor=i=>replay?templates[pool[i]]:ownedUnit(i);
  const list=node('select');
  list.setAttribute('aria-label',skill+'判定を行うユニット');
  addSkillOptions(list,pool,skill,replay,u=>u.name);
  const check=eventOption(skill+'判定',searchEffect,()=>{
   const i=Number(list.value),u=actor(i),r=rollEventSkill(i,skill,replay?u:null,15);
   ev.found=r.total>=15;
   ev.report=u.name+'　'+skill+' '+r.label+'＋'+r.dice+'D6（'+r.detail+'）＝'+r.total+' ／ 難易度15　'+skillResult(ev.found,r.doubleSuccess);
   go('report');
  },'primary');
  check.disabled=!list.length;
  panel.classList.add('cartSelect');
  panel.append(node('b',skill+'　難易度【15】'),list,button('戻る',()=>{delete ev.method;draw()}),check);
 }
 function draw(){
  if(!replay)saveInterlude();
  sound.scene(reunionMusic('beauty3',ev));
  const part=ev.part||'intro',lines=pages[part];
  const result=part in endings&&ev.line===lines.length;
  if(!replay&&result&&!ev.declined&&endings[part])eventHire(part==='found'?byKey.workBot:byKey.carol,endings[part]);
  const page=result?[ev.declined?'加入を断った。':endings[part]?endings[part]+'が仲間になった！':'報酬なし',lines.at(-1)[1],'イベント結果']:
   part==='report'?[ev.report,'looking','捜索結果']:lines[ev.line];
  const [text,pose,who]=page||lines.at(-1);
  const alley=part==='found'||part==='lost';
  const cls='alleyArt '+(alley?'backstreet ':'')+pose;
  // Keep the moving scenery alive while choosing a search skill and a unit.
  if(art.className!==cls){
   art.className=cls;art.replaceChildren();
   if(pose==='looking')art.append(node('div',undefined,'searchStrip'));
   if(/pursuit|hesitate|withdraw|huddle|offerHand/.test(pose))art.append(node('div',undefined,'returnBot'));
   if(/runIn|plead|smirk|cool/.test(pose))art.append(node('div',undefined,'returnCarol'));
   art.append(node('h1',title));
  }
  panel.replaceChildren();panel.className='alleyPanel';
  if(!page){
   if(part==='search'){
    if(ev.method)return selectActor(ev.method);
    for(const skill of skills)panel.append(eventOption(skill+'【15】',searchEffect,()=>{ev.method=skill;draw()}));
   }else for(const [label,to,note] of options[part])panel.append(eventOption(label,note,()=>go(to)));
   return;
  }
  const next=button('',()=>{
   if(result)return finish(part);
   if(part==='report')return go(ev.found?'found':'lost');
   if((part==='fight'||part==='flee')&&ev.line===lines.length-1)return go('talk');
   ev.line++;draw();
  },'alleyLine');
  next.append(node('b',who||(alley?'中層・路地':pose==='looking'?'捜索中':'中層・工業地帯')),
   node('span',text.replaceAll('少女',()=>name)),node('small',result?(replay?'イベント一覧へ':'次のステージへ'):'次へ ▼'));
  showMessage(next);
 }
 draw();
}

function renderCollector(el,replay=false){
 const limit=partyStarLimit(),amount=F(limit/2);
 const fallback=replay?'出撃枠の★上限÷2（端数切り捨て）を予算に加算。':
  '予算＋'+amount+'Rd（出撃枠★'+limit+'÷2、端数切り捨て）';

 const intro=['「悪いね、付き添ってもらって。」','いえ、大丈夫です。',
  '「時間を指定してるから予定を外せなかったんだ。」',
  '「借金の取り立てなんだけど、期限を超過しても平気だと思われると予後が悪いからね。」',
  'なるほど……','オメルタについていき、件の債務者の家についた。','ピンポーン','…………','反応がない。',
  '「……なるほどね。」','「居留守なんて、テセウスを舐めてるわけだ。」','オメルタが銃を取り出す。'];
 const help=['ちょ、ちょっと待ってください。','代わりに穏便に話を付けてきますよ。',
  '「……そうかい？まぁ君がそういうならそれでもいいけど。」','オメルタは銃をしまう。',
  '（なんでもう銃が出てくるんだよ、こえーよ）'];
 const forced=['オメルタは的確に蝶番を撃ち抜き、ドアを蹴破り部屋の中へ踏み込む。',
  '中にいた債務者は怯えた様子で震えている。','オメルタは銃を突きつけながら債務者を詰めていく。',
  '借金の回収は上手くいった。','「見苦しい場面を見せてすまなかったね。」','「用事も済んだし、行こうか。」',
  'テセウスに借金はしないようにしようと思った。'];
 const failed=['……反応はやはりない。','「やっぱりこうなったか。」',...forced];
 const peaceful=['インターホン越しに債務者を説得し、なんとか出させた。','「助かったよ。ありがとう。」',
  'それならよかったです。','「でもナメてる相手に優しくしてもつけあがるだけだよ。」','…………はい。',
  '穏便に借金の回収は上手くいった。'];
 renderSkillScene(el,replay,this,{
  intro,help,actorName:'オメルタ',location:'下層のスラム街',skills:['話術','威圧'],difficulty:15,
  watch:'見守る。',offer:'代わりに取り立てると提案する。',relic:'collector',
  watchFirst:true,watchNote:'判定なし。'+fallback,
  offerNote:'話術か威圧で判定。15以上で【取り立て人】を獲得。失敗なら'+fallback,
  effect:{success:'【取り立て人】を獲得。勝利時、出撃部隊の最大★数をクリア報酬に加算。',failure:fallback},
  ending:r=>r.success?peaceful:r.ignored?forced:failed,
  expression(line,ev){
   if(!ev.result){
    if(ev.helping)return ev.line<3?'armed':'calm';
    if(ev.line>=11)return 'armed';
    if(ev.line>=5&&ev.line<9)return 'door';
    return ev.line>=9?'cold':'calm';
   }
   if(line===forced[0])return 'armed breach';
   if(line===forced[1]||line===forced[2])return 'armed debtor';
   if(line===peaceful[0])return 'calm debtor';
   if([failed[0],failed[1],peaceful[3],peaceful[4],forced[6]].includes(line))return 'cold';
   return line===ev.result.report?'calm':'smile';
  },
  resolve(success){
   if(success){
    if(!replay&&!owns('collector'))acquireRelic('collector');
    return {reward:'レリック獲得　'+relicBook.collector.join(' ／ ')};
   }
   if(!replay)run.sharedFactor+=amount;
   return {reward:fallback};
  }
 });
}

function renderLostCat(el,replay=false){
 const intro=['住宅街で、体の大きなハイブリッドを見かけた。',
  '「うおおおおん！！！！猫ちゃん！！どうして来てくれねえんだ！！！！」',
  '「俺様は依頼で迷子の猫ちゃんを見つけたのに俺様の顔が怖すぎて猫ちゃんが近寄って来てくれねえんだ！！！！」',
  '「にゃーん。」','猫ちゃんは怯えているようだ...。','「あ！！！！！！！！」',
  '「おい！！そこのアンタ！！頼みがある！！！！」',
  '「あの猫ちゃんを怖がらせないようにあの猫ちゃんを捕まえてくれ！！！！」',
  'ハイブリッドから猫ちゃんのおもちゃを渡された...。','なるべく猫ちゃんを威圧しないようにしなくては。'];
 const ignored=['おもちゃを放り捨てた。','「あ！！！！親切な人だと思ったのに！！！！」',
  '「こうなったら俺様の力でどうにかするしかないぜ！！！！」','「猫ちゃ～ん！！おやつですよ～～！！！！」',
  'ハイブリッドはまだ頑張っているが、その場を去ることにした。'];
 const fled=['「うにゃー！！」','猫ちゃんを怖がらせてしまったようだ！',
  '猫ちゃんはこの場所が危険だと判断し、走り去ってしまった...。',
  '「あー！！猫ちゃーん！！待ってくれ～！！！！」','ハイブリッドは猫ちゃんを追いかけて行った。'];
 const saved=['「うにゃーん？」','うまく猫ちゃんの気を引けたようだ！',
  '猫ちゃんは警戒心を解いておもちゃで遊んでいる...。','「今だ！！」',
  'ハイブリッドは意外にもやさしい力加減で、猫ちゃんを抱き抱えた！','「みゃー。」',
  '「やった！！逃げないぞ！！」','「アンタのおかげだ！！何かあったら呼んでくれ！！いつでも力を貸すぜ！！！！」'];
 renderSkillScene(el,replay,this,{
  intro,location:'住宅街',actorName:'ハクラト',skills:['威圧'],difficulty:8,below:true,decline:'無視する',
  effect:{success:'ハクラトが加入。',failure:relicGain('fearsomeFace')},
  speaker:line=>[intro[3],fled[0],saved[0],saved[5]].includes(line)?'猫ちゃん':null,
  ending:r=>r.skipped?ignored:r.success?saved:fled,
  expression(line,ev){
   const r=ev.result;
   if(!r)return ev.line<5?'cry':'offer';
   if(r.skipped)return ev.line<2?'cry':'reach';
   if(line===r.report)return 'offer';
   if(r.success)return ev.line>=5?'hug':ev.line===4?'reach play':ev.line===3?'offer play':'offer';
   return ['','cry hiss','cry hiss','reach flee','reach alone'][ev.line]||'gone';
  },
  resolve(success,pool,attempted){
   if(!attempted)return {skipped:true,reward:'報酬なし'};
   if(success){
    if(!replay&&!pool.includes(byKey.hakurato))eventHire(byKey.hakurato);
    return {reward:'★４ユニット ハクラトが仲間になった！'};
   }
   if(!replay&&!owns('fearsomeFace'))acquireRelic('fearsomeFace');
   return {relic:'fearsomeFace',reward:'レリック獲得　'+relicBook.fearsomeFace.join(' ／ ')};
  }
 });
}

function renderTheft(el,replay=false){
 const key=replay?pick(Object.keys(relicBook)):(run.event.stolenKey??=pick(run.relics));
 const name=relicBook[key][0];
 renderSkillScene(el,replay,this,{
  location:'下層の繁華街',actorName:'？',
  intro:['道を歩いていると','ドンッ！','誰かとぶつかってしまったようだ。',
   '……あれ？「'+name+'」がない！','「これは高く売れるっていう♪」','男はそのまま走って逃げていく！'],
  offer:'追いかける',watch:'諦める',help:[],skills:['俊敏','幸運'],difficulty:10,
  offerNote:{success:'俊敏か幸運で10以上なら【'+name+'】を回収。俊敏なら粗朧 義弘も加入。',failure:'【'+name+'】を失う。'},
  watchNote:'判定せずに【'+name+'】を失う。',
  effect:skill=>({success:'【'+name+'】を回収。'+(skill==='俊敏'?'粗朧 義弘も加入。':'仲間の加入なし。'),failure:'【'+name+'】を失う。'}),
  ending:r=>r.ignored?['諦めよう……。']:!r.success?['見失ってしまった……。']:r.caught?
   ['追い付いた！','「な、何の用だっていう？」','この状況でしらばっくれている……。',
    '「こ、拳を下ろせって……な？」','「これは返すしもう逆らわないから許してください！」',
    'じゃあ迷惑料として協力してもらおうか']:
   ['突然降ってきたタライが男の頭上に直撃！','「ぎゃっ！？」',
    '当たりどころが悪く、気絶してしまったようだ……。','盗られたものは返してもらおう。'],
  expression(line,ev){
   const r=ev.result;
   if(!r)return ev.helping||ev.line>=4?'running':'empty';
   if(line===r.report)return 'running';
   return !r.success?'empty':r.caught?'plead':'basin';
  },
  resolve(success,pool,attempted,skill){
   if(!success){
    if(!replay)confiscateRelic(key);
    return {reward:'「'+name+'」を失った。'};
   }
   const caught=skill==='俊敏';
   if(caught&&!replay&&!pool.includes(byKey.soboro))eventHire(byKey.soboro);
   return {caught,reward:'「'+name+'」を取り戻した。'+(caught?'粗朧 義弘が仲間になった！':'')};
  }
 });
}

function triplesIntimidation(unit,skill,replay){
 return skill==='威圧'&&(unit.type==='hakurato'||(!replay&&owns('fearsomeFace')));
}

function renderSkillScene(el,replay,event,story){
 const {intro,skills,difficulty}=story;
 const effect=skill=>typeof story.effect==='function'?story.effect(skill):story.effect;
 const noReward='判定せずに終了。報酬なし。';
 const decline=()=>eventOption(story.decline,story.declineNote||noReward,()=>resolve());
 const ev=replay?{id:event.id,line:0}:run.event;
 const pool=replay?[...basics,...pcs]:run.owned;
 const canAct=slot=>pool[slot]!=null&&canAttemptEventCheck(pool[slot],slot,replay,event);
 const hasActor=pool.some((_,slot)=>canAct(slot));
 // 旧セーブで取り立てを引き受けた後でも、判定役が本人しかいなければ見守れるようにする。
 if(!hasActor&&story.help&&ev.helping&&!ev.result){
  delete ev.helping;delete ev.skill;ev.line=intro.length;
 }
 const scene=node('section',undefined,'alleyScene cartScene '+event.id);
 const art=node('div',undefined,'alleyArt'),actor=node('div');
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',event.title));
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 function resolve(slot){
  if(ev.result)return;
  let report='',success=false;
  if(slot!==undefined){
   if(!canAct(slot))return;
   const unit=replay?templates[pool[slot]]:ownedUnit(slot),skill=ev.skill||skills[0];
   const {label,total,detail,dice,triple,doubleSuccess,formula,certain}=rollEventSkill(slot,skill,replay?unit:null,difficulty,story.below,ev);
   success=certain||eventCheckPassed(total,difficulty,story.below);
   const check=formula??((triple?'（':'')+label+' ＋ '+dice+'D6（'+detail+'）'+(triple?'）×3':''));
   report=unit.name+'　'+skill+' '+check+(certain?'':'＝ '+total)+' ／ '+(story.below?difficulty+'以下で成功':'難易度'+difficulty)+'　'+skillResult(success,doubleSuccess);
  }
  ev.result={success,report,ignored:!!story.help&&!ev.helping,...story.resolve(success,pool,slot!==undefined,ev.skill||skills[0])};
  ev.line=0;
  draw();
 }
 function draw(){
  if(!replay)saveInterlude();
  panel.replaceChildren();
  const r=ev.result;
  const lines=r?[...(r.report?[r.report]:[]),...story.ending(r),r.reward]:ev.helping?story.help:intro;
  const line=lines[ev.line];
  if(story.drawActors)story.drawActors(actor,line,ev);
  else if(story.expression)actor.className=story.expression(line,ev);
  else if(event.id==='socrates'){
   actor.className='alleyActor'+(line?.startsWith('「')?' talking':'');
   actor.hidden=!!r&&(r.success?ev.line>=lines.length-2:ev.line===lines.length-1);
  }else actor.className=!r&&ev.line===0?'empty':(!r?ev.line<4:!r.success&&ev.line>=lines.length-3)?'sleep':'awake';
  if(!line){
   if(story.help&&!ev.helping){
    const offer=eventOption(story.offer||'手伝う',hasActor?story.offerNote:'代わりに判定できる仲間がいません。',()=>{ev.helping=true;ev.line=0;draw()});
    offer.disabled=!hasActor;
    const watch=eventOption(story.watch||'無視する',story.watchNote||noReward,()=>resolve());
    if(story.watchFirst)panel.append(watch,offer);
    else panel.append(offer,watch);
    return;
   }
   if(skills.length>1&&!ev.skill){
    panel.classList.remove('cartSelect');
    for(const skill of skills)panel.append(eventOption((story.help&&!story.offer?'探す：'+skill:skill+'判定')+'【'+difficulty+'】',effect(skill),()=>{ev.skill=skill;draw()}));
    if(story.decline)panel.append(decline());
    return;
   }
   const skill=ev.skill||skills[0],dice=eventDice(skill,replay);
   const select=node('select');
   select.setAttribute('aria-label',skill+'判定を行うユニット');
   addSkillOptions(select,pool,skill,replay,undefined,ev,story.below);
   const check=eventOption(story.checkLabel||skill+'判定',effect(skill),()=>resolve(Number(select.value)),'primary');
   check.disabled=!select.length;
   const back=skills.length>1?button('戻る',()=>{delete ev.skill;draw()}):decline();
   panel.classList.add('cartSelect');
   panel.append(node('b',skill+'判定　【'+difficulty+(story.below?'以下】で成功':'】以上で成功')+(dice===3?'　ソクラテスの無駄知識＋2D6':'')),select,back,check);
   return;
  }
  panel.classList.remove('cartSelect');
  const last=r&&ev.line===lines.length-1;
  const next=()=>{
   if(last)return replay?openEventGuide():finishInterlude();
   ev.line++;
   draw();
  };
  const speaker=last?'イベント結果':r?.report===line?'判定結果':line.startsWith('「')?(story.speaker?.(line)||story.actorName):story.location;
  const text=button('',next,'alleyLine'),title=node('b',speaker);
  if(last&&(r.relic||r.success&&story.relic))title.prepend(ui.relicIcon(r.relic||story.relic));
  text.append(title,node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  showMessage(text);
 }
 draw();
}

const socratesName='ソクラテス（モヒカン）';
const socratesFacts=[
 ['カバの汗はピンク色らしいですよ',
  '「カバの汗がピンクだとおおおおおお！？！？」',
  '「血を流してるみたいでかわいそうじゃねぇかあああ！！」'],
 ['コーヒーは左回りで混ぜると右回転より甘くなります',
  '「なにぃいいいいい！！！じゃあ前後に混ぜるとどうなるってんだよおおおおお！！！」'],
 ['かぐや姫が求めた火ネズミの衣はアスベストだったという説があるぞ',
  '「火鼠の衣がアスベストだとぉおおおおお！？！？！？」',
  '「かぐや姫を嫁に貰えちまうじゃねぇかああああ！！！！」'],
 ['板チョコがでこぼこなのは効率よく冷やすためらしいぞ',
  '「板チョコがまっ平じゃねぇのはそんな理由があったのかよおおおおお！！！」',
  '「じゃあハニカム構造にしたらもっと冷えるんじゃねぇのかぁあああ！？！？」'],
 ['バキュラは２５５回撃つと倒せるよ',
  '「バキュラを255回撃てば倒せるのかあああああの邪魔な奴をおおおお！？！？」'],
 ['クエン酸はアルカリ性の汚れ、重曹は酸性の汚れに効くぞ。水垢はクエン酸、重曹は油汚れだ。',
  '「クエン酸で今日から風呂場がピカピカにできちまうじゃねぇかああああ！！！」'],
 ['宇宙の最後はすべてブラックホールになってしまうという仮説がある',
  '「なんだとおおおおお！？！？！？すべて吸い込まれちまうのかよ！！！！」',
  '「じゃあ俺たちの営みはいったい何の価値があるっていうんだあああああ！！！」'],
 ['超弦理論に基づくひもの存在を仮定すると、どうやらこの世界には、11次元が必要になる',
  '「11次元だとぉぉおおおお！？！？！？！？」',
  '「4次元は時間じゃねぇのかあああ！？！？11次元ってなんだああああ！！！5から11まで何が埋まるってんだああああ！！」'],
 ['地球の生命の起源って飛来した隕石に付着してたって説があるらしいですよ、パンスペルミア説っていうんです',
  '「俺たちは宇宙人だったっつーのか！？！？！？！？」']
];
function renderSocrates(el,replay=false){
 renderSkillScene(el,replay,this,{
  relic:'socrates',actorName:'ソクラテス',location:'路地裏',difficulty:10,
  skills:['知識','閃き'],decline:'お前に教える事はない。',
  effect:{success:relicGain('socrates'),failure:'次戦の敵にソクラテス（モヒカン）1体を追加。'},
  declineNote:'次戦の敵にソクラテス（モヒカン）1体を追加。',
  intro:[
   '道を歩いていると、奇妙なモヒカンに話しかけられた。',
   '「俺の名はソクラテス！！！」','「全ての知識を収集している！！！」',
   '「お前の持ちうる知識を置いていけ！！！！」',
   'どうやら頭がおかしいらしい。','この島はこんな奴らばかりだ。'
  ],
  resolve(success){
   if(!success)return {reward:'次の戦闘にソクラテス（モヒカン）が敵として1体追加される。'};
   if(!replay&&!owns('socrates'))acquireRelic('socrates');
   return {fact:pick(socratesFacts),reward:'レリック獲得　'+relicBook.socrates.join(' ／ ')};
  },
  ending:r=>r.success?[...r.fact,
   '「また賢くなっちまったぜぇええええ！！！」',
   '「お前には俺の叡智を授けてやる！！等価交換だ！！！！！」',
   'モヒカンは雑学を披露して去っていった。','余計な知識が増えた。'
  ]:[
   '「俺に与える知識がねぇだと！？ならばお前の頭蓋をかち割って脳味噌をチューチュー吸ってやる！！！」',
   'モヒカンが襲い掛かってきた。'
  ]
 });
}


function renderWallEvent(el,replay=false){
 const third=this.id==='wall3',second=this.id==='wall2',hitDifficulty=20;
 const ev=replay?{line:0}:run.event;
 const pool=replay?[...basics,...pcs]:run.owned;
 const scene=node('section',undefined,'alleyScene cartScene wallEvent');
 const art=node('div',undefined,'alleyArt'),actor=node('div',undefined,'wallBuilder');
 if(third){
  scene.classList.add('catWall');
  art.append(node('div',undefined,'catHole'),node('div',undefined,'catHole'));
 }
 if(second){
  scene.classList.add('blockWall');
  for(const band of ['upper','middle','lower'])art.append(node('div',undefined,'blockBand '+band));
 }
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 const intro=third?[
  '道を歩いていると、行き止まりに突き当たった。','またか……',
  '「うぉれの壁ぇはユグドラシィル一ぃぃいいぃぃい！！！」','イッポンダタラが壁を作っていた。',
  '今度はどんな壁を作ったんだ。','「そおおんなにいいいうぉれの壁が気になるかぁあああああ！！！！」',
  '「うぉまえもそうとうな壁ヴぁかというわけだなぁああああ！！！！！！」','「壁博士になるつもりかぁああああああ！！！！」',
  '御託はいいからさっさと言え','「ご、ご、御託ぅうううう！！！調子に乗るのも今のうちだけだぁあああ！！！」',
  '「こぉの壁ぇはぁぁあ猫ちゃんが入ってるぅうううう」','猫「にゃーん」',
  '「かんわぁああいいい！！壊せるかぁ！？倫理観はあるのかぁ！？」','「猫ちゃんにとってええええ快適な住空間んんんんんんん！！！！！」'
 ]:second?[
  '道を歩いていると、行き止まりに突き当たった。','またか……',
  '「うぉれの壁ぇはユグドラシィル一ぃぃいいぃぃい！！！」',
  'イッポンダタラが壁を作っていた。','またお前か',
  '「よぉぉぉく来たな壁壊しぃいいいいここで会ったが100年目ぇええええ！！！」',
  '「ユグドラシルで壁を作り続けて100年目ぇえええええええ！！！」',
  '「いくらぁああ壁壊しでもぉおおこの壁は突破できなぃいいいい！！！！」',
  '「こんどこそ最強の壁だぁぁあああああああ！！！！！」',
  'どんな壁なんだ？','「うぉうぉうぉおおおおおおうぉれの壁が気になるかああああ！？！？」',
  '「壁ヴぁかかああああ！？」','「うぉれの壁は壊せないいいいい！！！」',
  '「なぜならぁぁぁぁあああ！！！攻撃がぁ！当たらなぁあいい！！」',
  '「当たらなければぁぁ！壊れなぁぁい！！最強おおおおおお！！」'
 ]:[
  '道を歩いていると、行き止まりに突き当たった。',
  'ここは行き止まりじゃなかったと思うけど……',
  '「うぉれの壁ぇはユグドラシィル一ぃぃいいぃぃい！！！」',
  'よく見るとイッポンダタラが壁を作っていた。',
  '道をふさがれると迷惑だ。',
  '「うぉまえ！？うぉれが壁を作ることを邪魔する気かぁあああああ！？！？」',
  '「無駄だぁぁあああ！！うぉまえのようなこんにゃく野郎には壁は突破できなぃいいいい！！！！」',
  '「うぉれの壁は最強の壁だぁぁあああああああ！！！！！」'
 ];
 const rewards=third?{broken:'wallMaster'}:second?{broken:'speedStar',point:'essentialism'}:{broken:'wallBreaker'};
 const farewell=['「次ィこそはぁぁあああもっともっと最強の壁ぇを用意してやるぅうううう！！！」',
  '「期待していろおおおお壁壊しぃいいいいい！！！！」','イッポンダタラは去っていった。','厄介な奴に目を付けられてしまったな。'];
 const detour=['「壁ぇに恐れをなしてお帰りなさるかぁああああ！？」','「こんにゃく野郎ううううう！！！！！」',
  '付き合いきれない。回り道をしよう。','次の戦闘の最初の1R、味方全員の行動値−10（最低1）。'];
 const endings=second?{
  broken:['「ヴぁ、ヴぁ、ヴぁかなぁあああああああああああ」','「うぉれの壁ェが速さでェええええ負けたあああああ」',
   ...farewell,'レリック獲得　'+relicBook.speedStar.join(' ／ ')],
  point:['避ける壁は壁の役目を果たしているのか？','「…………」','「！！！！！！！！！！！！！！！！！！！！！！！！！」',
   '「かかか壁をこ越えた壁は壁じゃなくなっちまったああああああああああああ」',
   '「うぉうぉれはいったいなんのためにいいいいいいいい」','壁以外に使い道はあるかもな。',
   '「ははは恥の上塗りいいいいい！！壁があったら入りたいいいいい！！！」',
   ...farewell,'レリック獲得　'+relicBook.essentialism.join(' ／ ')],
  detour
 }:{
  broken:['「うぉれの壁がぁああああああああ！！！！」',
   '「次ィこそはぁぁあああもっともっと最強の壁ぇを用意してやるぅうううう！！！」',
   '「期待していろおおおお壁壊しぃいいいいい！！！！」',
   'イッポンダタラは去っていった。','やれやれ、これで通れる。','………','あいつ次こそはつったか？？？',
   'レリック獲得　'+relicBook.wallBreaker.join(' ／ ')],
  fight:['「うぉ、うぉれを狙うつもりかぁああああ破廉恥野郎ううううう！！！！！」',
   '「うぉれが簡単に屈すると思うなぁああああああ！！！！」','「壁の建材にしてやるぅううううう！！！！」',
   battleNotice(replay,'次の戦闘は全ルートで工業地帯のイッポンダタラ5体と対決。')],
  detour
 };
 if(third){
  const battle=battleNotice(replay,'次の戦闘は全ルートで工業地帯のイッポンダタラ10体と対決。');
  endings.fight[3]=battle;
  endings.broken=['「くっ…認めざるを得ないぃぃぃい」','「うぉれの最強の壁は最強じゃなかったことに！！！」',
   '「うぉまえらが最強だ！！！！」','レリック：壁マスターを取得。','「つまりぃいいいい！！！！」',
   '「うぉまえらを壁に埋め込めば最強の壁だあああああああああああああ！！！！！！！！」',
   'イッポンダタラが襲ってきた。','なんでこうなるんだ。',relicBook.wallMaster.join(' ／ ')+'　'+battle];
  endings.angry=['猫「ギャース！！！！」','「猫ちゃーん！！！」','「猫ちゃんがかわいそうじゃないのかぁあああああああ！！！！！」',
   '「壁壊しである前に人でなしぃいいいいいい！！！！！」','イッポンダタラが襲ってきた。',battle];
 }
 function resolve(outcome,report=''){
  if(ev.result)return;
  ev.result={outcome,report};
  ev.line=0;
  if(!replay){
   if(second)run.wall2Outcome=outcome;
   else if(!third)run.wallOutcome=outcome;
   const key=rewards[outcome];
   if(key&&!owns(key))acquireRelic(key);
   if(outcome==='detour')run.wallDetour=true;
  }
  if(outcome==='broken')sound.play('hit');
  draw();
 }
 function attempt(slot){
  const unit=replay?templates[pool[slot]]:ownedUnit(slot);
  if(second){
   if(ev.miss||ev.result)return;
   const {total,formula}=rollEventSkill(slot,'命中',replay?unit:null,hitDifficulty,false,ev);
   const report=unit.name+'　命中 '+formula+'＝ '+total+' ／ 難易度'+hitDifficulty;
   if(total>=hitDifficulty)return resolve('broken',report+'　破壊成功！');
   ev.miss=report+'　壁に避けられた！';
   ev.line=0;
   return draw();
  }
  let total,report,success;
  if(ev.action==='威圧'||ev.action==='技術'){
   const skill=ev.action,r=rollEventSkill(slot,skill,replay?unit:null,10);
   ev.cat={success:r.total>=10,report:unit.name+'　'+skill+' '+(r.triple?'（':'')+r.label+'＋'+r.dice+'D6（'+r.detail+'）'+(r.triple?'）×3':'')+'＝ '+r.total+' ／ 難易度10　'+skillResult(r.total>=10,r.doubleSuccess)};
   ev.line=0;
   return choose('method');
  }
  if(ev.action==='force'){
   const r=rollEventSkill(slot,'力技',replay?unit:null,12);
   total=r.total;success=total>=12;
   report='力技 '+r.value+(r.bonus?'＋'+r.bonus:'')+'＋'+r.dice+'D6（'+r.detail+'）＝ '+total+' ／ 難易度12'+(r.doubleSuccess?'　'+skillResult(success,true):'');
  }else{
   const r=rollEventSkill(slot,'ダメージ',replay?unit:null,20,false,ev);
   total=r.total;success=total>=20;
   report='攻撃 '+r.formula+' ＝ '+total+'ダメージ ／ 必要20';
  }
  if(third&&!ev.cat?.success){
   ev.shattered=success;
   if(success)sound.play('hit');
   return resolve('angry',unit.name+'　'+report+(success?'　破壊成功！':'　破壊失敗…'));
  }
  resolve(success?'broken':'detour',unit.name+'　'+report+(success?'　破壊成功！':'　破壊失敗…'));
 }
 function choose(action){ev.action=action;draw()}
 const detourEffect='回り道。次戦の最初の1R、味方全員の行動値−10（最低1）。';
 const fightEffect=battleNotice(replay,'次戦は全ルートで工業地帯のイッポンダタラ'+(third?10:5)+'体と戦う。');
 const saveCat={
  success:'猫を救出。次に壁を壊せば【壁マスター】を獲得。',
  failure:'猫は残る。救出の再挑戦はできない。'
 };
 function breakEffect(){
  if(second)return {success:relicGain('speedStar')+'「最強の壁③」が出現候補に加わる。',failure:'再挑戦不可。「指摘する」か「引き返す」を選ぶ。'};
  if(!third)return {success:relicGain('wallBreaker')+'「最強の壁②」が出現候補に加わる。',failure:detourEffect};
  if(!ev.cat?.success)return '猫がいるため成否を問わずレリックなし。'+fightEffect;
  return {success:relicGain('wallMaster')+fightEffect,failure:detourEffect};
 }
 function choices(){
  if(second){
   const point=eventOption('指摘する。','判定なしで'+relicGain('essentialism')+'「最強の壁③」が出現候補に加わる。',()=>resolve('point'));
   const back=eventOption('引き返す。',detourEffect,()=>resolve('detour'));
   if(ev.miss){panel.append(point,back);return}
   if(!ev.action){panel.append(eventOption('壁を壊す。','命中'+hitDifficulty+'以上で【スピードスター】を獲得。失敗後も指摘できる。',()=>choose('method')),point,back);return}
   if(ev.action==='method'){
    panel.append(eventOption('命中判定【'+hitDifficulty+'】',breakEffect(),()=>choose('hit')),point,button('戻る',()=>choose(null)));
    return;
   }
   const select=node('select');
   select.setAttribute('aria-label','命中判定を行うユニット');
   addSkillOptions(select,pool,'命中',replay,undefined,ev);
   panel.classList.add('cartSelect');
   panel.append(node('b','命中　難易度【'+hitDifficulty+'】 ／ 挑戦は1回だけ'),select,
    button('戻る',()=>choose('method')),eventOption('命中判定',breakEffect(),()=>attempt(Number(select.value)),'primary'));
   return;
  }
  if(!ev.action){
   const method=third?'猫を救出してから壁を壊すと【壁マスター】を獲得。猫を残して壊すとレリックなし。'+fightEffect:
    '力技12かダメージ20以上で【壁壊し1級】を獲得。失敗すると'+detourEffect;
   panel.append(eventOption('壁を壊す。',method,()=>choose('method')),
    eventOption('イッポンダタラを壊す。','レリックなし。'+fightEffect,()=>resolve('fight')),
    eventOption('引き返す。',detourEffect,()=>resolve('detour')));
  }else if(ev.action==='method'){
   if(third){
    const prefix=ev.cat?.success?'壊す':'そのまま壊す';
    panel.append(eventOption(prefix+'（力技12）',breakEffect(),()=>choose('force')),eventOption(prefix+'（ダメージ20）',breakEffect(),()=>choose('attack')));
    if(ev.cat)panel.append(eventOption(ev.cat.success?'やっぱりやめておく':'諦めて引き返す',detourEffect,()=>resolve('detour')));
    else panel.append(eventOption('猫を追い出して壊す（威圧10）',saveCat,()=>choose('威圧')),eventOption('猫を捕まえて出す（技術10）',saveCat,()=>choose('技術')),button('戻る',()=>choose(null)));
    return;
   }
   panel.append(eventOption('力技判定【12】',breakEffect(),()=>choose('force')),eventOption('攻撃【20ダメージ】',breakEffect(),()=>choose('attack')),button('戻る',()=>choose(null)));
  }else{
   const force=ev.action==='force',skill=force?'力技':ev.action==='attack'?null:ev.action,select=node('select');
   select.setAttribute('aria-label','壁を壊すユニット');
   addSkillOptions(select,pool,skill||'ダメージ',replay,undefined,ev);
   const go=eventOption(skill?skill+'判定':'攻撃する',skill&&!force?saveCat:breakEffect(),()=>attempt(Number(select.value)),'primary');
   go.disabled=!select.length;
   panel.classList.add('cartSelect');
   panel.append(node('b',skill?skill+'　難易度'+(force?12:10):'攻撃　20ダメージ以上'),select,button('戻る',()=>choose('method')),go);
  }
 }
 function draw(){
  if(!replay)saveInterlude();
  panel.replaceChildren();
  panel.classList.remove('cartSelect');
  const r=ev.result,lines=r?[...(r.report?[r.report]:[]),...endings[r.outcome]]:ev.miss?[ev.miss]:ev.cat?
   [ev.cat.report,...(ev.cat.success?['猫「にゃーん」','猫は逃げ出した。','「ああああああ！！！猫ちゃんがぁああああ！！！」']:
    ['猫「フシャ―！！」','「猫ちゃんはご機嫌斜めぇええええ！！！！」'])]:intro;
  const line=lines[ev.line],talk=line?.startsWith('「'),broken=r?.outcome==='broken'||!!ev.shattered;
  if(third){
   art.classList.toggle('empty',!!ev.cat?.success&&(!!r||ev.line>=2));
   art.classList.toggle('meow',!!line?.startsWith('猫「'));
   panel.classList.toggle('methods',!line&&ev.action==='method'&&!ev.cat);
  }
  art.classList.toggle('broken',broken);
  art.classList.toggle('dodged',second&&(r?.outcome==='point'||!!ev.miss));
  actor.hidden=third?(!r&&!ev.cat&&ev.line<2):r?!!rewards[r.outcome]&&ev.line>=lines.length-(second?3:5):!ev.miss&&ev.line<2;
  actor.classList.toggle('talking',!!talk);
  if(!line){choices();return}
  const last=r&&ev.line===lines.length-1;
  const next=()=>{
   if(last)return replay?openEventGuide():finishInterlude();
   ev.line++;draw();
  };
  const speaker=last?'イベント結果':(r?.report===line||ev.miss===line||ev.cat?.report===line)?'判定結果':line.startsWith('猫「')?'猫':talk?'イッポンダタラ':'工業地帯';
  const text=button('',next,'alleyLine');
  const title=node('b',speaker);
  if(last&&rewards[r.outcome])title.prepend(ui.relicIcon(rewards[r.outcome]));
  text.append(title,node('span',speaker==='猫'?line.slice(1):line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  showMessage(text);
 }
 draw();
}

const ydfExemptRelics=new Set(['hp','pp','rage']); // マグタフ、EX、Z。ブラックは対象。
const ydfRelicLines={
 // 隊員章と依頼書
 ydf:'「うちの隊員章じゃねぇか。……で、これで来る奴は俺とお前、どっちの味方なんだ？」',
 free:'「『厄介な奴に絡まれた。至急応援を頼む』……おい、今ここで書いたろ」',
 raider:'「そいつを掲げりゃ子分が一人来るんだろ？　呼んでみろよ。手錠が一つ余ってんだ」',
 // 薬と飲み物
 revive:'「マグタフなら構わねぇよ。……おい、黒いのまで戻していいとは言ってねぇぞ」',
 max:'「『市販の気付け薬です』ってか。……お前、いつの話をしてんだ？　回収だよ、回収」',
 box:'「……臨界薬か。こいつで助かった奴の話なら聞いた。燃え尽きた奴は、俺が片付けた」',
 drug:'「一回しか打ってねぇ？　そりゃそうだろうな。こいつなら一回で二回分だ」',
 // 最強の壁
 wallBreaker:'「壁壊し１級ねぇ。……昨日、交番にでっけぇ裏口ができたんだ。心当たりは？」',
 speedStar:'「俺が最初に『停まれ』っつったの、あの信号んとこだぞ。……いや、そっから三つ向こうだ」',
 essentialism:'「『任意なら断っていいんだな』？　……そいつを置いてから、もういっぺん言ってみろ」',
 wallMaster:'「壁にゃ傷ひとつねぇ。なのに中の金庫に弾が一発。……ようやく謎が解けたぜ」',
 // 道中の出会い
 birth:'「……卵だよな、これ。おい、なんで孵る前から殻の外に羽が生えてんだ？」',
 creation:'「……鶏の首だけか？　じゃあ、さっき俺の手ぇ蹴ったのは何だ？」',
 socrates:'「……カバの汗はピンク色。……あ？　俺ぁ今、お前の名前を聞こうとしたんだぞ？」',
 cursedFace:'「……おい、この面、裏返してもこっち向いてんだけどよ。お前にもそう見えるか？」',
 // 装備と試作機
 melee:'「これ着て、軽く肩を叩いたらどうなる？　……ああ、俺が着るんだ。お前はそこに立て」',
 evadeDie:'「……さっきから素直に両手を上げてんのは偽物か。おい、本物も見習えよ」',
 ranged:'「『スコープしか入ってません』ねぇ。……で、銃の方はどいつの鞄だ？」',
 hit:'「へぇ、こんな小せぇ音まで拾うのか。……今、後ろで安全装置を外した奴、前に出ろ」',
 ability:'「ほぉ、そいつで俺に勝てる確率でも計算してんのか？　……こっちにあと九人足して、もういっぺんだ」',
 hitDie:'「『ちゃんと両手は上げてる』だぁ？　じゃあ、その三本目は今、何を掴もうとした？」',
 evade:'「こいつは便利だなぁ。押収品の棚から消えても、誰も気づきゃしねぇ」',
 speed:'「さっきの検問、どうやって抜けた？　道は塞いでたはずだぞ。……ああ、上か」',
 nav:'「『この先、ＹＤＦの取り締まりがあります』……ちっとばかし遅かったな」',
 scout:'「俺の脈が速いって？　お前が抵抗してくれりゃ、もっと上がるぜ？」',
 luck:'「奇数なら押収、偶数なら俺が預かる。ほら、好きな目ぇ出してみな」',
};
function ydfStopIds(taromanCost){
 const {low,high}=enemyStarPools(taromanCost);
 const ydf=i=>hasAffiliation(templates[i],'YDF');
 const others=high.filter(i=>i!==byKey.aiou&&ydf(i));
 const ids=[byKey.aiou,...sample(others,2+F(rng()*3))];
 return drawMembers(low.filter(ydf),10,ids);
}
function renderYdfStop(el,replay=false){
 const ev=replay?{line:0,relic:'box'}:run.event;
 const intro=[
  '「おい、そこのお前ら……停まれ」',
  '「随分大所帯だな。こんなところで何をしてる？　荷物を見せてみろ」',
  'どうやら職務質問に出くわしてしまったようだ……。'
 ];
 if(!replay&&!ev.result){
  if(!this.canStart())return finishInterlude();
  const candidates=run.relics.filter(k=>!ydfExemptRelics.has(k));
  if(!candidates.includes(ev.relic)){
   // Resume old saves at the search if the pending item is now exempt.
   if(ev.relic)ev.line=Math.min(ev.line,intro.length);
   ev.relic=candidates.length?pick(candidates):null;
  }
 }
 const key=ev.relic;
 const [name,effect]=key?relicBook[key]:[];
 if(key)intro.push(
  '「……おい、なんだこれは？」',
  'YDFは荷物の中から【'+name+'】を取り出した。',
  ydfRelicLines[key]??'「こいつの所持・携帯にあたって届は出してるのか？　見過ごせねぇなぁ。調べさせてもらうぜ」',
  'YDFに渡せば【'+name+'】は帰ってこないだろう……。'
 );
 else intro.push(
  'YDFは荷物をひと通り改めた。……同じポケットを探るのは、これで三度目だ。',
  '「……チッ。シロかよ」',
  '……今、舌打ちしなかったか？',
  '「あぁ？　『よし』っつったんだよ。ほら、行きな」',
  '何も没収されずに済んだ。あなたたちは荷物を受け取り、その場を後にした……。'
 );
 const endings={
  handover:[
   'YDFはニヤリと笑みを浮かべると、他の荷物も改めた。',
   '「……よし、今回はこいつだけ預かっとこう」',
   '「ご協力感謝するぜ？」',
   '厭味な眼差しに内心舌打ちしながら、あなたはその場を後にした……。',
   '【'+name+'】を失った。'
  ],
  fight:[
   'あなたは隙を見てYDFを攻撃した！',
   'しかしYDFは、まるで最初からわかっていたかのようにそれを躱して見せる。',
   '「自分が何をやってるのかわかってるのか？　公務執行妨害だ」',
   '言葉と裏腹に、YDFは凶悪な笑みを浮かべている。',
   '次のステージは全ルートでYDF10体と戦闘。うち★４ユニットは靉翁を含む3〜5体。勝利すれば【'+name+'】は没収されない。'
  ]
 };
 const scene=node('section',undefined,'alleyScene ydfStop');
 const art=node('div',undefined,'alleyArt'),actor=node('div',undefined,'ydfOfficer');
 const item=key?node('div',undefined,'ydfItem'):null;
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 if(item){
  item.append(ui.relicIcon(key),node('strong',name));
  item.title=effect;
  art.append(item);
 }
 const showMessage=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);

 function resolve(outcome){
  if(ev.result)return;
  ev.result={outcome};
  ev.line=0;
  if(!replay){
   run.notice='';
   if(outcome==='handover')confiscateRelic(key);
  }
  draw();
 }
 function draw(){
  if(!replay)saveInterlude();
  const outcome=ev.result?.outcome;
  const lines=outcome?endings[outcome]:intro;
  const line=lines[ev.line],last=(!!outcome||!key)&&ev.line===lines.length-1;
  const talk=line?.startsWith('「');
  actor.dataset.face=outcome==='handover'?'smug':outcome==='fight'&&ev.line>=2?'laugh':'stern';
  actor.classList.toggle('talking',!!talk);
  actor.classList.toggle('dodge',outcome==='fight'&&ev.line===1);
  if(item)item.hidden=!!outcome||ev.line<4;
  panel.replaceChildren();
  if(!line){
   const give=eventOption('【'+name+'】を渡す','このレリックを失う。次戦の敵編成は変わらない。',()=>resolve('handover'));
   const refuse=eventOption('引き渡しを拒否する','レリックを保持。次戦は全ルートでYDF10体と戦う（靉翁を含む★４ユニット3〜5体）。',()=>resolve('fight'),'ydfRefuse');
   panel.append(give,refuse);
   return;
  }
  const next=()=>{
   if(last)return replay?openEventGuide():finishInterlude();
   ev.line++;draw();
  };
  const text=button('',next,'alleyLine');
  const title=node('b',last?'イベント結果':talk?'YDF':'市街地');
  if(last&&key)title.prepend(ui.relicIcon(key));
  text.append(title,node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  showMessage(text);
 }
 draw();
}

function renderHandyman(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const intro=[
  '人材派遣会社から人を紹介して貰った。',
  'なんでも千里眼の持ち主で凄腕の便利屋らしい。',
  '待ち合わせ場所はこのあたりのはずだけど…',
  'あ、金髪で紫のヘアバンドをしてる。あの人だな。'
 ];
 const dialogue={
  hayato:[
   '「あんたが依頼人か！」',
   '「俺を雇えるなんてついてるぜあんた！」',
   '「俺の名前は【トオミ・ハヤト】……千里眼の名門エクシードである遠見一族」',
   '「その遠見一族に生まれ付いたエリート千里眼、”人撃ちガトリング斎”といやぁ俺の事だぜ！」',
   '「俺の高感度センｓ……じゃなかった、あー……千里眼があんたの道行を見通してやるぜ！」',
   'トオミ…？何か違和感を感じたが、気のせいかな。',
   'これからよろしく。',
   '「おう！任せとけ！」'
  ],
  seer:[
   '「オタクが依頼人か。」',
   '「どーも。遠見家の落ちこぼれの遠見隼人だ。つってももう遠見家の本家とは無関係なんだがな。」',
   '「俺にできるのは視界を操作する程度の事だ。”千里眼”と言えるほどのモンじゃねーぞ。」',
   '「まぁ、それでよけりゃ、俺にできる範囲のことはやってやるよ。」',
   '凄腕と聞いてたけど思ってたよりスレてるな…まぁ十分働いてくれるだろう。',
   'これからよろしく。',
   '「へいへい」'
  ]
 };
 ev.contact??=(replay?Math.random():rng())<.7?'hayato':'seer';
 const id=byKey[ev.contact],lines=intro.concat(dialogue[ev.contact]);
 function finish(){
  if(replay)return openEventGuide();
  if(run?.event!==ev)return;
  if(!ev.result){
   ev.result={reward:templates[id].name+'が仲間になった！'};
   if(!run.owned.includes(id))eventHire(id);
  }
  finishInterlude();
 }
 // 旧版の結果画面から再開した場合。
 if(ev.result||ev.line>=lines.length)return finish();
 const scene=node('section',undefined,'alleyScene'),art=node('div',undefined,'alleyArt handymanStation');
 const actor=node('div',undefined,'handymanActor'),panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 const show=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 function draw(){
  const last=ev.line===lines.length-1;
  actor.hidden=ev.line<intro.length-1;
  actor.dataset.person=ev.line<intro.length?'shadow':ev.contact;
  const line=lines[ev.line];
  const speaker=line.startsWith('「')?(ev.contact==='seer'?'隼人':'ハヤト'):'駅前広場';
  const message=button('',()=>{
   if(!message.isConnected)return;
   if(last)return finish();
   ev.line++;
   draw();
  },'alleyLine');
  panel.replaceChildren();
  message.append(node('b',speaker),node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'仲間に迎える ▶'):'次へ ▼'));
  show(message);
  if(!replay)saveInterlude();
 }
 draw();
}

function renderUnagi(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const intro=[
  ['ビシュナルがうなぎ屋さんの前で立ち止まっている...。'],
  ['「僕のフキダシに感嘆符を1文字。」','alert'],
  ['目が合ってしまった。','alert'],
  ['「うなぎの時間です。あなたは僕にご馳走をしましょう！」','happy'],
  ['...うな重を奢れと言ってるのか？']
 ];
 const treat=[
  ['「！！！！」','alert'],
  ['「あなたは偉業！あなたはうなぎの先生です！」','happy'],
  ['ビシュナルは喜び店の前を駆け回っている。','run'],
  ['「先生！先生！」','run'],
  ['店へと入り、ビシュナルとうな重を堪能した。','gone'],
  ['レリック獲得　'+relicBook.unagi.join(' ／ '),'gone']
 ];
 const refuse=[
  ['...流石に良い値段をしている。とてもじゃないが奢ることはできない。'],
  ['「！！！！」','alert'],
  ['「あなたは悪魔！うなぎを愛していません。」','angry'],
  ['「あなたにうなぎへの愛を教えます教えます。それはミサイル。」','angry'],
  ['......ビシュナルはロケットランチャーを構え始めた！','ready'],
  ['次の戦闘で【右藤 ビシュナル】は強制控え。敵として1体追加される。','ready']
 ];
 const scene=node('section',undefined,'alleyScene'),art=node('div',undefined,'alleyArt eelShop');
 const actor=node('div',undefined,'eelDog'),panel=node('div',undefined,'alleyPanel');
 art.append(actor,node('h1',this.title));
 const show=mountEventPanel(scene,art,panel,ev,replay);
 el.append(scene);
 function choose(refused){
  if(ev.result)return;
  if(!replay&&!refused){
   run.sharedFactor-=10;
   acquireRelic('unagi');
  }
  ev.result={refused,cost:refused?0:10};
  ev.line=0;
  draw();
 }
 function draw(){
  panel.replaceChildren();
  const lines=!ev.result?intro:ev.result.refused?refuse:treat;
  const last=!!ev.result&&ev.line===lines.length-1;
  if(ev.line===lines.length){
   const bench=replay||presentUnit(byKey.viznar)?'味方のビシュナルは次戦のみ出撃不可。':'';
   panel.append(eventOption('うな重を奢る（予算10Rd消費）',relicGain('unagi'),()=>choose(false),'primary'),
    eventOption('冗談じゃない','支払いなし。次戦の敵に右藤 ビシュナル1体を追加。'+bench,()=>choose(true)));
  }else{
   const [line,pose='idle']=lines[ev.line];
   actor.dataset.pose=pose;
   const speaker=last?'イベント結果':line.startsWith('「')?'ビシュナル':'うなぎ屋の前';
   const message=button('',()=>{
    if(!message.isConnected)return;
    if(last)return replay?openEventGuide():finishInterlude();
    ev.line++;
    draw();
   },'alleyLine');
   message.append(node('b',speaker),node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'終了 ▶'):'次へ ▼'));
   show(message);
  }
  if(!replay)saveInterlude();
 }
 draw();
}

function renderSibling(el,replay=false){
 const family='妹が5人加入し、次の戦闘で敵にも妹が5人追加される。';
 const prize=relicGain('notBrother');
 const sisters=[
  '「やっぱりお兄ちゃんだ！」','「お兄ちゃん？」','「お兄ちゃんなの？」','「お兄ちゃん！！」',
  'ん…んん？','「コラ！お兄ちゃんは私のお兄ちゃんなのよ！」',
  '「お兄ちゃんを独り占めする気！？」','「お兄ちゃんの妹は私よ！」',
  'どこからともなく現れた妹たちが争い始めた。'
 ];
 const speakers=['妹','妹２','妹３','妹４',null,'妹５','妹６','妹７'];
 renderSkillScene(el,replay,this,{
  location:'住宅街',actorName:'妹',skills:['話術'],difficulty:10,
  intro:['道を歩いていると女の子と目が合った','「……お兄ちゃん？」','お兄ちゃん……？'],
  watchFirst:true,watch:'お兄ちゃんだよ。',watchNote:family,
  offer:'お兄ちゃんじゃないよ。',offerNote:'話術【10】で説明するか、言い直す。',
  help:['「嘘よ！そんなはずない！！お兄ちゃんだよ！！」'],
  checkLabel:'お兄ちゃんじゃないと説明する。',effect:{success:prize,failure:family},
  decline:'やっぱりお兄ちゃんだったかも……',declineNote:family,
  ending:r=>r.success?['なんとかお兄ちゃんじゃないと説明をした。','「そっか…お兄ちゃんじゃないんだ…」','「紛らわしい顔しやがって」','女の子は悪態をついて去っていった。']:
   r.report?['お兄ちゃんじゃないと証明できなかった。',...sisters]:sisters,
  resolve:success=>success?{relic:'notBrother',reward:prize}:{reward:family},
  speaker:line=>speakers[sisters.indexOf(line)],
  drawActors(actor,line,ev){
   actor.replaceChildren();
   const r=ev.result;
   if(line===r?.reward||line==='女の子は悪態をついて去っていった。')return;
   const index=sisters.indexOf(line);
   const count=index<0?1:Math.min(7,index+1-Number(index>=4));
   const arguing=index>=5;
   const positions=[50,36,64,22,78,8,92];
   const speaker=speakers[index];
   for(let i=0;i<count;i++){
    const active=count===1||speaker===(i?'妹'+'１２３４５６７'[i]:'妹');
    const face=index>=0?(arguing?(active?2:[2,0,3,2,0,3,2][i]):i===1?0:1):
     r?.success&&line.startsWith('「')?3:ev.helping?2:0;
    const figure=node('i',undefined,'siblingFace face'+face);
    figure.style.left=positions[i]+'%';
    figure.style.height=count===1?'95%':'min('+(active?80:66-i%2*9)+'%, '+(active?25:19)+'cqw)';
    figure.style.zIndex=active?8:7-i;
    if(positions[i]>50)figure.style.scale='-1 1';
    actor.append(figure);
   }
  }
 });
}
