const stolenNames=['ヤリ','剣','手裏剣'];
const soboroArt=new Image(),soboroThrow=new Image(),stolenArt=new Image();
soboroArt.src='assets/images/sprites/soboro.png';
soboroThrow.src='assets/images/sprites/soboroThrow.png';
stolenArt.src='assets/images/sprites/soboroItems.png';

function shareMagtough(owner,key){
 if(!['hp','pp','rage','revive'].includes(key))return;
 for(const u of units){
  if(u.type!=='soboro'||u===owner||u.side!==owner.side)continue;
  if(key==='revive'){
   if(u.hp>0)u.hp=Math.min(u.s.hp,u.hp+die()+die());
   else if(!u.venomPending)recoverFallen(u,die()+die());
  }else if(u.hp<=0)continue;
  else if(key==='rage'){
   u.rageNow=Math.min(70,u.rageNow);
   u.symptoms=u.symptoms.filter(n=>u.rageNow>=(u.symptomLevels?.[n]||90));
  }else u[key]=u.s[key];
  log(team(u)+' 搾取の一閃：'+relicBook[key][0]);popup(u,'搾取の一閃','#ffe299');
 }
}

function soboroTurn(u,t,enemies,dt){
 const d=distance(u,t),blade=d<=1&&clearFooting(u,t)&&!attackWall(u,t);
 const grenade=d<=6&&yagiGrenadeReady(u,t);
 const stock=u.stolenUsed||0;
 const reach=stock<3?3:1;
 if(!actionReady(u)||(!grenade&&!blade&&(stock>=3||d>3))){
  steer(u,t,reach,enemies,dt);return;
 }
 beginAction(u);
 if(!loseMainAction(u)){
  tryRecoveryB(u);
  if(grenade)throwGrenade(u,t);
  else if(blade)attack(u,t,false,'normal');
  else{
   u.stolenUsed=stock+1;
   u.facing=Math.sign(t.x-u.x)||u.facing;
   u.throwUntil=time+.52;
   const from={x:u.x,y:u.y};
   u.stolenShot={target:t,from,at:time+.49};
   effects.push({stolen:stock,from,to:attackWall(u,t)||t,ttl:.65});
   log(team(u)+' '+stolenNames[stock]+'を投げる → '+t.name);
  }
 }
 burnAfterAction(u);
}
function advanceStolen(u){
 const {target,from,at}=u.stolenShot;
 if(time<at)return;
 delete u.stolenShot;
 if(u.hp>0&&onBattlefield(target))attack(u,target,false,'stolen',0,false,[],null,new Set(),from);
}
function soboroFrame(pose,t){
 if(pose==='walk')return F(t*9)%4;
 if(pose==='attack')return 4+Math.min(3,F(t*11));
 if(pose==='throw')return Math.min(3,F(t*10));
 if(pose==='hit')return 9;
 if(pose==='down')return t<.23?10:11;
 return 8;
}
function drawSoboro(c,pose,index){
 const throwing=pose==='throw',art=throwing?soboroThrow:soboroArt;
 const cols=throwing?2:4,w=art.naturalWidth/cols,h=art.naturalHeight/(throwing?2:3);
 if(!w||!h)return;
 if(throwing){c.drawImage(art,index%2*w,F(index/2)*h,w,h,-50,-90,100,100);return}
 // Blade and tail share columns but occupy different heights.
 const edges=[[0,362,724,1086,1448],[0,362,694,1090,1448],[0,350,668,1006,1448]];
 const row=F(index/4),col=index%4,center=[183,543,905,1267,175,536,854,1226,168,499,850,1220][index];
 const scale=100/362;
 function strip(top,bottom,split=edges[row][3]){
  const x=col===3?split:edges[row][col],end=col===2?split:edges[row][col+1];
  c.drawImage(art,x,top,end-x,bottom-top,(x-center)*scale,-94+(top-row*362)*scale,(end-x)*scale,(bottom-top)*scale);
 }
 if(index===6||index===7){strip(362,530,1100);strip(530,724,1086)}
 else if(index===1)strip(0,350);
 else if(index===5)strip(350,724);
 else strip(row*362,(row+1)*362);
}
function drawStolen(c,item,age,a,b){
 if(age<0||age>.49)return;
 const f=Math.max(0,(age-.2)/.29),dir=Math.sign(b.x-a.x)||1;
 const sx=a.x+dir*(age<.1?-18:age<.2?-14:36)*a.scale,sy=a.y-(age<.1?68:age<.2?61:56)*a.scale;
 const dx=b.x-sx,dy=b.y-32*b.scale-sy;
 c.save();c.translate(sx+dx*f,sy+dy*f-64*f*(1-f));
 const scale=item===3?1:a.scale;
 c.scale(dir*scale,scale);
 c.rotate(age<.2?-.9:Math.atan2(dy-64*(1-2*f),Math.abs(dx))+f*[0,6.283,15,8][item]);
 if(item===3){
  drawGrenadeIcon(c);
 }else if(stolenArt.naturalWidth){
  const w=stolenArt.naturalWidth/3,size=[64,46,28][item];
  c.drawImage(stolenArt,item*w,0,w,stolenArt.naturalHeight,-size/2,-size/2,size,size);
 }
 c.restore();
}
