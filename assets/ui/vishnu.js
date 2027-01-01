'use strict';

// ギドラビシュナ竜。戦場の当たり判定と顔の描画位置は独立。
const dragonEncounter='愛と憎しみの果て';
const dragonMoves={
 vishnul:['未完模倣：垂裳凛然の夜','敵単体に光の杭を放つ。威力10D6、貫通。'],
 brahmal:['未完模倣：Delattante','敵全員を狙い、命中した相手の行動値を1R半減する。ダメージなし。'],
 vishival:['未完模倣：電車でＧＯ！','高さと進行方向をランダムに決め、列車で敵を攻撃して押し出す。初回は2両で威力5D6。以降は発動ごとに1両、威力5D6ずつ増加。各敵に1編成につき1回判定。']
};
const dragonExtras={
 vishnul:['未完模倣：スーパーカリフラジリスティックエクスピアリドーシャス','狙った敵とその周囲の敵から重複ありで10回抽選。マグタフを降らせ、1発ごとに命中・回避を判定する。1発につき1D6。命中ごとにHPが減っている戦闘可能な味方（自身を含む）からランダムに1体のHPを1D6回復。'],
 brahmal:['未完模倣：第三者視点','敵全員を狙い、命中した相手に混乱を付与する。ダメージなし。']
};
const dragonRevival='未完模倣：本当に全く以て役に立たない銃';
function dragonSheet(u,section,addAction){
 addAction('ミサイル','着弾地点の周囲の敵に10D6。',{pp:0,range:'全域',radius:dragonRadius});
 addAction(...dragonMoves[u.type],{pp:0,range:'全域'});
 if(dragonExtras[u.type])addAction(...dragonExtras[u.type],{pp:0,range:'全域',radius:u.type==='vishnul'?4:null});
 section('パッシブ能力');
 addAction('巨体','通常回避時は通常命中のダメージをさらに半減し、追加効果を無効化。倍差回避時は完全回避する。');
 addAction(dragonRevival,'戦闘不能から2R後、HPを6D6回復して復活する。味方が全滅すると復活できない。');
 addAction('でたらめをやってごらん','各ラウンド開始時に各首がランダムな1地点を選ぶ。その時点で範囲内の敵はラウンド終了まで命中・回避（SS対抗を含む）が補正なしの5D6＋0／ギャンブルになる。',{range:'全域',radius:3});
 addAction('未完模倣：カオスのジャージ式','各ラウンド最初の物理攻撃被弾時、防御＋15。');
 addAction('未完模倣：悪意の感知','自身を狙う命中判定に常時−4。自身のHPが最大値の半分以下なら−8。');
 section('汎用AE');
 addAction('カウンター','倍差回避時、攻撃してきた相手に【'+dragonMoves.vishnul[0]+'】で反撃。10D6の貫通攻撃。',{pp:1,range:'全域'});
}
const dragonHeads=[
 {type:'vishnul',name:'左藤ビシュヌル',agi:8,x:0,y:2.5,dir:1,row:0,pivot:55,launch:[87,75]},
 {type:'brahmal',name:'中藤ブラフマル',agi:10,x:5.5,y:0,dir:0,row:1,pivot:55,launch:[60,96]},
 {type:'vishival',name:'右藤ビシヴァル',agi:6,x:11,y:2.5,dir:-1,row:2,pivot:55,launch:[3,55]}
];
const dragonByType=Object.fromEntries(dragonHeads.map(h=>[h.type,h]));
function dragonPoses(u){
 return [['idle','静止',null,3600],['attack','ミサイル',null,1450],['special',dragonMoves[u.type][0].split('：')[1],null,1350],
  ...(dragonExtras[u.type]?[['extra',u.type==='vishnul'?'マグタフの雨':'第三者視点',null,1900]]:[]),
  ['hit','被弾',null,650],['down','ダウン']];
}
const dragonRadius=3,dragonRelease=.32;
function isDragon(u){return !!dragonByType[u?.type]}
function dragonRound(at=time){return F((at+1e-8)/roundSeconds)}
function dragonGamble(u){return u.dragonGambleRound!=null&&u.dragonGambleRound===dragonRound()}
function dragonMalice(u){return isDragon(u)?(u.hp*2<=u.s.hp?8:4):0}
function dragonJersey(u){
 if(!isDragon(u)||u.jerseyRound===dragonRound())return 0;
 u.jerseyRound=dragonRound();
 popup(u,'防御＋15','#acdafe');
 log(team(u)+' 未完模倣：カオスのジャージ式　防御＋15');
 return 15;
}
function startDragonRound(){
 const round=dragonRound();
 for(const head of units){
  if(!isDragon(head)||!onBattlefield(head)||head.leftBattle)continue;
  const p=taroPoint();
  effects.push({...p,myth:true,radius:dragonRadius,ttl:1.1});
  const names=[];
  for(const v of units){
   if(v.side===head.side||!onBattlefield(v)||v.leftBattle||distance(v,p)>dragonRadius)continue;
   names.push(v.name);
   if(v.dragonGambleRound===round)continue;
   v.dragonGambleRound=round;
   popup(v,'5D6 ギャンブル','#ffc650');
  }
  log(team(head)+' でたらめをやってごらん → '+(names.join('・')||'対象なし'));
 }
}
function dragonAnchor(u){
 const h=dragonByType[u.type];
 return {x:h.x,y:activeFloor()&&h.y===0? .8:h.y};
}
function placeDragon(u){
 Object.assign(u,dragonAnchor(u));
 roster.push(u);
 // 左端も出撃エリアに重なるため、保存済みの味方と重なる場合だけ空き位置へ移す。
 for(const v of roster)if(!isDragon(v)&&distance(v,u)<=.6)Object.assign(v,openPosition(v.side,roster));
}
function dragonTurn(u,t,replyTo){
 if(!actionReady(u))return;
 const chain=beginAction(u,replyTo);
 if(!loseMainAction(u)){
  u.missileAt=time;
  const start=time+dragonRelease,from={x:u.x,y:u.y},mouth=dragonFrame(u,start).mouth;
  const choice=replyTo?1:F(rng()*(dragonExtras[u.type]?3:2)),missile=choice===0;
  u.dragonExtraAt=choice===2?time:null;
  if(choice===2){
   if(u.type==='vishnul'){
    const pool=units.filter(v=>v.side!==u.side&&onBattlefield(v)&&distance(v,t)<=4);
    for(let i=0;i<10&&pool.length;i++){
     const target=pick(pool);
     grenades.push({owner:u,kind:'magtoughRain',from,target,x:target.x,y:target.y,index:i,start:start+i*rainInterval});
    }
    sound.play('drugGun');
   }else{
    grenades.push({owner:u,kind:'thirdEye',from,x:t.x,y:t.y,start});
    sound.play('mental');
   }
   log(team(u)+' '+dragonExtras[u.type][0]+' → '+(u.type==='vishnul'?t.name+'の周囲':'敵全員'));
  }else if(!replyTo&&!missile&&u.type==='vishival'){
   const dir=rng()<.5?1:-1,y=rng()*5,cars=(u.trainCars??1)+1;
   u.trainCars=cars;
   trains.push({u,dir,from,y,trackY:activeFloor()?project(5.5,y).y:null,start,x:dir>0?-4:15,
    cars,checked:new Set(),bonus:0,rollResult:0});
   sound.play('train');
   log(team(u)+' '+dragonMoves[u.type][0]+'（'+cars+'両、威力'+5*(cars-1)+'D6）');
  }else{
   const kind=missile?'dragonMissile':(replyTo||u.type==='vishnul')?'dragonSpike':'delattante';
   grenades.push({owner:u,kind,from,mouth,x:t.x,y:t.y,targetId:t.id,start,chain});
   sound.play(missile?'rocket':kind==='dragonSpike'?'lightBeam':'mental');
   log(team(u)+' '+(missile?'ミサイル':kind==='dragonSpike'?dragonMoves.vishnul[0]:dragonMoves[u.type][0])+' → '+(kind==='delattante'?'敵全員':t.name));
  }
 }
 burnAfterAction(u);
}

const rainInterval=.09;
function isDragonSkillProjectile(kind){
 return kind==='dragonSpike'||kind==='delattante'||kind==='magtoughRain'||kind==='thirdEye';
}
function healFromMagtough(u){
 const allies=units.filter(v=>v.side===u.side&&!v.leftBattle&&onBattlefield(v)&&v.hp<v.s.hp);
 if(!allies.length)return;
 const ally=pick(allies),amount=Math.min(die(),ally.s.hp-ally.hp);
 if(amount<=0)return;
 ally.hp+=amount;u.healed+=amount;
 battleFlash(ally,'heal',95,.4,0);popup(ally,'＋'+amount,'#8ff3cf');
 log(team(u)+' マグタフ → '+ally.name+' HP＋'+amount);
}
function landDragonSkill(g){
 const u=g.owner;
 if(g.kind==='magtoughRain'){
  const t=g.target;
  if(onBattlefield(t)&&t.side!==u.side)attack(u,t,false,g.kind,0,false,[],null,new Set(),t,t);
  return;
 }
 if(g.kind==='dragonSpike'){
  const t=units.find(v=>v.id===g.targetId);
  effects.push({stakeImpact:true,x:t?.x??g.x,y:t?.y??g.y,ttl:stakeImpactLife});
  if(t&&onBattlefield(t)&&t.side!==u.side)attack(u,decoyFor(t),true,g.kind,0,false,[],null,g.chain,g.from,g.from);
  return;
 }
 const hit={falloff:0};
 for(const v of units.filter(t=>t.side!==u.side&&onBattlefield(t))){
  attack(u,v,true,g.kind,0,false,[],null,new Set(),u,u,hit);
 }
}
// 光の杭。文字列は軸から片側のドット列。先端が右、飛翔中は光条とハイライトが巡る。
const stakeColors={s:'#ff6b2555',r:'#cf471e',o:'#ff8d1b',g:'#ffd545',y:'#fff98c',w:'#fff',b:'#88faff'};
const stakeBlade=[
 'sggywwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
 'sooogyggyywwwwwwwwwwwwyggyywwwwwwwwwwwwwwwyyyyg',
 'ssrooooogggggggggggggogwogggggggyyyyyyyygggoo',
 '  sssrrrosssssssssssroywyoooogggggggggggo',
 '        ss        srogwyyggyoorrrrrr',
 '                 sogwwgoryyygosss',
 '                sgywgos sroggo',
 '               sywgo       so',
 '              sggs',
 '              ss'
];
const stakeTrails=[
 ['    ssoogyyw','ssooggg','    g','     yy'],
 ['  sogggg','    syyyww','  go','        w'],
 ['ssooggyyw','  ssggg','      wy','   g'],
 ['   ssoggyyy','soooo','    gg','       yy']
];
// 集光・着弾は同じ光の十字を逆順で再生。外側の光片もコマごとに描き分ける。
const stakeFlares=[
 ['w','y'],
 ['wwyg','wy','y','g'],
 ['wwwyyggos','wwygo','wy','yg g','yo  g','g','g','o','s'],
 ['wwwwyyyyggggos','wwwyyyygo','wwwyyg','wwyyg','yyygy','yyg  y','yy    g','yg     g','go      o','g','g','g','o','s'],
 ['wyog  g  yyy','yg     g','o','g  y','    y','     g','      w',' g     g','','y','y','y'],
 ['      g      y','          g','','','','','g','','        y','',' g','','','y']
];
const stakeCels=new Map(),stakeImpactLife=.24;
function stakeCel(index,heading=0){
 const key=index+':'+heading;
 if(stakeCels.has(key))return stakeCels.get(key);
 const flare=index<stakeFlares.length,tile=document.createElement('canvas');
 const radius=flare?14:66;
 tile.width=tile.height=radius*2+1;
 const c=tile.getContext('2d');
 function ink(x,y,color){
  if(!stakeColors[color])return;
  c.fillStyle=stakeColors[color];c.fillRect(radius+x,radius+y,1,1);
 }
 if(flare){
  stakeFlares[index].forEach((row,y)=>[...row].forEach((color,x)=>{
   ink(x,y,color);if(x)ink(-x,y,color);
   if(y){ink(x,-y,color);if(x)ink(-x,-y,color)}
  }));
 }else{
  const frame=index-stakeFlares.length,trail=stakeTrails[frame];
  const angle=heading*Math.PI/48,cos=Math.cos(angle),sin=Math.sin(angle);
  // 各方向の飛翔コマを等倍で作る。画面側では杭も回転・伸縮させない。
  for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
   const d=Math.round(-x*cos-y*sin),j=Math.round(y*cos-x*sin),r=Math.abs(j);
   if(d<0||r>=stakeBlade.length)continue;
   let color=stakeBlade[r][47-d];
   if(d>47&&r<2)color=trail[r][62-d];
   if(r===5||r===7)color=trail[r===5?2:3][(j>0?54:60)-d]||color;
   if(color==='g'&&d===9+frame*6)color='w';
   if(color==='y'&&j<0&&d%12===frame*3)color='b';
   ink(x,y,color);
  }
 }
 stakeCels.set(key,tile);return tile;
}
function stampDragonSprite(c,tile,x,y,pitch=2){
 const size=tile.width*pitch;
 c.imageSmoothingEnabled=false;
 c.drawImage(tile,Math.round(x-size/2),Math.round(y-size/2),size,size);
}
function drawStakeImpact(c,p,age){
 if(age<0||age>=stakeImpactLife)return;
 stampDragonSprite(c,stakeCel([2,3,4,5][Math.floor(age*4/stakeImpactLife)]),p.x,p.y-35*p.scale);
}
function drawLightStake(c,a,b,t){
 const dx=b.x-a.x,dy=b.y-35*b.scale-a.y;
 const frame=Math.floor(t*12);
 if(frame<3)stampDragonSprite(c,stakeCel([1,3,2][frame]),a.x,a.y);
 if(frame===0)return;
 const heading=(Math.round(Math.atan2(dy,dx)*48/Math.PI)+96)%96;
 const tile=stakeCel(stakeFlares.length+(frame-1)%4,heading);
 const progress=t*(.72+.28*t);
 // 飛距離が短い図鑑でも、杭の尾が発射口より後ろへ突き抜けないようにする。
 const horizontal=Math.abs(dx)>=Math.abs(dy),x=Math.round(a.x),y=Math.round(a.y);
 c.save();c.beginPath();
 if(horizontal)c.rect(x,0,dx>=0?1200:-1200,600);
 else c.rect(0,y,1200,dy>=0?600:-600);
 c.clip();
 stampDragonSprite(c,tile,a.x+dx*progress,a.y+dy*progress,Math.hypot(dx,dy)<195?1:2);
 c.restore();
}
// マグタフ缶と視界操作の両目を既存の絵から切り出し、コマ送りで描く。
const magtoughArt=new Image();
magtoughArt.src='assets/ui/relics.png?v=unagi1';
function drawMagtoughDrop(c,p,t,i){
 if(t<0||t>1||!magtoughArt.naturalWidth)return;
 // 1判定につき5缶。列をずらして降らせ、各缶は同じX座標を保つ。
 const z=p.scale||1;
 c.save();c.imageSmoothingEnabled=false;
 for(let j=-2;j<=2;j++){
  const lane=(i*7+j*3+30)%11;
  const k=F(16*t)/16;
  const s=Math.round((j===0?44:29+lane%4*3)*z);
  const x=Math.round(p.x+(j*37+(lane-5)*2)*z);
  const y=Math.round(p.y-((j===0?32:12+lane*4)+(1-k*k)*(300+lane*11))*z);
  c.fillStyle=lane%2?'#baff94':'#77ebca';
  c.fillRect(x+3,y-F(s/3)-12-lane,2,12+lane);
  c.drawImage(magtoughArt,0,0,96,96,x-F(s/2),y-F(s/2),s,s);
 }
 c.restore();
}
function drawThirdEye(c,f,t,preview=false){
 if(t<0||t>1||!seerArt.naturalWidth)return;
 const cel=[11,12,13,13,13,13,12,11][Math.min(7,F(t*8))];
 const zoom=preview? .80:1.22*f.zoom,w=Math.round(146*zoom),h=Math.round(116*zoom);
 c.save();c.imageSmoothingEnabled=false;
 for(const dir of [-1,1]){
  const x=f.x+dir*(preview?145:202*f.zoom),y=f.y-(preview?46:34);
  c.drawImage(seerArt,cel%4*384+(dir===1?238:0),F(cel/4)*384,146,116,
   Math.round(x-w/2),Math.round(y-h/2),w,h);
 }
 c.restore();
}
function drawDragonSkill(c,g,elapsed=motionTime()-g.start,preview=false){
 const t=elapsed/grenadeFlight;
 if(t<0||t>1)return;
 if(g.kind==='magtoughRain')return drawMagtoughDrop(c,g.dropPoint??=projectUnit(g.target),t,g.index);
 if(g.kind==='thirdEye')return drawThirdEye(c,dragonFrame(g.owner,g.start),t);
 const a=g.mouth;
 c.save();
 if(g.kind==='dragonSpike'){
  const target=!preview&&units.find(v=>v.id===g.targetId);
  const b=preview?stakePreviewTarget:project(target?.x??g.x,target?.y??g.y);
  drawLightStake(c,a,b,t);
 }else{
  // 紋が頭上から広がり、着弾と同時に全域に届く。
  if(preview){c.translate(a.x,a.y);c.scale(.34,.19)}
  else{groundPath(c);c.clip();c.translate(600,project(5.5,0).y);c.scale(1,.55)}
  for(const delay of [0,.18,.36]){
   if(t<delay)continue;
   const r=840*(t-delay);
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);
   c.strokeStyle='#623aff66';c.lineWidth=34;c.stroke();
   c.strokeStyle='#e7daff';c.lineWidth=4;c.stroke();
  }
 }
 c.restore();
}
function dragonReviveAt(u){return u.dragonDownAt+2*roundSeconds}
function reviveDragonHeads(){
 for(const u of units){
  if(u.dragonDownAt==null||u.hp>0||u.leftBattle||time+1e-8<dragonReviveAt(u))continue;
  if(!units.some(v=>v.side===u.side&&v.hp>0&&!v.leftBattle))continue;
  delete u.dragonDownAt;delete u.fatalHP;delete u.missileAt;
  clearRemovableStatus(u,dragonRevival);
  recoverFallen(u,damage([6,0]));
  log(team(u)+' '+dragonRevival+'：HP'+u.hp+'で復活');
 }
}
function drawEclipseDeployment(c){
 c.save();groundPath(c);c.fillStyle='#64dfff15';c.fill();
 c.strokeStyle='#a7edffca';c.lineWidth=1.5;c.stroke();
 const p=project(5.5,5.35);
 c.font='bold 16px DotGothic16, sans-serif';c.textAlign='center';
 c.fillStyle='#160f20dc';c.fillRect(p.x-89,p.y-19,178,25);
 c.fillStyle='#bcf5ff';c.fillText('床全域に配置可能',p.x,p.y);c.restore();
}
// 中央は通常時は柵の奥。倒れるときは柵を越えて床に着く。
const eclipseRail=new Image(),eclipseRoof=new Image();
eclipseRail.src='assets/images/backgrounds/eclipse-rail.png';
eclipseRoof.src='assets/images/backgrounds/eclipse-roof.png';
function drawEclipse(c,map,heads){
 const {art,backY}=map;
 if(art.naturalWidth)c.drawImage(art,0,-8,1200,400);
 for(const {frame} of heads)if(!frame.h.dir){
  if(!frame.fall)paintDragon(c,frame,false,backY);
  else if(dragonAtlas.naturalWidth){
   // 倒れるときも首の付け根だけは柵の後ろに残す。
   const off=downRootOffsets[frame.fall]*frame.pitch;
   const y=Math.round(frame.y+48*frame.pitch);
   if(y<backY){
    const rows=Math.min(78,Math.ceil((backY-y)/frame.scale));
    c.drawImage(dragonAtlas,34,dragonHeight+112,52,rows,
     Math.round(frame.x-off-26*frame.scale),y,Math.round(52*frame.scale),backY-y);
   }
   if(frame.fall<3)paintDragon(c,frame,false,backY);
  }
 }
 if(eclipseRail.naturalWidth)c.drawImage(eclipseRail,0,backY-68,1200,68);
 if(eclipseRoof.naturalWidth)c.drawImage(eclipseRoof,0,backY,1200,600-backY);
 for(const {frame} of heads)if(frame.h.dir||frame.fall>=3)paintDragon(c,frame);
}
// 首ごとに1行。各コマは頭から首元までつながったドット絵。
const dragonAtlas=new Image();
dragonAtlas.src='assets/images/sprites/vishnu.png?v=8';
const dragonWidth=120,dragonHeight=192,dragonColumns=6;
function dragonPose(u,h,now){
 // 静止、予備動作、発射、被弾。攻撃中は開口コマを発射の前後に保持する。
 // ビシヴァルは白い丸目の中が被弾時は＞＜、ダウン時は××。まばたきは閉じ目。
 if(u.hp<=0)return h.type==='vishival'?4:3;
 const focus=now-(u.dragonExtraAt??-10);
 if(h.type==='brahmal'&&focus>=.10&&focus<.82)return 3;
 const age=now-(u.missileAt??-10);
 if(age>=0&&age<.58)return age<.10?0:age<.24?1:age<.46?2:1;
 if(u.hitUntil>now)return h.type==='vishival'?5:3;
 const blink=(now+h.x*.41)%(3.7+h.x*.07);
 return blink>=2.70&&blink<2.81?3:0;
}
// 吸気は短く、呼気は長く。1コマの差は1ドット。各首の呼吸の位相をずらす。
const breathCels=[0,0,1,2,3,3,4,4,4,3,3,2,2,1,1,0,0,0];
function dragonBreath(u,h,now,cel){
 if(u.hp<=0||u.hitUntil>now||now-(u.missileAt??-10)<.58||cel!==0&&cel!==3)return 0;
 return breathCels[(Math.floor(now*6)+h.row*6)%breathCels.length];
}
// 元絵をドット単位で一度だけ格子に投影。表示時に回すとドットまで傾くため、
// 戦闘・図鑑ともに首全体がつながった正立のコマをキャッシュして整数倍で描く。
const dragonTiles=new Map();
function dragonTile(f,preview){
 const {h,cel,breath}=f;
 const key=[h.row,preview,cel,breath].join('/');
 if(dragonTiles.has(key))return dragonTiles.get(key);
 const tile=document.createElement('canvas');
 tile.width=224;tile.height=272;
 const c=tile.getContext('2d'),cx=112+h.dir*20,cy=90;
 c.imageSmoothingEnabled=false;
 if(!breath){
  c.translate(cx,cy);
  c.rotate(h.dir*(preview? .17:.5));
  const ratio=f.scale/f.pitch;
  c.drawImage(dragonAtlas,cel*dragonWidth,h.row*dragonHeight+2,dragonWidth,dragonHeight-2,
   -60*ratio,(2-h.pivot)*ratio,dragonWidth*ratio,(dragonHeight-2)*ratio);
 }else{
  // 顔と首輪の形を保ったまま持ち上げ、首輪の下でのみ喉の幅と長さを変える。
  const base=dragonTile({...f,breath:0},preview).tile;
  const throat=cy+(preview?54:66),depth=preview?29:38;
  const rise=breath,lean=h.dir*Math.floor((breath+1)/3);
  c.drawImage(base,0,0,tile.width,throat,lean,-rise,tile.width,throat);
  for(let j=0;j<depth+rise;j++){
   const t=j/(depth+rise),row=throat+Math.floor(t*depth);
   const x=Math.round(lean*(1-t)),y=throat-rise+j;
   const swell=breath>=3&&t>.14&&t<.8?1:0;
   c.drawImage(base,0,row,tile.width,1,x-swell,y,tile.width+2*swell,1);
  }
  c.drawImage(base,0,throat+depth,tile.width,tile.height-throat-depth,0,throat+depth,tile.width,tile.height-throat-depth);
 }
 const entry={tile,cx,cy};dragonTiles.set(key,entry);return entry;
}
// 1行に「傾き始め・よろめき・落下・接地・反動・静止」の6枚。
// 上3行が戦場、下3行が図鑑。0は元シートのダウン表情を短く保持。
const dragonDownAtlas=new Image();
dragonDownAtlas.src='assets/images/sprites/vishnu-down.png';
const downTiming=[.14,.28,.38,.46,.63,.78];
const downRootOffsets=[0,0,3,8,14,13,14];
function dragonFallCel(u,now){
 if(u.hp>0||u.dragonDownAt==null)return 0;
 const age=now-u.dragonDownAt;
 let cel=0;
 while(cel<downTiming.length&&age>=downTiming[cel])cel++;
 return cel;
}
function dragonFrame(u,now,preview=false){
 const h=dragonByType[u.type],center=!h.dir,p=preview?null:project(u.x,u.y);
 // 位置・角度・倍率は固定。動きはスプライトのコマだけで表現する。
 const peers=!preview&&mode==='training'?orderUnits().filter(v=>v.type===u.type):null;
 const n=peers?.length||1,slot=Math.max(0,peers?.indexOf(u)??0);
 const col=slot%2,row=Math.floor(slot/2),cols=Math.min(2,n);
 const panelX=(center?600:h.dir===1?148:1052)+(col-(cols-1)/2)*146;
 const panelY=23+row*32,zoom=n>1? .56:1;
 const cel=dragonPose(u,h,now);
 const k=preview?1.2:(center? .90:.95)*zoom;
 const x=preview?210:panelX-9*h.dir;
 const y=(preview?175:center?158:181)+row*32;
 const angle=h.dir*(preview? .17:.50),pitch=preview?3:zoom*2;
 const scale=k*(center?2.55:2.61);
 // 発射コマ上の座標を頭と同じ角度・倍率で変換。右藤は口のない顔の先端から射出する。
 const dx=h.launch[0]-60,dy=h.launch[1]-h.pivot;
 const mouth={x:x+scale*(dx*Math.cos(angle)-dy*Math.sin(angle)),
  y:y+scale*(dx*Math.sin(angle)+dy*Math.cos(angle)),dir:h.dir};
 return {h,p,x,y,panelX,panelY,zoom,k,scale,pitch,mouth,cel,fall:dragonFallCel(u,now),breath:dragonBreath(u,h,now,cel)};
}
function overDragonFace(u,x,y){
 const f=dragonFrame(u,motionTime());
 if(Math.abs(y-f.panelY)<=18&&Math.abs(x-f.panelX)<118*f.zoom)return true;
 return ((x-f.x)/((f.h.dir?122:100)*f.k))**2+((y-f.y+9)/(105*f.k))**2<1.05;
}
function paintDragon(c,f,preview=false,groundY=f.h.dir||f.fall?600:312){
 if(!dragonAtlas.naturalWidth)return;
 const {x,y,pitch,h,fall}=f;
 c.save();
 c.beginPath();c.rect(0,0,preview?420:1200,preview?360:groundY);c.clip();
 c.imageSmoothingEnabled=false;
 if(fall&&dragonDownAtlas.naturalWidth){
  const cx=[127,121,145][h.row],row=h.row+(preview?3:0);
  c.drawImage(dragonDownAtlas,(fall-1)*272,row*285,272,285,
   Math.round(x)-cx*pitch,Math.round(y)-82*pitch,272*pitch,285*pitch);
 }else{
  const {tile,cx,cy}=dragonTile(f,preview);
  c.drawImage(tile,Math.round(x)-cx*pitch,Math.round(y)-cy*pitch,tile.width*pitch,tile.height*pitch);
 }
 c.restore();
}
function dragonPortrait(h){
 // 顔アイコンも静止コマを参照。複製されるimgの背景で切り出す。
 const img=makePortrait(h.name,'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=');
 const crop=110,w=dragonWidth*dragonColumns,height=dragonHeight*dragonHeads.length;
 const top=h.row*dragonHeight+2;
 img.style.imageRendering='pixelated';
 img.style.backgroundImage='url("'+dragonAtlas.src+'")';
 img.style.backgroundSize=(100*w/crop)+'% '+(100*height/crop)+'%';
 img.style.backgroundPosition=(100*(60-crop/2)/(w-crop))+'% '+(100*top/(height-crop))+'%';
 return img;
}
function dragonHeadFrames(list){
 const heads=[];
 const now=state==='setup'?performance.now()/1000:motionTime();
 for(const u of list)if(isDragon(u))heads.push({unit:u,frame:dragonFrame(u,now)});
 return heads;
}
function drawDragonMarkers(c,heads){
 for(const {unit:u,frame:f} of heads){
  const {p}=f;
  if(u.hp<=0){
   if(u.dragonDownAt!=null&&state!=='done'){
    c.save();c.translate(f.panelX,f.panelY);c.scale(f.zoom,Math.max(.8,f.zoom));
    c.fillStyle='#160f20ed';c.beginPath();c.roundRect(-118,-16,236,32,6);c.fill();
    c.fillStyle='#ffd8a5';c.font='bold 16px sans-serif';c.textAlign='center';
    c.fillText(u.name+'　復活まで'+Math.max(0,Math.ceil(dragonReviveAt(u)-time))+'秒',0,5,220);
    c.restore();
   }
   continue;
  }
  const color=u.side?'#ff6885':'#5ce4ff',focus=u.id===selected;
  const hp=u.hp??108,total=u.s?.hp??108;
  c.save();
  c.strokeStyle=focus?'#ffed99':color;c.lineWidth=focus?3:1.7;
  c.fillStyle='#100f1bc9';c.beginPath();c.ellipse(p.x,p.y,30,10,0,0,2*Math.PI);c.fill();c.stroke();
  const markerY=p.y+(f.h.dir?-27:-8);
  c.beginPath();c.moveTo(p.x-7,markerY);c.lineTo(p.x+7,markerY);c.lineTo(p.x,markerY+12);c.closePath();
  c.fillStyle=focus?'#ffed99':color;c.fill();
  c.translate(f.panelX,f.panelY);c.scale(f.zoom,Math.max(.8,f.zoom));
  c.beginPath();c.roundRect(-118,-16,236,36,6);c.fillStyle='#140f1cf2';c.fill();c.stroke();
  c.fillStyle='#fff4df';c.font='bold 16px sans-serif';c.textAlign='left';c.fillText(u.name,-109,4,137);
  c.textAlign='right';c.fillText(Math.ceil(hp)+' / '+total,109,4,72);
  c.fillStyle='#543740';c.fillRect(-109,10,218,5);c.fillStyle=color;c.fillRect(-109,10,218*Math.min(1,hp/total),5);
  c.restore();
 }
}
function drawMissileTarget(c,g){
 const t=(motionTime()-g.start)/grenadeFlight;
 if(t<0)return;
 c.save();groundPath(c);c.clip();
 c.beginPath();
 for(let i=0;i<=48;i++){
  const a=i*Math.PI/24,p=project(g.x+dragonRadius*Math.cos(a),g.y+dragonRadius*Math.sin(a));
  c.lineTo(p.x,p.y);
 }
 c.globalAlpha=.12+.22*t;
 c.fillStyle=g.owner.side?'#ff562a':'#31c7ff';c.fill();
 c.globalAlpha=.8;c.lineWidth=2;c.setLineDash([9,6]);c.strokeStyle=g.owner.side?'#ffb561':'#96ecff';c.stroke();
 c.restore();
}
// 48方向×噴炎4コマ。末尾の1行は煙。位置・向き・煙・発射光を同じコマで送る。
const missileAtlas=new Image();
missileAtlas.src='assets/images/sprites/vishnu-missile.png';
const missileSteps=[0,.085,.18,.295,.43,.575,.73,.875,1];
function drawDragonMissile(c,a,b,elapsed){
 if(elapsed<0||elapsed>grenadeFlight||!missileAtlas.naturalWidth)return;
 const frame=Math.min(missileSteps.length-2,Math.floor(elapsed*(missileSteps.length-1)/grenadeFlight));
 const dx=b.x-a.x,dy=b.y-a.y,reach=Math.min(235,78+Math.abs(dx)*.2);
 const sx=a.dir*reach,sy=a.dir?reach*.32:Math.min(93,Math.max(40,dy*.35));
 const bend=Math.min(88,Math.abs(dx)*.18);
 function point(index){
  const r=missileSteps[index],lead=3*r*(1-r)**2,turn=3*r*r*(1-r),end=r*r*r;
  return [a.x+sx*lead+dx*(.72*turn+end),a.y+sy*lead+(.68*dy-bend)*turn+dy*end];
 }
 c.save();c.imageSmoothingEnabled=false;
 if(frame<2)stampDragonSprite(c,stakeCel(2+frame),a.x,a.y);
 for(let age=Math.min(4,frame);age>0;age--){
  const [px,py]=point(frame-age);
  c.globalAlpha=1-age*.19;
  c.drawImage(missileAtlas,(age-1)*9,784,9,9,Math.round(px)-9,Math.round(py)-9-age*2,18,18);
 }
 const [x,y]=point(frame),[nx,ny]=point(frame+1);
 const heading=(48+Math.round(Math.atan2(ny-y,nx-x)*24/Math.PI))%48;
 const col=heading%12,row=(frame%4)*4+Math.floor(heading/12),size=frame?98:49;
 c.globalAlpha=1;
 c.drawImage(missileAtlas,col*49,row*49,49,49,Math.round(x-size/2),Math.round(y-size/2),size,size);
 c.restore();
}
const stakePreviewTarget={x:390,y:363,scale:1};
function previewDragon(c,u,pose,age){
 const v={...u,hp:pose==='down'?0:108,dragonDownAt:pose==='down'? .12:null,hitUntil:pose==='hit'? .32:0,dragonExtraAt:pose==='extra'?0:null,missileAt:pose==='attack'||pose==='special'||pose==='extra'?0:null};
 const frame=dragonFrame(v,age,true),elapsed=age-dragonRelease;
 paintDragon(c,frame,true);
 if(pose==='attack'){
  const b={x:210+frame.h.dir*149,y:327};
  drawDragonMissile(c,frame.mouth,b,elapsed);
  if(elapsed>=grenadeFlight){
   const t=(elapsed-grenadeFlight)/.5;
   battleSprites.paint(c,'quake',t*1.25,b.x,b.y,155);
   battleSprites.paint(c,'fire',t,b.x,b.y,120);
  }
 }
 if(pose==='extra'){
  if(u.type==='brahmal')return drawThirdEye(c,frame,elapsed/grenadeFlight,true);
  for(let i=0;i<10;i++)drawMagtoughDrop(c,{x:100+i*83%221,y:330},(elapsed-i*rainInterval)/grenadeFlight,i);
  return;
 }
 if(pose!=='special'||elapsed<0)return;
 if(u.type==='vishnul'&&elapsed>=grenadeFlight)return drawStakeImpact(c,stakePreviewTarget,elapsed-grenadeFlight);
 if(u.type==='vishival')drawTrainCars(c,{x:430-850*elapsed,y:344,scale:.72},-1,2,elapsed);
 else drawDragonSkill(c,{mouth:frame.mouth,kind:u.type==='vishnul'?'dragonSpike':'delattante'},elapsed,true);
}
