'use strict';

// Draw from one ordered run, independent of the viewport, filters and open details.
async function runImage(entries,names,relicName,resultName){
 const first=entries[0],last=entries.at(-1),battles=entries.filter(r=>r.kind==='battle');
 const fighters=new Map(),totals={damage:0,seconds:0,win:0,draw:0,loss:0};
 let legacy=false,items=new Set();
 for(const row of entries){
  const owned=row.after?.relics??row.relics;
  if(owned)items=new Set(owned);
  if(row.kind==='buy')items.add(row.relic);
 }
 const fights=battles.map(r=>{
  let damage=0;
  const team=r.members.filter(m=>!m.side);
  for(const m of team.concat((r.reinforcements||[]).filter(m=>!m.side))){
   const extra=!team.includes(m),id=[extra?'extra':'party',m.member??'',m.key].join('/');
   const stat=fighters.get(id)||{key:m.key,member:m.member,extra,damage:0,healing:0,appearances:0};
   stat.damage+=m.damage;stat.healing+=m.healing;stat.appearances++;
   fighters.set(id,stat);
   if(!yggHistoryFormat.hasDamageBreakdown(m))legacy=true;
   damage+=m.damage;
  }
  totals.seconds+=r.seconds;totals.damage+=damage;totals[r.result]++;
  const alive=team.filter(m=>m.status?m.status==='alive':m.hpEnd>0).length;
  return {...r,damage,survivors:alive+' / '+team.length};
 });
 const party=[...fighters.values()].sort((a,b)=>b.damage-a.damage||b.healing-a.healing);
 const relics=[...items].map(relicName);
 const stamp=new Date(first.at);
 const date=first.dayOnly?stamp.toISOString().slice(0,10):stamp.toLocaleString('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
 const level=String(last.level).padStart(2,'0');
 const outcome=last.ending==='clear'?'全10ステージクリア':last.ending==='lost'?'ラン終了':'進行中';
 const width=1120,height=534+Math.max(1,party.length)*62+Math.max(1,fights.length)*46+Math.max(1,Math.ceil(relics.length/3))*38+(legacy?38:0);
 if(height>16384)throw Error('Run image too tall');
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d',{alpha:false});
 const white='#f4f8ff',gold='#ffda76',ice='#76e3ff',muted='#b5c9e9',pink='#ff9ca7',ink='#08132a',line='#314e78';
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const number=n=>Math.round(n).toLocaleString('ja-JP');
 const clock=s=>Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒';
 const label=(value,x,y,size,color=white,align='left',limit=1010)=>{
  c.font='bold '+size+'px DotGothic16, "Yu Gothic", Meiryo, sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
  c.fillText(String(value),x,y,limit);
 };
 // file: images taint a canvas in some browsers. The numbered tiles and
 // progress scale are drawn locally even when portraits cannot be exported.
 const images=new Map();
 if(location.protocol==='https:'||location.protocol==='http:'){
  for(const u of templates){
   const key=unitKey(u);
   if(party.some(m=>m.key===key))images.set(key,unitFace(u));
  }
 }
 await Promise.all([document.fonts.ready,...[...images].map(async([key,img])=>{
  try{await img.decode();if(new URL(img.src).origin!==location.origin)images.delete(key)}
  catch{images.delete(key)}
 })]);
 rect(0,0,width,height,ink);
 rect(18,18,width-36,height-36,line);rect(21,21,width-42,height-42,ink);
 rect(21,21,width-42,133,'#11264b');
 for(let i=0;i<8;i++)rect(666+i*24,21,10,133,i%2?'#152c53':'#182f57');
 rect(21,21,9,133,gold);
 label('鋼鉄のユグドラシル   /   YGGDRASIL AUTO CHESS',54,57,23,ice);
 label(outcome,50,111,47,last.ending==='lost'?pink:gold);
 label('STAGE  '+level+' / 10',1064,69,35,white,'right');
 for(let i=1;i<=10;i++){
  const cleared=fights.some(f=>f.level===i&&f.result==='win');
  rect(737+(i-1)*33,109,28,11,cleared?gold:i===last.level?ice:line);
 }
 const metrics=[['戦闘結果',totals.win+'勝 '+totals.loss+'敗 '+totals.draw+'分'],['累計戦闘時間',clock(totals.seconds)],[legacy?'与ダメージ ※':'対敵ダメージ',number(totals.damage)],['所持レリック',relics.length+'個']];
 metrics.forEach(([name,value],i)=>{
  const x=44+i*260;
  rect(x,170,252,92,'#102040');label(name,x+16,195,21,muted);
  label(value,x+16,234,31,i===2?gold:white,'left',220);
 });
 let y=278;
 function heading(title,cols){
  rect(44,y,1032,48,'#1e3961');rect(44,y,6,48,ice);
  label(title,65,y+23,25,ice);
  for(const [text,x] of cols)label(text,x,y+23,20,white,'right');
  y+=48;
 }
 function empty(h){label('記録なし',64,y+h/2,21,muted);y+=h}
 heading('味方の戦績',[['出撃数',553],[legacy?'与ダメージ ※':'対敵ダメージ',903],['HP回復',1054]]);
 if(!party.length)empty(62);
 party.forEach((m,i)=>{
  const center=y+31,accent=i===0&&m.damage>0?gold:ice;
  rect(44,y,1032,62,i%2?'#0c1933':'#112243');
  const img=images.get(m.key);
  rect(57,y+6,50,50,'#223c62');
  if(img){
   const side=Math.min(img.naturalWidth,img.naturalHeight);
   c.drawImage(img,(img.naturalWidth-side)/2,0,side,side,57,y+6,50,50);
  }else label(String(i+1).padStart(2,'0'),82,center,23,accent,'center',46);
  const tag=m.extra?'増援':m.member?'#'+m.member:'';
  label(names.get(m.key)||m.key,122,center,24,white,'left',312);
  label(tag,488,center,18,muted,'right',50);
  label(m.appearances,553,center,23,white,'right',55);
  rect(588,y+25,196,12,'#07142d');
  if(m.damage>0)rect(588,y+25,Math.max(2,Math.round(196*m.damage/party[0].damage)),12,accent);
  label(number(m.damage),903,center,25,accent,'right',109);
  label(number(m.healing),1054,center,23,white,'right',123);
  y+=62;
 });
 y+=16;
 heading('ステージ別の結果',[['勝敗',609],['生存 / 出撃',755],['時間',884],[legacy?'与ダメージ ※':'対敵ダメージ',1054]]);
 if(!fights.length)empty(46);
 fights.forEach((r,i)=>{
  const center=y+23;
  rect(44,y,1032,46,i%2?'#0c1933':'#112243');
  label('Lv'+String(r.level).padStart(2,'0'),64,center,22,muted);
  label(encounterName(r.stage)||'—',146,center,22,white,'left',355);
  label(resultName(r.result),609,center,22,r.result==='win'?ice:r.result==='loss'?pink:gold,'right');
  label(r.survivors,755,center,22,white,'right');
  label(r.seconds.toFixed(1)+'秒',884,center,22,white,'right',116);
  label(number(r.damage),1054,center,23,white,'right',150);
  y+=46;
 });
 y+=16;
 heading('所持レリック',[]);
 if(!relics.length)empty(38);
 for(let i=0;i<relics.length;i++){
  const x=64+i%3*346;
  rect(x,y+16,8,8,gold);label(relics[i],x+19,y+20,21,white,'left',297);
  if(i%3===2||i===relics.length-1)y+=38;
 }
 if(legacy){label('※ 旧集計を含むため、与ダメージには自傷・巻き添えが含まれる場合があります。',60,y+21,20,gold);y+=38}
 rect(44,y+6,1032,2,line);
 label(date+'  ／  Ver. '+last.version,58,y+31,19,muted,'left',430);
 label('増援は種類ごとに合算。生存数は出撃者のみ。',1060,y+31,19,muted,'right');
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('PNG encoding failed');
 return {blob,name:'ygg-run-'+date.replace(/\D/g,'')+'-lv'+level+'.png'};
}
