'use strict';

// 編集・保存の対象は編成時の構成。使い切りのレリックは戦闘ごとのコピーから消費する。
let trainingRelics=[],trainingBattleRelics=[];
const trainingRelicLimit=30;
function trainingPool(category){
 return indices.filter(i=>unitCategory(templates[i])===category&&!templates[i].companionOnly);
}
function trainingAllies(){
 if(mode!=='training'||state!=='setup')return;
 const common=Number($('autoGeneric').value),unique=Number($('autoPC').value);
 if(common+unique<1||common+unique>10)return;
 const ids=[...sample(trainingPool('pc'),unique),...Array.from({length:common},()=>pick(basics))];
 roster=roster.filter(u=>u.side===1);
 addFormation({ids,shape:F(rng()*3)},0,0);
 roster.sort((a,b)=>a.side-b.side);
 selected=roster[0].id;
 refresh();
 $('result').textContent='青チーム　★１ '+common+'体・★２以上 '+unique+'体';
}
function syncTrainingPicker(key){
 const group=document.querySelectorAll('input[name="category'+key+'"]');
 const current=[...group].find(r=>r.checked)??group[0];
 current.checked=true;
 const category=current.id.slice(0,-1);
 const picker=$('preset'+key),previous=picker.value;
 const matches=trainingPool(category);
 picker.replaceChildren(...matches.map(i=>new Option(templates[i].name,String(i))));
 if(previous!==''&&matches.includes(Number(previous)))picker.value=previous;
 else if(matches.length)picker.value=String(matches[0]);
 else picker.add(new Option('登録ユニットなし',''));
 picker.disabled=!matches.length;
}
function setTrainingRelics(keys){
 const available=Array.isArray(keys)?keys.filter(k=>typeof k==='string'&&Object.hasOwn(relicBook,k)):[];
 trainingRelics=[...new Set(available)].slice(0,trainingRelicLimit);
 $('autoRelicCount').value=String(trainingRelics.length);
 $('editRelicCount').textContent=trainingRelics.length;
 updateBattleInventory();
 refresh();
}
function editTrainingRelics(){
 if(mode!=='training'||state!=='setup')return;
 const panel=$('trainingRelicPanel'),list=$('trainingRelicList');
 const chosen=new Set(trainingRelics);
 list.replaceChildren();
 function sync(){
  $('chosenRelics').textContent=chosen.size+' / '+trainingRelicLimit;
  $('clearTrainingRelics').disabled=!chosen.size;
  for(const box of list.querySelectorAll('input')){
   box.checked=chosen.has(box.value);
   box.disabled=!box.checked&&chosen.size>=trainingRelicLimit;
  }
 }
 for(const [key,[name,description]] of Object.entries(relicBook)){
  const row=node('label'),box=node('input'),info=node('span');
  box.type='checkbox';box.value=key;box.setAttribute('aria-label',name);
  box.onchange=()=>{if(box.checked)chosen.add(key);else chosen.delete(key);sync()};
  info.append(node('b',name),node('small',description));
  row.append(ui.relicIcon(key),info,box);list.append(row);
 }
 $('clearTrainingRelics').onclick=()=>{chosen.clear();sync()};
 $('applyTrainingRelics').onclick=()=>{
  if(mode==='training'&&state==='setup')setTrainingRelics([...chosen]);
  panel.close();
 };
 sync();
 panel.showModal();list.scrollTop=0;
}
function bindTrainingControls(){
 const common=$('autoGeneric'),unique=$('autoPC'),count=$('autoRelicCount');
 for(const [size,other,initial] of [[common,unique,2],[unique,common,1]]){
  for(let n=0;n<=10;n++)size.add(new Option(n+'体',n));
  size.value=String(initial);
  size.onchange=()=>{
   if(Number(size.value)+Number(other.value)>10)other.value=String(10-Number(size.value));
   updateUI();
  };
 }
 for(let n=0;n<=trainingRelicLimit;n++)count.add(new Option(n+'個',n));
 $('autoAlly').onclick=trainingAllies;
 $('autoRelics').onclick=()=>{
  if(mode!=='training'||state!=='setup')return;
  setTrainingRelics(sample(Object.keys(relicBook),Number(count.value)));
  $('result').textContent=trainingRelics.length?'青レリック　'+trainingRelics.length+'個を抽選':'青レリックを全解除';
 };
 $('editTrainingRelics').onclick=editTrainingRelics;
 $('closeTrainingRelics').onclick=()=>$('trainingRelicPanel').close();
 // ブラウザがフォーム入力を復元した場合も、分類と候補を一致させる。
 window.addEventListener('pageshow',()=>{
  for(const key of ['L','R'])syncTrainingPicker(key);
  updateUI();
 });
}
