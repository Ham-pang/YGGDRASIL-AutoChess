'use strict';

// 編集・保存の対象は編成時の構成。使い切りのレリックは戦闘ごとのコピーから消費する。
let trainingRelics=[],trainingBattleRelics=[];
const trainingRelicLimit=30;
const trainingCounts=['autoGeneric','autoStar2','autoStar3','autoStar4','autoStar5'];
function trainingTotal(){
 return trainingCounts.reduce((sum,id)=>sum+Number($(id).value),0);
}
function trainingPool(category){
 return indices.filter(i=>unitGroup(templates[i])===category&&!templates[i].companionOnly);
}
function validTrainingRoster(list,limit=deploymentLimit){
 if(!Array.isArray(list)||list.length>limit*2)return false;
 const counts=[0,0];
 return list.every(u=>(u?.side===0||u?.side===1)&&++counts[u.side]<=limit);
}
// 旧版は各陣営15体まで保存可能。読み込み時だけ先頭の出撃上限までに絞る。
function loadTrainingRoster(list){
 if(!validTrainingRoster(list,15))throw Error('invalid training roster');
 const counts=[0,0];
 return list.filter(u=>++counts[u.side]<=deploymentLimit);
}
function trainingAllies(){
 if(mode!=='training'||state!=='setup')return;
 const counts=trainingCounts.map(id=>Number($(id).value));
 if(trainingTotal()<1||trainingTotal()>deploymentLimit)return;
 const ids=[];
 for(let i=counts.length-1;i>=0;i--){
  const pool=trainingPool('star'+(i+1));
  for(let n=0;n<counts[i];n++){
   const id=pick(pool);
   ids.push(id);
   if(uniqueMember(id))pool.splice(pool.indexOf(id),1);
  }
 }
 roster=roster.filter(u=>u.side===1);
 addFormation({ids,shape:F(rng()*3)},0,0);
 roster.sort((a,b)=>a.side-b.side);
 selected=roster[0].id;
 refresh();
 $('result').textContent='青チーム　'+counts.map((count,i)=>'★'+(i+1)+' '+count+'体').join('・');
}
function syncTrainingPicker(key){
 const group=document.querySelectorAll('input[name="category'+key+'"]');
 const current=[...group].find(r=>r.checked)??group[0];
 current.checked=true;
 const category=current.value;
 const picker=$('preset'+key),previous=picker.value;
 const matches=trainingPool(category);
 // 手動追加にだけ全コストのタローマンを並べる。自動編成は図鑑の★5枠のみ。
 if(/^star[0-4]$/.test(category))matches.push(byKey.taroman);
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
 const count=$('autoRelicCount'),sizes=trainingCounts.map(id=>$(id));
 for(const [index,size] of sizes.entries()){
  // ★１・★２は重複可。それ以外は実際の候補数まで選べる。
  const pool=trainingPool('star'+(index+1));
  const max=pool.some(id=>!uniqueMember(id))?deploymentLimit:Math.min(deploymentLimit,pool.length);
  for(let n=0;n<=max;n++)size.add(new Option(n+'体',n));
  size.value=String([2,0,0,1,0][index]);
  size.onchange=()=>{
   // 変更した人数を優先し、合計が上限を超えた分だけほかの枠を減らす。
   let excess=trainingTotal()-deploymentLimit;
   for(const other of sizes){
    if(other===size||excess<=0)continue;
    const remove=Math.min(excess,Number(other.value));
    other.value=String(Number(other.value)-remove);
    excess-=remove;
   }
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
