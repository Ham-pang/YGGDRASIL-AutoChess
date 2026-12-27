import '../../assets/ui/history-format.js';

const {maxRows,maxBytes,forCloud}=globalThis.yggHistoryFormat;
const origin='https://ham-pang.github.io';
const cors={
 'Access-Control-Allow-Origin':origin,
 'Access-Control-Allow-Methods':'POST',
 'Access-Control-Allow-Headers':'Content-Type',
 'Access-Control-Max-Age':'86400',
 'Cache-Control':'no-store',
 'Vary':'Origin'
};

export default {
 async fetch(request,env){
  if(new URL(request.url).pathname!=='/v1/plays')return new Response(null,{status:404});
  if(request.headers.get('Origin')!==origin)return new Response(null,{status:403});
  const reply=status=>new Response(null,{status,headers:cors});
  if(request.method==='OPTIONS')return reply(204);
  if(request.method!=='POST')return reply(405);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')||request.headers.has('Content-Encoding'))return reply(415);
  const length=Number(request.headers.get('Content-Length'));
  if(!Number.isSafeInteger(length)||length<1||length>maxBytes)return reply(413);
  // IP is used only for the built-in limiter. Neither addresses nor headers go to D1.
  const {success}=await env.SUBMISSIONS.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});
  if(!success)return reply(429);
  let rows;
  try{
   const body=await request.json();
   if(!Array.isArray(body)||!body.length||body.length>maxRows)return reply(400);
   rows=body.map(forCloud);
   if(rows.some(r=>!r))return reply(400);
  }catch{return reply(400)}
  try{
   const insert=env.DB.prepare('INSERT INTO plays(id,payload) VALUES (?,?) ON CONFLICT(id) DO NOTHING');
   await env.DB.batch(rows.map(r=>insert.bind(r.id,JSON.stringify(r))));
   return reply(204);
  }catch{return reply(503)}
 }
};
