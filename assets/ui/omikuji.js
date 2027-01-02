'use strict';
const fortuneWords=new Image();
fortuneWords.src='assets/images/sprites/fortunes.png';
const fortunes=[
 ['大凶','自軍全員に防御無視の3D6ダメージ',-20],
 ['凶','1R 行動値・命中・回避・ダメージ −5',-10],
 ['小吉','1R 行動値・命中・回避・ダメージ ＋5',10],
 ['中吉','ステージ1～9の勝利時に予算 ＋10Rd',20],
 ['吉','HP・PP全回復、戦闘中のみ悪運を獲得',30],
 ['大吉','小吉・中吉・吉の全効果',100]
];
function fortuneDetail(face){
 const [,text,morale]=fortunes[face-1];
 return text+' ／ 士気'+(face===6?'':morale>0?'＋':'')+morale+'％';
}
const fortuneDescription='開戦ごとに1D6。自軍全員が対象。'+fortunes.map(([name],i)=>(i+1)+' '+name+'：'+fortuneDetail(i+1)).join('。');
let fortune=null;
function fortuneBonus(u){return u?.fortuneMod&&time<roundSeconds?u.fortuneMod:0}
function rollFortune(){
 fortune=null;
 if(!owns('omikuji'))return;
 const face=die(),[name,,morale]=fortunes[face-1];
 fortune={face,age:0};
 log('おみくじ【'+face+'】'+name+'：'+fortuneDetail(face));
 changeMorale(0,morale);
 for(const u of units.filter(v=>v.side===0&&v.hp>0)){
  if(face===1)hurt(u,damage([3,0]),{attackKind:'omikuji'});
  if(face===2||face===3||face===6)u.fortuneMod=face===2?-5:5;
  if(face>=5){
   u.hp=u.s.hp;u.pp=u.s.pp;u.fortuneLuck=true;
  }
 }
}
function fortuneReward(){return run?.level!==10&&(fortune?.face===4||fortune?.face===6)?10:0}
const fortuneDuration=2.35;
function drawFortune(c){
 if(!fortune||state==='setup'||fortune.age>=fortuneDuration)return;
 const {face,age}=fortune;
 const roll=Math.min(1,age/.72),show=Math.max(0,age-.72);
 const n=roll===1?face:1+Math.floor(age*17)%6;
 c.save();
 c.globalAlpha=Math.min(1,(fortuneDuration-age)*4);
 c.translate(600,165);
 if(show>0){
  const scale=Math.min(1,show*6);
  c.save();c.scale(scale,scale);
  const w=fortuneWords.naturalWidth/3,h=fortuneWords.naturalHeight/2;
  if(w){
   c.save();
   c.filter='drop-shadow(2px 0 #fff6d5) drop-shadow(-2px 0 #fff6d5) drop-shadow(0 2px #fff6d5) drop-shadow(0 -2px #fff6d5)';
   c.drawImage(fortuneWords,(face-1)%3*w,Math.floor((face-1)/3)*h,w,h,-99,-129,198,198);
   c.restore();
  }
  else{c.fillStyle='#fff';c.font='bold 60px sans-serif';c.fillText(fortunes[face-1][0],-24,0)}
  c.fillStyle='#fff5dc';c.textAlign='center';c.font='bold 22px DotGothic16, sans-serif';
  c.lineJoin='round';c.lineWidth=6;c.strokeStyle='#201323';
  c.strokeText(fortuneDetail(face),0,78,553);c.fillText(fortuneDetail(face),0,78,553);
  c.restore();
 }
 c.translate(-155*Math.min(1,show*6),-30-70*Math.abs(Math.sin(roll*Math.PI*2))*(1-roll));
 c.rotate(roll*Math.PI*4);
 c.fillStyle='#252035';c.fillRect(-42,-42,84,90);
 c.fillStyle='#bd9a74';c.fillRect(-38,-38,76,82);
 c.fillStyle='#fff7df';c.fillRect(-38,-38,76,76);
 c.fillStyle=n===1?'#d53226':'#211c32';
 const pip=(x,y)=>{c.beginPath();c.arc(x,y,n===1?12:6,0,Math.PI*2);c.fill()};
 if(n%2)pip(0,0);
 if(n>=2){pip(-22,-22);pip(22,22)}
 if(n>=4){pip(-22,22);pip(22,-22)}
 if(n===6){pip(-22,0);pip(22,0)}
 c.restore();
}
