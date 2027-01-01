const gastonArt=new Image(),gastonDown=new Image();
gastonArt.src='assets/images/sprites/gaston.png';
gastonDown.src='assets/images/sprites/gastonDown.png';
function gastonFrame(pose,t){
 if(pose==='down')return t<.09?10:t<.22?11:t<.34?12:13;
 if(pose==='hit')return 10;
 if(pose==='attack')return 4+Math.min(3,Math.floor(t*13));
 if(pose==='walk')return Math.floor(t*8)%4;
 return pose==='windup'?4:8;
}
function drawGaston(c,i){
 if(i>=11){
  const [x,y,w,h,left,width]=[[635,150,615,469,-47,86],[4,810,619,350,-57,96],[634,930,617,225,-60,98]][i-11];
  if(gastonDown.naturalWidth)c.drawImage(gastonDown,x,y,w,h,left,-h*width/w,width,h*width/w);
  return;
 }
 const row=Math.floor(i/4),k=[.33,.35,.31][row];
 const x=300*(i%4),y=[0,340,650][row],feet=[303,630,974][row];
 if(gastonArt.naturalWidth)c.drawImage(gastonArt,x,y,299,feet-y+5,-[140,430,740,1050,130,415,716,1020,130,420,730][i]*k+x*k,(y-feet)*k,299*k,(feet-y+5)*k);
}
function gastonSheet(u,section,add){
 add('格闘攻撃','拳で攻撃。次の3種を上から順に、PPが足りるだけ併用する。',{pp:0,range:1});
 add('＋すごいぜ、ガストン！','与ダメージ分HP回復、防御＋4（1R）',{pp:3,range:'併用'});
 add('＋すばしこい、ガストン！','暴走50％以上で命中＋6（1R）',{pp:3,range:'併用'});
 add('＋無敵さ、ガストン！','暴走70％以上で攻撃力＋6（1R）',{pp:3,range:'併用'});
 section('パッシブ能力');
 add('強いぜ、ガストン！','移動速度＋1。被弾してもノックバックしない。');
 add('カタいぜ、ガストン！','戦闘開始時、防御＋4（1R）',{pp:1,range:'自身'});
 add('ステキさ、ガストン！','戦闘開始時、継続回復3を1D6回。命中時に無料で上書き',{pp:3,range:'自身'});
 add('みんなの憧れ、ガストン！','力技・威圧＋6',{pp:3,range:'探索'});
 section('SPE／カルマ');
 add('リテイク','ファンブルを振り直す ／ 残り'+(2-(u.retakes??0))+'回');
 add('帝王','士気基準値＋'+moraleSkillBonus.gaston+'％。同値対抗で勝利。命中AE・エール・振り直しの後、同値で勝てるときだけ不足分のHPを消費（最大20、HP1以上を残す） ／ 残り'+(u.emperorUsed?0:1)+'回');
 section('汎用AE');
 add('抵抗コンセLv5','精神攻撃を受けた時、抵抗＋5',{pp:5});
}
function emperor(u){return u.type==='gaston'||!!studied(u,'帝王')}
// AE・エール・振り直し後に一度だけ判定。相手も帝王なら同値での勝利は保証されない。
function emperorPay(u,t,gap){
 if(!emperor(u)||u.emperorUsed||emperor(t)||gap<=0||gap>20||u.hp-gap<1)return false;
 u.hp-=gap;u.emperorUsed=true;
 log(team(u)+' 帝王：HPを'+gap+'消費し命中＋'+gap);
 popup(u,'帝王 HP−'+gap,'#ffd566');
 return true;
}
function gastonHeal(u,n){
 const gain=Math.min(n,u.s.hp-u.hp);
 if(gain<=0||u.hp<=0)return;
 u.hp+=gain;u.healed+=gain;battleFlash(u,'heal',94,.64,0);popup(u,'＋'+gain,'#8ff3cf');
}
function gastonRegen(u){
 u.gastonTicks=die();u.gastonNext=time+dotInterval;
 log(team(u)+' ステキさ、ガストン！ 継続回復3×'+u.gastonTicks);
}
function startGaston(u){
 if(u.hp>0&&activationReady(u,1)){spendPP(u,1);refreshRoundBuff(u,'gastonStart')}
 if(u.hp>0&&activationReady(u,3)){spendPP(u,3);gastonRegen(u)}
}
function gastonPunch(u,t){
 const rate=u.rageNow,mods=[];
 for(const [threshold,key,label] of [[0,'gastonGuard','すごいぜ'],[50,'gastonAim','すばしこい'],[70,'gastonPower','無敵さ']]){
  if(rate<threshold||u.pp<3)break;
  spendPP(u,3);
  if(u.hp<=0)return;
  refreshRoundBuff(u,key);
  if(!threshold)mods.push('gastonDrain');
  log(team(u)+' '+label+'、ガストン！（PP3）');
 }
 attack(u,t,false,'normal',0,false,mods);resonate(u,t);
}
