'use strict';
// node scripts/tier-summary.cjs results.json summary.csv
const fs=require('node:fs');
function grade(c,n){
 return [[65,'S+'],[55,'S'],[45,'A'],[35,'B'],[25,'C'],[20,'D'],[0,'E']].find(([min])=>c*100>=min*n)[1];
}
function summarize(d){
 if(d.schema!=='ygg-campaign-v1'||d.rows.length!==d.count)throw Error('Expected ygg-campaign-v1');
 const count=(xs,f)=>xs.filter(f).length;
 const summary=d.units.map((u,i)=>{
  const sims=d.rows.map(r=>r.rows[i]);
  const stage=Array.from({length:7},(_,v)=>count(sims,s=>s[1]>=v+4));
  const early=u.starter?count(sims,s=>s[0]===3):null;
  const [,,,late,,boss,clear]=stage;
  const sum=stage.reduce((n,x)=>n+x,0);
  function pair(rows){
   const t=rows.map(q=>q.rows[i]),a=count(t,s=>s[3]),b=count(t,s=>s[4]),hit=count(t,s=>s[3]&&s[4]);
   return [t.length,a,b,a-hit,b-hit];
  }
  const purchases=sims.reduce((n,s)=>n+s[2],0)/sims.length;
  return {...u,grade:grade(clear,d.count),early,late,boss,clear,sum,stage,purchases,special:d.relicNames[u.relic],
   paired:pair(d.rows),endPair:pair(d.rows.filter(r=>r.level!==10)),bossPair:pair(d.rows.filter(r=>r.level===10))};
 });
 return {n:d.count,battles:d.battles,version:d.version,summary:summary.sort((a,b)=>b.clear-a.clear||b.sum-a.sum)};
}
function csv(d){
 const rate=(w,n)=>w==null||!n?'':(100*w/n).toFixed(1)+'%';
 const header=['Ver.','Tier','ユニット','Lv4加入の試行数','全クリア数','全クリア率','初期選択時のLv3通過率',
  'Lv8到達数','Lv10到達数','Lv8・9通過率','Lv10突破率','平均購入数','比較レリック','比較ペア数','なし勝率','あり勝率','差（ポイント）',
  'なしだけ勝利','ありだけ勝利','終盤なし','終盤あり','ボスなし','ボスあり'];
 const rows=d.summary.map(u=>{
  const [n,a,b,onlyA,onlyB]=u.paired;
  return [d.version,u.grade,u.name,d.n,u.clear,rate(u.clear,d.n),rate(u.early,d.n),u.late,u.boss,rate(u.boss,u.late),rate(u.clear,u.boss),
   u.purchases.toFixed(2),u.special,n,rate(a,n),rate(b,n),((b-a)*100/n).toFixed(1),onlyA,onlyB,
   ...[u.endPair,u.bossPair].flatMap(([t,x,y])=>[rate(x,t),rate(y,t)])];
 });
 const quote=x=>'"'+String(x).replace(/"/g,'""')+'"';
 return '\uFEFF'+[header,...rows].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
}
if(require.main===module){
 const [file,dest]=process.argv.slice(2);
 if(!file||!dest)throw Error('Usage: node scripts/tier-summary.cjs <run.json> <new.csv>');
 const data=summarize(JSON.parse(fs.readFileSync(file,'utf8')));
 fs.writeFileSync(dest,csv(data),{flag:'wx'});
 console.log(data.battles+' battles / '+data.n+' trials / '+data.summary.length+' units');
}
module.exports={summarize,grade,csv};

