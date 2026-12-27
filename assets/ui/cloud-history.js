'use strict';

// The grant links a new run to this browser's current setting and never leaves the device.
function createCloudHistory(access,recording,id){
 const url='https://ygg-autochess-stats.ygg-autochess.workers.dev/v1/plays';
 const available=location.origin==='https://ham-pang.github.io'&&!window.yggBenchmark;
 const key='ygg.history.consent.v1';
 const {maxRows,maxBytes,forCloud}=yggHistoryFormat;
 let timer,controller,busy=false,changed=false,delay=10000,notice='',refresh=()=>{};
 function grant(){
  if(available&&recording()){
   try{return localStorage.getItem(key)||''}catch{}
  }
  return '';
 }
 function status(msg){notice=msg;refresh()}
 function schedule(ms=3000){
  if(!grant()||timer)return;
  if(busy){changed=true;return}
  timer=setTimeout(()=>{timer=null;flush()},ms);
 }
 function enqueue(store,r,permission){
  if(!permission||permission!==grant())return;
  try{
   const row=forCloud(r);
   if(row)store.put({id:r.id,permission,row});
  }catch{} // Never interrupt the local journal for an optional upload.
 }
 async function flush(){
  const permission=grant();
  if(!permission||busy)return;
  busy=true;changed=false;
  let again;
  try{
   const batch=await access(store=>store.getAll(null,maxRows));
   if(permission!==grant()||!batch.length)return;
   const rows=[],done=[];
   let bytes=2;
   for(const item of batch){
    if(item.permission!==permission){done.push(item.id);continue}
    const size=new Blob([JSON.stringify(item.row)]).size+1;
    if(size+2>maxBytes){done.push(item.id);continue}
    if(bytes+size>maxBytes)break;
    bytes+=size;
    rows.push(item.row);
    done.push(item.id);
   }
   if(rows.length){
    controller=new AbortController();
    const timeout=setTimeout(()=>controller?.abort(),15000);
    try{
     const res=await fetch(url,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',
      redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(rows),signal:controller.signal});
     if(res.status!==204)throw Error('upload');
    }finally{clearTimeout(timeout);controller=null}
   }
   if(permission!==grant())return;
   await access(store=>{for(const id of done)store.delete(id)});
   delay=10000;
   if(rows.length)status('送信済み');
   if(batch.length===maxRows||batch.length>done.length)again=1500;
  }catch{
   if(permission===grant()){
    status('送信待ちです。自動で再試行します。');
    again=delay;
    delay=Math.min(delay*2,15*60*1000);
   }
  }finally{
   busy=false;
   if(again||changed)schedule(again);
  }
 }
 function cancel(){
  clearTimeout(timer);timer=null;
  controller?.abort();
  delay=10000;
  status('');
 }
 function disable(){
  if(!available)return;
  // An empty string is an explicit off. Only a missing key gets the default.
  try{localStorage.setItem(key,'')}catch{}
  cancel();
  access(store=>store.clear()).catch(()=>{});
 }
 function panel(){
  const group=node('section',undefined,'historyCloud');
  if(!available){
   group.append(node('small','この環境の戦績は端末にのみ記録します。オンライン集計はGitHub Pagesの公開版で参加できます。'));
   return group;
  }
  const toggle=node('input');toggle.type='checkbox';
  const label=node('label','戦績を開発者に送信する');
  label.prepend(toggle);
  const state=node('small');state.setAttribute('role','status');
  refresh=()=>{
   toggle.checked=!!grant();
   toggle.disabled=!recording();
   state.textContent=notice||(!recording()?'端末への記録が必要です。':toggle.checked?'参加中':'送信しません');
  };
  toggle.onchange=()=>{
   if(!toggle.checked)return disable();
   try{
    localStorage.setItem(key,id());
    status('次のランから送信します。');
   }catch{status('設定を保存できないため送信しません。')}
  };
  group.append(label,state);refresh();
  return group;
 }
 function init(runKey){
  if(!available)return;
  try{
   if(localStorage.getItem(key)===null){
    // Older clients removed the key on opt-out. A grant left in the save identifies that case.
    const revoked=JSON.parse(localStorage.getItem(runKey))?.historyGrant;
    localStorage.setItem(key,recording()&&!revoked?id():'');
   }
  }catch{} // If storage is unavailable, keep uploads off.
  window.addEventListener('online',()=>schedule(500));
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)cancel()});
  schedule();
 }
 return {init,grant,enqueue,schedule,disable,panel,update:()=>refresh()};
}
