'use strict';
// Developer-only replay. No script tag, menu entry or connection to a player's browser.
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

function simulate({input,repeats,compare,seed}){
 const noop=()=>{};
 refresh=log=recordDefeat=discover=storeRun=noop;
 sound.play=sound.scene=noop;
 mode='training';
 if(input&&!validTrainingRoster(input.formation))throw Error('Invalid training teams or too many deployed units');
 const plan=input?.plan||'auto';
 if(input){
  $('terrain').value=input.terrain;
  for(const [side,id] of ['trainingFundsL','trainingFundsR'].entries()){
   const n=input.openingFunds?.[side];
   $(id).value=Number.isSafeInteger(n)&&n>=0?n:0;
  }
  for(const [field,key] of [['hpBase','base'],['hpMul','mul'],['interval','interval'],['agility','agility']]){
   $(field).value=input.settings[key];
  }
 }
 const team=input?input.formation.map(u=>{
  const base=templates.find(t=>unitKey(t)===u.key);
  if(!base)throw Error('Unknown unit '+u.key);
  const member=clone(base);
  for(const field of ['id','side','x','y','tactic','p','atk','range','normal','skill','power','cost','every','srange','rage','order']){
   if(Object.hasOwn(u,field))member[field]=u[field];
  }
  return member;
 }):clone(roster);
 if(compare&&!Object.hasOwn(relicBook,compare))throw Error('Unknown relic '+compare);
 const stock=(input?.relics??[]).filter(k=>k!==compare);
 const variants=compare?[stock,stock.concat(compare)]:[stock];
 if(variants.some(items=>items.length>trainingRelicLimit))throw Error('Too many relics');
 function play(keys,n){
  rng=()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296};
  state='setup';time=0;
  trainingTactic=plan;trainingRelics=keys.slice();roster=clone(team);
  selected=roster[0]?.id;nextId=Math.max(0,...roster.map(u=>u.id))+1;
  start();
  if(state!=='running')throw Error($('result').textContent);
  for(let k=0;k<3800&&state==='running';k++)tick(.05);
  if(state!=='done')throw Error('Battle did not end');
  const sides=new Set(units.filter(u=>u.hp>0).map(u=>u.side));
  const sole=sides.size===1?units.find(u=>u.hp>0):null;
  return {winner:sole?(sole.originalSide??sole.side):null,seconds:+time.toFixed(2)};
 }
 const trials=[];
 for(let j=0;j<repeats;j++){
  const n=(seed+Math.imul(2654435761,j))>>>0;
  trials.push({seed:n,fights:variants.map(keys=>play(keys,n))});
 }
 const summary=variants.map((relics,i)=>{
  const fights=trials.map(t=>t.fights[i]);
  const count=side=>fights.filter(r=>r.winner===side).length;
  return {relics,blue:count(0),red:count(1),...(currentTerrain()==='sumaHome'?{suma:count(2)}:{}),draw:count(null),blueRate:count(0)/repeats,
   meanSeconds:fights.reduce((total,f)=>total+f.seconds,0)/repeats};
 });
 return {schema:'ygg-lab-v1',version:gameVersion,inputId:input?.id??null,compare,seed,repeats,summary,trials};
}
async function main(){
 const [file,out,num='30',compare='',arg='1']=process.argv.slice(2);
 const repeats=Number(num),seed=Number(arg);
 if(!out||!Number.isInteger(repeats)||repeats<1||repeats>5000||!Number.isSafeInteger(seed))throw Error('Usage: node scripts/auto-battle.cjs <plays.json | -> <new-output.json> [repeats] [relic] [seed]');
 if(fs.existsSync(out))throw Error('Choose a new output path');
 let input=null;
 if(file!=='-'){
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  input=data.training?.at(-1);
  if(data.schema!=='ygg-play-v2'||!Array.isArray(input?.formation))throw Error('Expected a v2 export with a new training battle');
 }
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,headless:true,args:['--disable-gpu']});
 try{
  const p=await b.newPage({offline:true});
  await p.addInitScript(()=>{window.yggBenchmark=true;window.requestAnimationFrame=()=>0});
  await p.goto(pathToFileURL(path.resolve(__dirname,'..','index.html')).href);
  const result=await p.evaluate(simulate,{input,repeats,compare,seed});
  fs.writeFileSync(out,JSON.stringify(result),{flag:'wx'});
  console.log(result.summary);
 }finally{await b.close()}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={simulate};
