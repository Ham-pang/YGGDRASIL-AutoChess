'use strict';
// Only the maintainer runs Wrangler. No Cloudflare credentials go in the game.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const config=JSON.parse(fs.readFileSync(path.join(__dirname,'worker.config.json'),'utf8'));
const db=config.d1_databases[0];
const cli=path.join(path.dirname(require.resolve('wrangler/package.json')),'bin/wrangler.js');
function wrangler(args,json=false){
 const data=execFileSync(process.execPath,[cli,...args,...(json?['--json']:[])],{
  cwd:__dirname,encoding:'utf8',maxBuffer:64*1024*1024,
  stdio:['ignore',json?'pipe':'inherit','inherit'],env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true'}
 });
 if(json)return JSON.parse(data);
}
function query(sql){
 const [response]=wrangler(['d1','execute',db.database_name,'--remote','--command',sql],true);
 if(!response?.success)throw Error('D1 query failed');
 return response.results;
}
function deploy(updateSchema=true){
 const info=wrangler(['d1','info',db.database_name],true);
 if(!info.uuid||info.name!==db.database_name)throw Error('Unexpected D1 database');
 db.database_id=info.uuid;
 const conf=path.join(__dirname,'wrangler.remote.json');
 fs.writeFileSync(conf,JSON.stringify(config),{flag:'wx'});
 try{
  if(updateSchema)wrangler(['d1','execute',db.database_name,'--remote','--file','schema.sql','--yes','--config',conf]);
  wrangler(['deploy','--config',conf]);
 }finally{fs.unlinkSync(conf)}
}
function download(dest){
 if(!dest||!dest.endsWith('.json'))throw Error('新しいJSONファイルの保存先を指定してください。');
 if(fs.existsSync(dest))throw Error('出力先が既に存在します。');
 const [{end}]=query('SELECT coalesce(max(n),0) AS end FROM plays');
 const grouped=new Map();
 for(let cursor=0;cursor<end;){
  const rows=query('SELECT n,payload FROM plays WHERE n>'+cursor+' AND n<='+end+' ORDER BY n LIMIT 200');
  if(!rows.length)throw Error('戦績の再取得が必要です。');
  for(const {n,payload} of rows){
   const r=JSON.parse(payload);
   if(!grouped.has(r.runId))grouped.set(r.runId,{id:r.runId,entries:[]});
   grouped.get(r.runId).entries.push(r);
   cursor=n;
  }
 }
 const runs=[...grouped.values()];
 for(const run of runs)run.entries.sort((a,b)=>a.seq-b.seq);
 fs.writeFileSync(dest,JSON.stringify({schema:'ygg-play-v2',runs,training:[]}),{flag:'wx'});
 console.log(runs.length+'ランを書き出しました。');
}
const [cmd,arg]=process.argv.slice(2);
if(cmd==='deploy')deploy();
else if(cmd==='deploy-worker')deploy(false);
else if(cmd==='export')download(arg);
else if(cmd==='stats'&&arg==='funds'){
 console.table(query(fs.readFileSync(path.join(__dirname,'funds.sql'),'utf8')));
}else if(cmd==='stats'){
 const view={stage:'stage_stats',unit:'unit_stats',relic:'relic_stats'}[arg||'stage'];
 if(typeof view!=='string')throw Error('stage, unit, relic, funds のいずれかを指定してください。');
 console.table(query('SELECT * FROM '+view+' ORDER BY 1,2,3'));
}else{
 console.log('node scripts/cloudflare/admin.cjs  deploy | deploy-worker | stats [stage|unit|relic|funds] | export <new.json>');
 process.exitCode=1;
}
