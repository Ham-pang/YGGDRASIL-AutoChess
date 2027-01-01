const taroArt=new Image(),mythArt=new Image();
taroArt.src='assets/images/sprites/taroman.png';
mythArt.src='assets/images/myth.png';
const mythRadius=2;

function startTaro(u){
 if(u.pp>=9){
  spendPP(u,9);
  for(const v of units.filter(onBattlefield)){
   (v.roundBuffs??={}).gamble=time+2*roundSeconds;
   popup(v,'ギャンブル','#ffc650');
  }
  log(team(u)+' マイナスに飛び込め：全員にギャンブル（2R）');
 }
 for(const side of [0,1]){
  const pool=units.filter(v=>v.side===side&&onBattlefield(v));
  if(!pool.length)continue;
  const v=pick(pool);
  if(!guardStatus(v,'混乱')){
   v.confused=statusSource(u);
   log(team(u)+' でたらめをやってごらん → '+team(v)+' 混乱');
  }
 }
}

function taroPoint(){
 const {left,right,back,front}=movementBounds;
 const p={x:left+rng()*(right-left),y:back+rng()*(front-back)};
 clampPosition(p);
 return p;
}

function wanderTaro(u,dt){
 if(!u.danceGoal||time>=u.danceUntil||distance(u,u.danceGoal)<.2){
  u.danceGoal=taroPoint();
  u.danceUntil=time+1+rng()*2;
 }
 const goal=u.danceGoal,speed=movementSpeed(u.s.agi+railSpeed(u),u);
 if(followDetour(u,goal,dt,speed))return;
 const step=Math.min(1,speed*dt/(distance(u,goal)||1));
 groundStep(u,(goal.x-u.x)*step,(goal.y-u.y)*step);
 u.facing=Math.sign(goal.x-u.x)||u.facing;
 u.intent='でたらめな踊り';u.walkUntil=time+.08;
}

// 最遠の1体を狙う技と、個人を狙わない範囲技を、攻撃前の標的照会でも区別する。
function taroAttackPlan(u){
 const live=units.filter(onBattlefield);
 const area=live.length>=5&&u.pp>=5;
 const cost=area?5:2;
 const target=area||u.pp<cost?null:live.filter(v=>v!==u).sort((a,b)=>distance(u,b)-distance(u,a))[0];
 return {live,area,cost,target};
}
function taroAttack(u){
 const {live,area,cost,target}=taroAttackPlan(u);
 if(u.pp<cost){passForPP(u);return}
 spendPP(u,cost);
 if(u.hp<=0||has(u,'能力異常')&&odd())return;
 u.intent=area?'明日の神話':'芸術は、爆発だ';
 log(team(u)+' '+u.intent+'（PP'+cost+'）');
 if(area){
  // 3地点で同じ命中を共有する。味方だけの地点が先でも命中AEは最初に1回だけ決める。
  const points=Array.from({length:3},()=>taroPoint());
  const targetsInRange=live.filter(v=>points.some(p=>distance(v,p)<=mythRadius));
  const mods=castBoostMods(u,null,'myth',targetsInRange);
  const strike=prepareAreaAttack(u,true,'myth',{mods});
  for(const p of points){
   if(u.hp<=0)break;
   effects.push({...p,myth:true,ttl:1.1});
   const targets=live.filter(v=>onBattlefield(v)&&distance(v,p)<=mythRadius);
   for(const v of targets){
    if(u.hp>0&&onBattlefield(v))strike(v);
   }
  }
 }else if(target)attack(u,target,true,'artBlast');
 u.swingUntil=time+.6;
}

function mythBounds(e){
 const p=project(e.x,e.y),r=(e.radius??mythRadius)*Math.min(1,(1.1-e.ttl)*3);
 const w=project(e.x+r,e.y).x-project(e.x-r,e.y).x;
 const h=project(e.x,e.y+r).y-project(e.x,e.y-r).y;
 return {...p,w,h,alpha:Math.min(1,e.ttl*3)};
}

// Cache the soft edge once. Composite all impacts before applying opacity
// so even three coincident paintings leave the battlefield visible.
let mythStamp,mythLayer;
function drawMyths(c,spots){
 if(!mythArt.naturalWidth)return;
 if(!mythStamp){
  mythStamp=document.createElement('canvas');
  mythStamp.width=mythStamp.height=512;
  const brush=mythStamp.getContext('2d');
  const mask=(inner,outer)=>{
   const gradient=brush.createRadialGradient(256,256,inner,256,256,outer);
   gradient.addColorStop(0,'black');
   gradient.addColorStop(1,'transparent');
   brush.globalCompositeOperation='destination-in';
   brush.fillStyle=gradient;
   brush.fillRect(0,0,512,512);
  };
  brush.drawImage(mythArt,0,0,512,512);
  mask(80,195);
  brush.globalCompositeOperation='destination-over';
  brush.filter='blur(10px)';
  brush.drawImage(mythArt,0,0,512,512);
  brush.filter='none';
  mask(70,255);
  mythLayer=document.createElement('canvas');
  mythLayer.width=1200;mythLayer.height=600;
 }
 const layer=mythLayer.getContext('2d');
 layer.clearRect(0,0,1200,600);
 for(const {x,y,w,h,alpha} of spots){
  layer.globalAlpha=alpha;
  layer.drawImage(mythStamp,x-w/2,y-h/2,w,h);
 }
 c.save();
 c.globalAlpha*=.42;
 c.drawImage(mythLayer,0,0);
 c.restore();
}

function taroFrame(pose,age){
 if(pose==='down')return 9+Math.min(2,F(age*6));
 if(pose==='hit')return 8;
 if(pose==='attack')return 4+Math.min(3,F(age*8));
 return F(age*6)%4;
}
function drawTaro(c,index){
 const w=taroArt.naturalWidth/4,h=taroArt.naturalHeight/3;
 if(!w||!h)return;
 // The reclining pose extends left of the grid line. Keep its toes in the final frame.
 const split=1063;
 const x=index===11?split:index%4*w;
 const width=index===10?split-x:index===11?taroArt.naturalWidth-x:w;
 c.drawImage(taroArt,x,F(index/4)*h,width,h,-50*width/w,index>=10?-80:-98,100*width/w,100);
}
