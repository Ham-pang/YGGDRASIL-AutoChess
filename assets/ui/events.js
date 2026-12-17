'use strict';
// Registration order sets the fixed encounters until all nine gaps can be filled.
const journeyEvents = [{id:'face', title:'あの顔を撃つのはあなた', render:renderFaceEvent}];

function advanceAfterRewards(){
 const seen=run.seenEvents??=[];
 const event=journeyEvents.length>=9
  ? pick(journeyEvents.filter(e=>!seen.includes(e.id)))
  : journeyEvents[run.level-1];
 if(event&&!seen.includes(event.id)){
  seen.push(event.id);
  run.event={id:event.id,block:0,line:0};
  run.phase='event';
  showRun();
 }else finishInterlude();
}

function finishInterlude(){
 delete run.event;
 run.level++;
 nextLevel();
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
