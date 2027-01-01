const catCoats=['茶トラ','三毛猫','黒猫'];
const catSheets=['','Run','Down'].map(suffix=>{
 const image=new Image();
 // Remove the faint rectangular matte around the reaction frames.
 if(suffix==='Down')image.onload=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const c=canvas.getContext('2d');
  c.drawImage(image,0,0);
  try{
   const frame=c.getImageData(0,0,canvas.width,canvas.height);
   for(let i=3;i<frame.data.length;i+=4)if(frame.data[i]<55)frame.data[i]=0;
   c.putImageData(frame,0,0);
   catSheets[2]=canvas;
  }catch(e){if(e.name!=='SecurityError')throw e}
 };
 image.src='assets/images/sprites/beckoningCat'+suffix+'.png';
 return image;
});
function summonFoodCat(cfg,side=0){
 const kuro=rng()<.1;
 const cat=kuro?templates[byKey.kuro]:{...templates[byKey.beckoningCat],memberLook:pick(memberVariants.beckoningCat)};
 const pos=activeFloor()?positionOnDeck(side,units,0,2):openPosition(side,units,true);
 const member=summonedUnit({...cat,...pos,id:nextId++,side},cfg);
 units.push(member);
 if(mode==='rogue')discover('units',unitKey(member));
 log(team(member)+' 猫の餌：'+member.name+(kuro?'':'（'+catCoats[foodCatCoat(cat)]+'）')+'が自軍後方に出現');
}
function foodCatSheet(section,add){
 add('なし','攻撃しない');
 section('パッシブ能力');
 add('招き猫','射程内にいる敵から優先して狙われる');
 add('猫を被る','SSの固定値を回避の固定値と同じにする');
 add('逃げ足','移動速度は5固定');
 add('迷い猫','作戦を受け付けず、ステージ内をランダムに移動');
 add('きまぐれ','2R経過後、ステージ外に逃走して戦闘から離脱する');
 section('汎用AE');
 add('回避ブーストLv1','PP3 ／ 回避時に100％で＋1D6');
}
function foodCatFrame(pose,t){
 if(pose==='walk')return 4+F(Math.max(0,t)*12)%4;
 if(pose==='hit')return 8;
 if(pose==='down')return 9+Math.min(2,F(Math.max(0,t)*8));
 return 2;
}
function foodCatCoat(u){return Math.max(0,memberVariants.beckoningCat.indexOf(u.memberLook))}
function drawFoodCat(c,u,index){
 const sheet=catSheets[F(index/4)];
 if(!sheet.width)return;
 const row=foodCatCoat(u),col=index%4;
 const y=[0,241,481,724],h=y[row+1]-y[row];
 const center=[0,0,1360,1890,310,872,1400,1940,270,810,1350,1890][index];
 const k=index===11?.13:.15;
 const feet=[0,0,224,221,235,235,235,220,245,230,230,221][index];
 c.drawImage(sheet,col*543,y[row],543,h,(col*543-center)*k,-feet*k,543*k,h*k);
}
// Keep the running sprite independent of targeting and victory checks.
function escapeFoodCat(u){
 const p=projectUnit(u),dir=p.x<600?-1:1;
 const speed=500*p.scale,duration=(Math.min(p.x,1200-p.x)+55)/speed;
 effects.push({catExit:u,...p,dir,speed,duration,ttl:duration});
 log(team(u)+' きまぐれ：ステージ外へ逃走し、戦闘から離脱');
 releaseHold(u,'逃走');droppedFromBattle(u);cancelAmbushTarget(u);
 if(u.neko)clearNeko(u);
 u.leftBattle=true;
 units=units.filter(v=>v!==u);
 if(selected===u.id)selected=units.find(v=>v.side===u.side&&v.hp>0)?.id??null;
}
function drawCatExit(c,e){
 const age=e.duration-e.ttl;
 c.save();
 c.translate(e.x+age*e.speed*e.dir,e.y);
 c.scale(e.dir*e.scale,e.scale);
 drawFoodCat(c,e.catExit,foodCatFrame('walk',age));
 c.restore();
}
