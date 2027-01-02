const inkNames={inkWave:'千絵の海',inkOctopus:'蛸',inkBird:'鶯',inkFire:'火の玉'};
const spiritNames=['ガシャドクロ','提灯','竜'];
const [painterArt,spiritArt,printArt]=['shunya','hyaku','inkPrint'].map(key=>{
 const img=new Image();img.src='assets/images/sprites/'+key+'.png';return img;
});
function painterSheet(u,section,add){
 if(u.type==='hyaku'){
  add('通常攻撃','青い火の玉を飛ばす。',{pp:0,range:3});
  section('パッシブ能力');
  add('肉筆画帖','防御＋8',{pp:0,range:'自身'});
  add('創造タイプ','速度型 ／ ガシャドクロ・提灯・竜のいずれかの姿で出現');
  return;
 }
 add('千絵の海','前方に敵が2体以上いるとき、波でまとめて攻撃する。',{pp:4,range:3,shape:'扇状180°'});
 add('蛸','敵1体を攻撃し、命中時に制止を付与する。',{pp:4,range:6});
 add('鶯','PP不足時や共鳴時に敵1体を攻撃する。',{pp:1,range:6});
 section('パッシブ能力');
 add('地盾図','物理被弾時に富士山を描き防御＋8',{pp:4,range:'自身'});
 add('百物語','開戦時に1体召喚。戦闘不能になると即座に再召喚する。',{pp:10,when:'再召喚 '});
 add('諸国奇譚','力技・威圧・俊敏＋10',{pp:3,range:'探索'});
 add('森羅万象','共鳴と職人を得る');
 add('審美眼','観察眼の固定値を16に変更');
 section('SPE／カルマ');
 add('熟練','消費PPを1軽減');
 add('共鳴','自身の百物語が攻撃すると80％で同じ対象に鶯で援護',{pp:4,range:6});
 add('使役者','自身の百物語のHP・PP・ダメージ・命中・回避・行動値＋5');
 add('職人','技能判定成功で予算＋1Rd、倍差成功なら合計＋2Rd');
}
function paintSpirit(owner,cfg,again=false){
 if(!owner||owner.hp<=0)return;
 if(again){
  if(!activationReady(owner,10))return;
  spendPP(owner,10);
  if(owner.hp<=0)return;
 }
 const memberLook=pick(memberVariants.hyaku);
 const v=battleUnit({...templates[byKey.hyaku],memberLook,painterId:owner.id,summonerId:owner.id,side:owner.side,id:nextId++,...openPosition(owner.side,units)},cfg);
 applyServantBonus(v,cfg);
 units.push(v);
 if(mode==='rogue'&&!v.side)discover('units',unitKey(v));
 log(team(owner)+' 百物語：'+spiritNames[memberVariants.hyaku.indexOf(memberLook)]+'を'+(again?'再召喚':'召喚'));
 popup(v,'百物語','#ffe1a6');
 return v;
}
function inkCast(u,t,kind){
 u.facing=Math.sign(t.x-u.x)||u.facing;
 u.swingUntil=time+.55;
 effects.push({ink:kind,facing:u.facing,from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},ttl:1});
}
function fujiGuard(t){
 if(t.type!=='shunya'||!activationReady(t,4))return 0;
 spendPP(t,4);
 effects.push({ink:'fuji',facing:t.facing||(t.side?-1:1),from:{x:t.x,y:t.y},to:{x:t.x,y:t.y},ttl:1});
 log(team(t)+' 地盾図：防御＋8');
 return 8;
}
function painterAttack(u,t,enemies){
 if(u.type==='hyaku'){
  inkCast(u,t,'inkFire');attack(u,t,false,'inkFire');
  const painter=units.find(v=>v.id===u.painterId);
  if(painter?.hp>0&&t.hp>0&&!painter.stun&&!painter.holdLink&&!painter.eruptionFlight&&activationReady(painter,4,.8)){
   spendPP(painter,4);
   if(painter.hp>0){
    popup(painter,'共鳴','#b7deff');inkCast(painter,t,'inkBird');attack(painter,t,true,'inkBird');
   }
  }
  return;
 }
 const d=distance(u,t)||1,dx=(t.x-u.x)/d,dy=(t.y-u.y)/d;
 const waveRange=attackRange(u,3);
 const front=enemies.filter(v=>distance(u,v)<=waveRange&&(v.x-u.x)*dx+(v.y-u.y)*dy>=0);
 const kind=u.pp<ppCost(u,4)?'inkBird':front.length>=2?'inkWave':'inkOctopus';
 const wave=kind==='inkWave';
 spendPP(u,wave||kind==='inkOctopus'?4:1);
 if(u.hp<=0)return;
 inkCast(u,wave?{x:u.x+dx*waveRange,y:u.y+dy*waveRange}:t,kind);
 if(!wave){if(t.hp>0&&u.hp>0)attack(u,t,true,kind);return}
 const strike=prepareAreaAttack(u,true,kind,{center:t});
 const targets=withMonument(front,v=>distance(u,v)<=waveRange&&(v.x-u.x)*dx+(v.y-u.y)*dy>=0);
 for(const v of areaTargets(u,targets,true,kind))if(v.hp>0&&u.hp>0)strike(v);
}
function inkFrame(u,pose,age){
 const t=Math.max(0,age);
 if(u.type==='hyaku')return pose==='down'?2:pose==='attack'?1:0;
 if(pose==='walk')return F(t*8)%4;
 if(pose==='attack')return 4+Math.min(3,F(t*8));
 if(pose==='hit')return 10;
 if(pose==='down')return 11+Math.min(3,F(t*7));
 return pose==='guard'?9:8;
}
function drawInkUnit(c,u,i){
 if(u.type==='shunya'){
  const x=[0,314,627,941,1254],y=[0,313,627,939,1254],r=F(i/4),j=i%4,w=x[j+1]-x[j],h=y[r+1]-y[r];
  const pivot=[165,168,165,160,184,165,125,110,159,145,124,150,154,155,155][i];
  c.drawImage(painterArt,x[j],y[r],w,h,-pivot*.31,-[308,309,306,289][r]*.31,w*.31,h*.31);
  return;
 }
 const row=Math.max(0,memberVariants.hyaku.indexOf(u.memberLook));
 const frame=row*3+i;
 const [x,y,w,h]=[
  [0,0,380,385],[384,0,490,385],[805,60,441,325],
  [0,390,340,461],[345,387,510,450],[756,440,490,402],
  [0,854,360,409],[365,840,517,414],[775,912,471,342]
 ][frame];
 const k=[.24,.17,.22][row];
 // Breath and trailing ink cross the rectangular cell boundaries.
 const edge=[
  null,[[874,0],[874,175],[844,237],[805,283],[805,385]],
  [[875,60],[875,175],[845,237],[805,283],[805,385]],
  null,[[852,387],[852,640],[822,735],[755,775],[755,837]],
  [[856,440],[856,640],[827,735],[759,775],[759,842]],
  null,[[882,840],[882,1020],[826,1120],[785,1185],[772,1254]],
  [[886,912],[886,1020],[830,1120],[788,1185],[775,1254]]
 ][frame];
 c.save();
 c.translate(-w*k/2,-h*k-(i===2?0:5+3*Math.sin(time*5)));
 c.scale(k,k);
 if(edge){
  const side=i===1?0:w;
  c.beginPath();c.moveTo(side,0);
  for(const [a,b] of edge)c.lineTo(a-x,b-y);
  c.lineTo(side,h);c.closePath();c.clip();
 }
 c.drawImage(spiritArt,x,y,w,h,0,0,w,h);
 c.restore();
}
function inkEffect(c,kind,a,b,t,facing){
 if(!printArt.naturalWidth)return;
 const dir=facing||(b.x<a.x?-1:1);
 function stamp(i,x,y,w,h,alpha=1){
  c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha*=Math.max(0,Math.min(1,alpha));
  c.drawImage(printArt,i%3*418,F(i/3)*418,418,418,-w/2,-h/2,w,h);c.restore();
 }
 if(kind==='fuji'){
  // Reveal the summit first, keeping the lower edge clipped to the ground.
  const k=a.scale??1, w=184*k, h=96*k;
  const rise=1-Math.pow(1-Math.min(1,t/.36),2);
  c.save();
  c.translate(a.x+dir*47*k,a.y+3*k);
  c.scale(dir,1);
  c.globalAlpha*=Math.max(0,Math.min(1,(1-t)/.32));
  c.beginPath();c.rect(-w/2,-h,w,h);c.clip();
  c.drawImage(printArt,0,510,418,260,-w/2,-h*rise,w,h);
  c.restore();
  return;
 }
 const wave=kind==='inkWave',fire=kind==='inkFire',bird=kind==='inkBird';
 // Brush tip in attack frames 6 and 7, relative to the feet.
 const scale=a.scale??1;
 const tipX=a.x+dir*56*scale,tipY=a.y-43*scale;
 if(!fire&&t>=.25&&t<.55){
  const low=t<.375;
  stamp(low?6:7,low?a.x+dir*48*scale:tipX,low?a.y-23*scale:tipY,76*scale,66*scale,Math.sin((t-.25)*Math.PI/.30));
 }
 const delay=fire ? .08 : .375, duration=fire ? .5 : wave ? .56 : .46;
 const f=Math.max(0,Math.min(1,(t-delay)/duration));
 if(!f)return;
 const w=(wave?154:fire?57:bird?61:88)*Math.min(1,f*5);
 const x=(fire?a.x:tipX)*(1-f)+b.x*f;
 const y=(fire?a.y-43:tipY)*(1-f)+(b.y-(wave?w*.39:43))*f;
 stamp(wave?0:fire?4:bird?(F(t*12)%2?2:5):1,x,y-Math.sin(f*Math.PI)*(bird?38:wave?0:10),w,w,(1-t)*5);
}
