const goldArt=new Image();
goldArt.src='assets/images/sprites/goldHam.png';
const goldPoses=new Image();
goldPoses.src='assets/images/sprites/goldHamPoses.png';
const goldWreck=new Image();
goldWreck.src='assets/images/sprites/goldHamWreck.png?v=2';
const goldBreakTime=.72;
const goldLift=18;
const plazaCentre={x:5.5,y:2.5};
const plazaFloor=makeFloor([
 platform(-.2,4.8,-.2,5.2),platform(4.8,6.2,-.2,1.95),
 platform(4.8,6.2,3.05,5.2),platform(6.2,11.2,-.2,5.2)
]);
function goldSheet(u,section,add){
 add('火炎放射','口から炎を吐く。',{pp:0,range:3});
 add('ミサイル','手のひらからミサイルを放ち、着弾地点周辺に5D6。',{pp:0,range:6,radius:2});
 section('パッシブ能力');
 add('自己修復機構','敵対起動時から'+dotInterval+'秒ごとにHPを2回復。回数制限なし');
 add('命中補正プログラム','攻撃を回避されるたび戦闘終了まで命中＋1。重複する');
 section('ステージギミック');
 add('ニュー・ハムセル・デュシャン地区','静止中は自動命中。起動させた一撃のダメージは無効。射線や範囲攻撃に巻き込まれると攻撃した陣営に敵対。像だけが残ると引き分け');
}
function placeMonument(cfg){
 const statue=battleUnit({...templates[byKey.goldHam],...plazaCentre,id:nextId++,side:2,monument:true,hostiles:[],facing:1},cfg);
 statue.intent='静止';
 units.push(statue);
 if(mode==='rogue')discover('units',unitKey(statue));
}
function onPedestal(u){return u.monument&&!u.hostiles.length}
function hostilePair(a,b){
 if(a.side===b.side)return false;
 if(a.monument||b.monument){
  const statue=a.monument?a:b,other=a.monument?b:a;
  return statue.hostiles.includes(other.originalSide??other.side);
 }
 return true;
}
function awakenGold(u,source){
 const side=source.originalSide??source.side;
 if(source===u||u.hostiles.includes(side)||u.hp<=0)return;
 u.hostiles.push(side);
 if(u.hostiles.length===1){
  u.repairAt=time+dotInterval;
  u.facing=Math.sign(source.x-u.x)||1;
  u.x=plazaCentre.x+.72*u.facing;
  u.y=plazaCentre.y;
  u.intent='ガンガン行こうぜ';
 }
 const text=u.hostiles.length>1?'両陣営に敵対':(side===0?'青':'赤')+'チームに敵対';
 popup(u,text,'#ffe170');log('黄金のハムセル像：'+text);
}
function goldRepair(u){
 if(!(time>=u.repairAt))return;
 u.repairAt+=dotInterval;
 const amount=Math.min(2,u.s.hp-u.hp);
 if(amount>0){u.hp+=amount;u.healed+=amount;popup(u,'自己修復 ＋'+amount,'#adff99')}
}
function goldTurn(u,dt){
 const enemies=attackCandidates(u),t=nearest(u,enemies.filter(directlyTargetable));
 if(!t)return;
 const d=distance(u,t);
 if(!actionReady(u)||d>u.srange){steer(u,t,1,enemies,dt);return}
 beginAction(u);
 if(!loseMainAction(u)){
  u.facing=Math.sign(t.x-u.x)||u.facing||1;
  u.swingUntil=time+.5;
  if(d<=u.range){
   u.weaponPose='goldFire';
   effects.push({goldFire:true,from:{x:u.x,y:u.y},to:{x:t.x,y:t.y},dir:u.facing,ttl:.48});
   attack(u,t,false,'goldFire');
  }else{
   u.weaponPose='pod';
   grenades.push({owner:u,kind:'pod',from:{x:u.x,y:u.y},x:t.x,y:t.y,start:time,mods:[],dir:u.facing});
   log(team(u)+' ミサイル発射');
  }
 }
 burnAfterAction(u);
}
function goldContesting(){
 if(currentTerrain()!=='duchamp')return false;
 const statue=units.find(v=>v.monument&&v.hp>0&&v.hostiles.length);
 if(!statue)return false;
 const survivors=units.filter(v=>v!==statue&&v.hp>0);
 return !survivors.length||survivors.some(v=>hostilePair(statue,v));
}
// Include neutral statues only after choosing the attack and its footprint.
function withMonument(list,inside){
 if(currentTerrain()!=='duchamp')return list;
 const statue=units.find(v=>v.monument&&v.hp>0);
 return statue&&!list.includes(statue)&&inside(statue)?list.concat(statue):list;
}
function goldArea(u,targets,kind){
 const radius={discharge:dischargeRadius,blizzard:u.srange};
 if(radius[kind])return withMonument(targets,v=>distance(u,v)<=radius[kind]);
 if(targets.length&&['metalBurst','tiger','hayatoFan'].includes(kind)){
  const angle=fanCenter(u,targets,targets[0]);
  return withMonument(targets,v=>distance(u,v)<=u.range&&Math.cos(Math.atan2(v.y-u.y,v.x-u.x)-angle)>=Math.cos(Math.PI/6));
 }
 return targets;
}
function goldFrame(u,pose,age){
 if(pose==='down')return age<.18?16:age<.44?17:age<goldBreakTime?18:19;
 if(onPedestal(u))return 8;
 if(pose==='hit'||pose==='hurt')return 7;
 if(pose==='attack')return u.weaponPose==='pod'?6:5;
 if(pose==='walk')return Math.floor(age*8)%4;
 return 4;
}
function goldTile(c,i,x,y,w,h){
 if(!goldArt.naturalWidth)return;
 const size=goldArt.naturalWidth/4;
 c.drawImage(goldArt,i%4*size,Math.floor(i/4)*size,size,size,x,y,w,h);
}
// Keep the statue at its pedestal size even in the foreground.
function goldScale(p){return Math.min(p.scale,project(plazaCentre.x,plazaCentre.y).scale)}
// The walking atlas has wider shoulders and a larger head than the standing pose.
const goldBodyScale=.9;
function drawGold(c,i){
 c.save();
 if(i!==8&&i!==6)c.scale(goldBodyScale,goldBodyScale);
 drawGoldPose(c,i);
 c.restore();
}
function drawGoldPose(c,i){
 if(i>=16){
  if(!goldWreck.naturalWidth)return;
  const tile=goldWreck.naturalWidth/2,row=i>=18?1:0;
  c.drawImage(goldWreck,i%2*tile,row*tile,tile,tile,-67,row?-107:-123,134,134);
  return;
 }
 if(i!==8&&i!==6){goldTile(c,i,-56,-111,112,112);return}
 if(!goldPoses.naturalWidth)return;
 const w=goldPoses.naturalWidth/2,h=goldPoses.naturalHeight;
 c.drawImage(goldPoses,i===6?w:0,0,w,h,-56,-105,112,112);
}
function drawGoldPreview(c,unit,pose,age){
 const missile=pose==='attack'&&unit.weaponPose==='pod';
 const a={x:pose==='attack'?142:196,y:304,scale:1};
 c.save();c.translate(a.x,a.y);c.scale(2.6,2.6);
 drawGold(c,pose==='idle'?8:goldFrame(unit,pose,pose==='walk'?age/3:age));c.restore();
 if(pose==='attack'&&unit.weaponPose==='goldFire'&&age<1.5){
  drawGoldJet(c,a,{x:410,y:185,scale:1},1,2.6,(1.5-age)*.32);
 }
 if(missile&&age<1)drawGoldMissile(c,a,{x:450,y:150,scale:1},1,age,2.6);
}
function drawPlinth(c){
 const p=project(plazaCentre.x,plazaCentre.y);
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);
 goldTile(c,12,-66,-85,132,132);
 if(state==='setup'){c.translate(0,-goldLift);c.scale(unitScale.goldHam,unitScale.goldHam);drawGold(c,8)}
 c.restore();
}
function drawGoldFire(c,e){
 const a=project(e.from.x,e.from.y),b=project(e.to.x,e.to.y);
 a.scale=goldScale(a);
 drawGoldJet(c,a,b,e.dir,unitScale.goldHam,e.ttl);
}
function drawGoldJet(c,a,b,dir,size,ttl){
 size*=goldBodyScale;
 const x=a.x+dir*16*a.scale*size,y=a.y-82*a.scale*size,dx=b.x-x,dy=b.y-40*b.scale-y;
 const len=Math.hypot(dx,dy)*Math.min(1,(.48-ttl)*8);
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=Math.min(1,ttl*7);
 const height=65*size*(1+.09*Math.sin(ttl*62));
 c.scale(-1,1);goldTile(c,14,-len*1.08,-height/2,1.16*len,height);c.restore();
}
function drawGoldMissile(c,a,b,dir,t,size){
 const x=a.x+dir*36*a.scale*size,y=a.y-72*a.scale*size,dx=b.x-x,dy=b.y-25*b.scale-y;
 const progress=Math.max(0,(t-.16)/.84);
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
 // Reveal the nose first, clipping the tail at the palm.
 c.beginPath();c.rect(0,-42,Math.hypot(dx,dy)+60,84);c.clip();
 c.translate(progress*Math.hypot(dx,dy)-19*Math.max(0,1-t/.16),0);
 goldTile(c,13,-31,-31,62,62);c.restore();
}
function goldRanged(kind,u){
 if(kind==='normal')return normalAttackRange(u)>1;
 if(minaMoves[kind])return !minaMoves[kind].area;
 if(duoMoves[kind])return !duoMoves[kind].area&&!duoMoves[kind].contact;
 return singleProjectiles.has(kind)||['inkBird','inkOctopus','blur','bat20','drugGun','artBlast','mental','fireShow','fireSwim','stolen','friendship','windCut','blaze','stone','mirror','lightBeam'].includes(kind);
}
