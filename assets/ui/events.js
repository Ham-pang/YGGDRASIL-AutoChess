'use strict';
// Registration order sets the fixed encounters until all nine gaps can be filled.
const journeyEvents = [{id:'face', title:'あの顔を撃つのはあなた', render:renderFaceEvent},
 {id:'cart',title:'恐怖！暴走人食いトロッコ！！①',impactDice:3,cartHP:10,render:renderCartEvent},
 {id:'factoryCart',after:'cart',title:'恐怖！暴走人食いトロッコ！！②',impactDice:4,cartHP:15,render:renderCartEvent},
 {id:'districtCart',after:'factoryCart',title:'恐怖！暴走人食いトロッコ！！③',impactDice:5,cartHP:20,render:renderCartEvent},
 {id:'wisdom',title:'知恵の試練',render:renderWisdom}];

function advanceAfterRewards(){
 const seen=run.seenEvents??=[];
 const event=journeyEvents.length>=9
  ? pick(journeyEvents.filter(e=>!seen.includes(e.id)&&(!e.after||seen.includes(e.after))))
  : journeyEvents[run.level-1];
 if(event&&!seen.includes(event.id)){
  seen.push(event.id);
  run.event={id:event.id,block:0,line:0};
  run.phase='event';
  showRun();
 }else finishInterlude();
}

function finishInterlude(){
 const ambush=run.event?.id==='factoryCart'&&run.event.result?.success;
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

function openEventGuide(){
 const body=guidePage('イベント図鑑');
 body.append(node('p','すべての選択肢を試せます。報酬やペナルティはランに反映されません。'));
 const list=node('div',undefined,'eventList');
 journeyEvents.forEach((event,i)=>{
  const card=button('',()=>{
   const page=guidePage('イベント図鑑',{label:'イベント一覧へ',open:openEventGuide});
   event.render(page,true);
  });
  card.dataset.event=event.id;
  card.append(node('small','EVENT '+String(i+1).padStart(2,'0')),node('strong',event.title),node('span','再生 ▶'));
  list.append(card);
 });
 body.append(list);
}

function renderFaceEvent(el,replay=false){
 const ev=replay?{block:0,line:0}:run.event;
 const save=()=>{if(!replay)storeRun()};
 const scene=node('section',undefined,'alleyScene');
 const art=node('div',undefined,'alleyArt');
 const actor=node('div',undefined,'alleyActor');
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 scene.append(art,panel);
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
  art.onclick=null;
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
  art.onclick=null;
  if(line){
   const last=!!ev.ending&&ev.line===lines.length-1;
   const next=()=>{
    if(last){if(replay)openEventGuide();else finishInterlude();return}
    ev.line++;
    save();
    draw();
   };
   const text=button('',next,'alleyLine');
   text.append(node('b',talking?'モヒカン':last?'イベント結果':'路地裏'),node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
   panel.append(text);
   art.onclick=next;
   return;
  }
  const ready=replay||run.owned.some(i=>templates[i].range>=3||templates[i].srange>=3);
  const shoot=button('顔を撃つ',()=>resolve(true),'primary');
  shoot.disabled=!ready;
  if(!ready)shoot.append(node('small','中・遠距離攻撃を持つ仲間が必要'));
  panel.append(shoot,button(faceReplies[ev.block],()=>{
   if(ev.block===faceDialogue.length-1){resolve(false);return}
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

function renderCartEvent(el,replay=false){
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
 scene.append(art,panel);
 el.append(scene);
 const pool=replay?[...basics,...pcs]:run.owned;
 function candidate(slot){
  const unit=templates[pool[slot]],stats=derive(unit);
  return {unit,def:stats.def,atk:strongestAttack(unit),hp:replay?stats.hp:nextDeployment(slot).hp};
 }
 function update(){
  if(!replay)storeRun();
  draw();
 }
 function resolve(action,slot){
  if(ev.result)return;
  let success=false,report='',reward='報酬なし';
  if(action!=='skip'){
   const {unit,def,atk,hp}=candidate(slot);
   const block=action==='block';
   const [count,bonus]=block?[impactDice,0]:atk;
   const rolls=Array.from({length:count},die);
   const total=rolls.reduce((a,b)=>a+b,bonus);
   const formula=rolls.join('＋')+(bonus?'＋'+bonus:'');
   if(block){
    success=true;
    const loss=Math.max(0,total-def);
    const left=Math.max(1,hp-loss);
    if(!replay)unitCondition(slot).hpMissing=nextDeployment(slot).maxHP-left;
    report=unit.name+' が受け止めた！　（'+formula+'）− 防御'+def+' → '+loss+'ダメージ。HP '+hp+' → '+left+(loss>=hp?'（HP1で復活）':'');
   }else{
    success=total>=cartHP;
    report=unit.name+' の攻撃！　'+formula+' ＝ '+total+'ダメージ。トロッコ HP '+cartHP+' → '+Math.max(0,cartHP-total);
   }
   if(success&&district){
    const owned=!replay&&run.owned.includes(byKey.hamcel);
    reward=owned?'ハムセル・デュシャンはすでに仲間です。':'固有PC ハムセル・デュシャンが仲間になった！';
    if(!replay&&!owned)gainUnit(byKey.hamcel);
   }else if(success&&factory){
    reward='次のステージは全ルートでモヒカン（火炎放射器）1体と戦闘。';
   }else if(success){
    reward=unit.name+' に因子＋3D';
    if(!replay)unitCondition(slot).factor+=3;
   }
  }
  ev.result={success,report,reward};
  ev.line=0;
  delete ev.action;
  update();
 }
 function selectUnit(){
  const block=ev.action==='block';
  const select=node('select');
  select.setAttribute('aria-label','行動するユニット');
  pool.forEach((_,slot)=>{
   const {unit,hp,def,atk}=candidate(slot);
   const stat=block?'HP '+hp+' ／ 防御 '+def:'攻撃力 '+atk[0]+'D6'+(atk[1]?'＋'+atk[1]:'');
   select.add(new Option((slot+1)+'. '+unit.name+'　'+stat,slot));
  });
  panel.classList.add('cartSelect');
  panel.append(node('b',block?impactDice+'D6ダメージ（防御適用・戦闘不能時はHP1で復活）':'トロッコのHPは'+cartHP+'。攻撃は1回だけ！'),select,
   button('戻る',()=>{delete ev.action;update()}),
   button(block?'受け止める':'攻撃する',()=>resolve(ev.action,Number(select.value)),'primary'));
 }
 function draw(){
  panel.replaceChildren();
  panel.classList.remove('cartSelect');
  art.onclick=null;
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
     panel.append(button(label,()=>{ev.target=target;update()}));
    }
    panel.append(button('トロッコを見過ごす',()=>resolve('skip')));
    return;
   }
   if(ev.action){selectUnit();return}
   for(const [action,label] of [['block','トロッコを受け止める'],['attack','トロッコを攻撃する']]){
    panel.append(button(label,()=>{ev.action=action;update()}));
   }
   panel.append(button('見過ごす',()=>resolve('skip')));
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
  panel.append(text);
  art.onclick=next;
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
 return !!run?.owned.some(i=>hasAffiliation(templates[i],tag));
}

// Call once on committing an event check, never when rendering choices.
function rollEventSkill(slot,skill,previewUnit=null){
 const unit=previewUnit??templates[run.owned[slot]];
 const value=derive(unit).exploration?.checks[skill];
 if(!Number.isFinite(value))return null;
 const boost=unit.type==='kagami'&&['力技','俊敏'].includes(skill)&&(previewUnit||nextDeployment(slot).pp>=5);
 if(boost&&!previewUnit)unitCondition(slot).ppMissing+=5;
 const bonus=boost?12:0;
 const faces=[];
 const rolled=roll(1,false,{faces});
 const outcome=faces[0]===6?'クリティカル！':faces[0]===1?'ファンブル！':'';
 const detail=outcome+faces.map((n,i)=>n<0?'−'+(-n):i?'＋'+n:n).join('');
 return {value,bonus,roll:rolled,total:value+bonus+rolled,detail};
}
function renderWisdom(el,replay=false){
 const ev=replay?{line:0}:run.event;
 const pool=replay?[...basics,...pcs]:run.owned;
 const scene=node('section',undefined,'alleyScene cartScene wisdom');
 const art=node('div',undefined,'alleyArt'),actor=node('div');
 const panel=node('div',undefined,'alleyPanel');
 panel.setAttribute('aria-live','polite');
 art.append(actor,node('h1',this.title));
 scene.append(art,panel);
 el.append(scene);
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
 function resolve(slot){
  if(ev.result)return;
  let report='',success=false;
  if(slot!==undefined){
   const unit=templates[pool[slot]];
   const {value,total,detail}=rollEventSkill(slot,'閃き',replay?unit:null);
   success=total>=15;
   report=unit.name+'　閃き '+value+' ＋ 1D6（'+detail+'）＝ '+total+' ／ 難易度15　'+(success?'成功！':'失敗');
  }
  let reward='報酬なし';
  if(success){
   const owned=!replay&&pool.includes(byKey.kagami);
   if(!owned&&!replay)gainUnit(byKey.kagami);
   reward=owned?'カガミ・カスレフティスはすでに仲間です。':'カガミ・カスレフティスが仲間になった！';
  }
  ev.result={success,report,reward};
  ev.line=0;
  draw();
 }
 function draw(){
  if(!replay)storeRun();
  panel.replaceChildren();
  art.onclick=null;
  const r=ev.result;
  const lines=r?[...(r.report?[r.report]:[]),...(r.success?solved:missed),r.reward]:intro;
  const line=lines[ev.line];
  actor.className=!r&&ev.line===0?'empty':(!r?ev.line<4:!r.success&&ev.line>=lines.length-3)?'sleep':'awake';
  if(!line){
   const select=node('select');
   select.setAttribute('aria-label','閃き判定を行うユニット');
   pool.forEach((i,slot)=>{
    const unit=templates[i],value=derive(unit).exploration?.checks['閃き'];
    if(Number.isFinite(value))select.add(new Option((slot+1)+'. '+unit.name+'　閃き '+value+'＋1D6',slot));
   });
   const check=button('閃き判定',()=>resolve(Number(select.value)),'primary');
   check.disabled=!select.length;
   panel.classList.add('cartSelect');
   panel.append(node('b','閃き判定　難易度【15】'),select,button('答えない',()=>resolve()),check);
   return;
  }
  panel.classList.remove('cartSelect');
  const last=r&&ev.line===lines.length-1;
  const next=()=>{
   if(last)return replay?openEventGuide():finishInterlude();
   ev.line++;
   draw();
  };
  const speaker=last?'イベント結果':r?.report===line?'判定結果':line.startsWith('「')?'カガミ':'スヴァリン警備事務所';
  const text=button('',next,'alleyLine');
  text.append(node('b',speaker),node('span',line),node('small',last?(replay?'イベント一覧へ ▶':'次のステージへ ▶'):'次へ ▼'));
  panel.append(text);
  art.onclick=next;
 }
 draw();
}
