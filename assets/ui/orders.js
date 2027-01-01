// Opening orders live on the deployment roster until battleUnit copies them.
// They never replace the unit's underlying tactic.
const manualPlan={label:'めいれいさせろ',icon:'flag'};
function orderUnits(){return state==='setup'?roster:units}
function canIssueOrders(){return state==='setup'||state==='running'||state==='paused'}
function canCommand(u){return canIssueOrders()&&!isDragon(u)&&u?.type!=='taroman'&&u?.type!=='beckoningCat'&&u?.side===0&&(state==='setup'||u.hp>0)}
function orderPlan(u){return u.order?'manual':tacticOf(u)}
function updateFieldHint(u){
 const hint=$('fieldHint');
 const key=state==='done'?'done':u?.order?'manual':state==='setup'?'setup':'battle';
 if(hint.dataset.mode===key)return;
 hint.dataset.mode=key;
 const text={
  setup:'自陣をクリックして配置 ／ 味方からドラッグ、または「めいれいさせろ」で開幕の命令',
  battle:'味方を選び、地面を左クリックで移動・敵を右クリックで集中攻撃 ／ ドラッグも可',
  manual:'地面を左クリックで移動・敵を右クリックで集中攻撃 ／ 空き地を右クリックで解除',
  done:'顔アイコンでステータスを確認'
 };
 hint.replaceChildren(ui.icon(key==='manual'?'flag':'cursor'),text[key]);
}
function orderTarget(u){
 if(u?.order?.kind!=='focus')return null;
 return orderUnits().find(v=>v.id===u.order.id&&hostilePair(u,v)&&(state==='setup'||v.hp>0))||null;
}
function orderedEnemy(u,enemies){
 const cat=enemies.find(v=>v.type==='beckoningCat'&&directlyTargetable(v)&&distance(u,v)<=attackReach(u,v));
 if(cat)return cat;
 if(u.lostTargetId!=null){
  const redirected=enemies.find(v=>v.id===u.lostTargetId&&directlyTargetable(v));
  if(redirected)return redirected;
 }
 const target=orderTarget(u)||guardPlan(u)?.enemy;
 // Decoys and temporary untargetability still work. Resume focus when the target returns.
 return target&&enemies.find(v=>(v.ownerId??v.id)===target.id&&directlyTargetable(v));
}
function attackCandidates(u){
 return units.filter(v=>hostilePair(u,v)&&v.hp>0&&!v.ambush).map(decoyFor);
}
// トリック・アタックは自動選択の優先順にだけ適用。射程・移動・命中減衰は実距離を使う。
function targetingDistance(u,v){return distance(u,v)*(v.type==='soboro'?2:1)}
function attackTarget(u,enemies){
 return orderedEnemy(u,enemies)||nearest(u,enemies.filter(directlyTargetable),targetingDistance);
}
function clearOrder(u){
 if(!u?.order)return;
 if(state!=='setup'&&u.order.kind==='move'&&u.hp>0){
  u.wallTarget=null;u.walkUntil=time;
  if(u.intent==='指定地点へ'||u.intent==='壁を迂回')u.intent='待機';
 }
 delete u.order;
}
function droppedFromBattle(unit){
 clearOrder(unit);
 delete unit.counterQueue;
 for(const u of units){
  if(u.order?.kind==='focus'&&u.order.id===unit.id)clearOrder(u);
  if(u.counterQueue?.length)u.counterQueue=u.counterQueue.filter(entry=>entry.id!==unit.id);
 }
}
function pruneOpeningOrders(){
 for(const u of roster){
  if((u.order?.kind==='select'&&u.id!==selected)||(u.order?.kind==='focus'&&!orderTarget(u)))clearOrder(u);
 }
}
function formationMembers(){
 // Targets refer to this particular opponent lineup, never to a saved formation.
 return roster.map(({order,...member})=>member);
}
function toggleManualOrder(){
 // From the run's party inspector open the field with this ally selected.
 const panel=$('unitPanel');
 if(!$('journey').hidden){
  const slot=Number(panel.dataset.slot);
  if(run?.phase!=='prep'||!run.party.includes(slot))return;
  panel.close();
  openDeployment();
  const ally=roster.find(v=>v.side===0&&v.slot===slot);
  if(!ally)return;
  inspectUnit(ally.id,false);
 }
 const u=selectedUnit();
 if(!canCommand(u))return;
 if(u.order)return cancelSelectedOrder();
 if(panel.open)panel.close();
 issueOrder(u,{kind:'select'});
}
function cancelSelectedOrder(){
 const u=selectedUnit();
 if(!canIssueOrders()||!u?.order)return;
 clearOrder(u);updateTactics(u);updateUnitIcons();draw();
}
function orderHelp(u){
 const base=tactics[tacticOf(u)].label;
 const when=state==='setup'?'開戦後、':'';
 if(u.order.kind==='move')return when+'指定地点まで移動し、「'+base+'」に戻ります。';
 const target=orderTarget(u);
 if(target)return when+'「'+base+'」で'+target.name+'を狙います。'+(state!=='setup'&&!directlyTargetable(target)?'現在は直接狙えません。':'');
 return '地面を左クリックで移動、敵を右クリックで集中攻撃。もう一度押すと解除します。';
}
function issueOrder(u,order){
 // Finish actions already in progress. Forget only navigation for the previous destination.
 u.order=order;
 if(state!=='setup'&&order.kind!=='select'){
  battleHistory.command(u);
  u.retreat=false;u.escapePoint=u.wallTarget=null;
  u.escapeDirX=u.escapeDirY=0;
 }
 updateTactics(u);updateUnitIcons();draw();
}
function followMoveOrder(u,dt){
 const goal=u.order;
 if(goal?.kind!=='move')return false;
 steer(u,goal,0,[],dt);
 // Stop at the edge of an occupied destination, without pushing the occupant indefinitely.
 const gap=distance(u,goal);
 if(gap<1e-6||(gap<.55&&clearFooting(u,goal)&&!blockedWall(u,goal)&&units.some(v=>v!==u&&v.hp>0&&!v.ambush&&
   distance(v,goal)<.53&&distance(v,u)<.57)))clearOrder(u);
 return true;
}
function fieldPoint(e){
 const field=$('field'),r=field.getBoundingClientRect();
 // project() works in logical pixels. prepareSurface scales the backing store on HiDPI displays.
 return {x:(e.clientX-r.left)/r.width*1200,y:(e.clientY-r.top)/r.height*600};
}
function fieldPointer({x,y}){
 // Neighboring rows overlap vertically. Pick the closest torso among hit boxes.
 let hit,best=Infinity;
 for(const u of orderUnits()){
  if(state!=='setup'&&(u.hp<=0||u.ambush))continue;
  if(isDragon(u)&&overDragonFace(u,x,y)){
   if(!hit)hit=u;
   continue
  }
  const p=projectUnit(u),height=u.transformed?146:(spriteTop[u.type]??75)*(unitScale[u.type]??1);
  const dx=(x-p.x)/p.scale,dy=(p.y-y)/p.scale;
  if(Math.abs(dx)>=(u.winterCast?.kind==='sleigh'?78:u.type==='nikolaus'?44:u.transformed?74:30)||dy>=height||dy<=-12)continue;
  const score=dx*dx+(dy-height*.45)**2;
  if(score<best){best=score;hit=u}
 }
 return {hit,pos:unproject(x,y)};
}
function moveOrder(pos){
 if(!inField(pos,activeFloor()?.055:.3))return null;
 const goal={kind:'move',x:pos.x,y:pos.y};
 clampPosition(goal);
 return goal;
}
// Roster buttons can outlive a reset, so resolve the current battle unit by ID.
function selectForOrder(id,openPanel=false){
 if(canIssueOrders()){
  const hit=orderUnits().find(v=>v.id===id),u=selectedUnit();
  if(canCommand(hit)){
   // Returning to a different ally inspects its existing order.
   if(hit===u&&hit.order)clearOrder(hit);
   else if(!hit.order&&state!=='setup')hit.order={kind:'select'};
  }
 }
 inspectUnit(id,openPanel);
}
function fieldClick(e){
 if(skipFieldClick){skipFieldClick=false;return}
 const {hit,pos}=fieldPointer(fieldPoint(e)),u=selectedUnit();
 // Keep the field accessible for the second click on narrow screens.
 if(hit)return selectForOrder(hit.id,state==='done'||(hit.side!==0&&state!=='setup'));
 if(canCommand(u)&&u.order){
  const goal=moveOrder(pos);
  if(goal)issueOrder(u,goal);
  return;
 }
 if(state==='setup'&&u&&!isDragon(u)&&(mode!=='rogue'||u.side===0)&&inDeployment(pos,u.side)&&
   !roster.some(v=>v.id!==u.id&&distance(v,pos)<.6)){
  u.x=pos.x;u.y=pos.y;refresh();
 }
}
function focusEnemy(e,hit){
 const u=selectedUnit();
 if(!canCommand(u)||!u.order||!hit||hit.side===u.side||state!=='setup'&&hit.hp<=0)return;
 e.preventDefault();
 issueOrder(u,{kind:'focus',id:hit.id});
}
function fieldCancel(e){
 if(orderDrag){e.preventDefault();cancelOrderDrag();return}
 if(!canIssueOrders()||!selectedUnit()?.order)return;
 const {hit}=fieldPointer(fieldPoint(e));
 if(hit)return focusEnemy(e,hit);
 e.preventDefault();cancelSelectedOrder();
}
// Target picking slows the clock. Running an assigned order never changes it.
function aimingOrder(){
 if(state!=='running')return false;
 const u=selectedUnit();
 return !!(canCommand(u)&&u.order?.kind==='select'||orderDrag?.cursor&&canCommand(orderDrag.unit));
}
function battleSpeed(){
 const aiming=aimingOrder();
 const speed=$('speed'),hint=$('orderSpeed');
 if(aiming!==speed.hidden){
  speed.hidden=aiming;
  hint.hidden=!aiming;
 }
 return aiming?.2:Number(speed.value);
}

// A short tap still belongs to fieldClick, including deployment and cancellation.
// A drag commits only on a valid drop, so cancelling keeps the previous order.
let orderDrag=null,skipFieldClick=false;
function startOrderDrag(e){
 if(e.button!==0||!e.isPrimary)return;
 skipFieldClick=false;
 const {hit}=fieldPointer(fieldPoint(e));
 if(!canCommand(hit))return;
 orderDrag={unit:hit,id:e.pointerId,x:e.clientX,y:e.clientY,cursor:null};
 e.currentTarget.setPointerCapture(e.pointerId);
}
function moveOrderDrag(e){
 const drag=orderDrag;
 if(!drag||drag.id!==e.pointerId)return;
 if(!drag.cursor&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(e.pointerType==='touch'?9:5))return;
 drag.cursor=fieldPoint(e);
 skipFieldClick=true;
}
function dragTarget({unit,cursor}){
 if(!cursor||!canCommand(unit)||!orderUnits().includes(unit))return null;
 const {hit,pos}=fieldPointer(cursor);
 if(!hit)return moveOrder(pos);
 return hostilePair(unit,hit)?{kind:'focus',id:hit.id}:null;
}
function finishOrderDrag(e){
 if(orderDrag?.id!==e.pointerId)return;
 moveOrderDrag(e);
 const drag=orderDrag;
 orderDrag=null;
 const order=dragTarget(drag);
 if(!order)return;
 if(selected!==drag.unit.id)inspectUnit(drag.unit.id,false);
 issueOrder(drag.unit,order);
}
function cancelOrderDrag(e){
 if(!orderDrag||(e?.pointerId!=null&&orderDrag.id!==e.pointerId))return;
 skipFieldClick=true;
 orderDrag=null;
}
function bindOrderControls(field){
 field.onclick=fieldClick;
 field.oncontextmenu=fieldCancel;
 field.onpointerdown=startOrderDrag;
 field.onpointermove=moveOrderDrag;
 field.onpointerup=finishOrderDrag;
 field.onpointercancel=field.onlostpointercapture=cancelOrderDrag;
 window.addEventListener('blur',cancelOrderDrag);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelOrderDrag()});
}

// Use the same pixel pennant on the unit's nameplate and at its destination.
function drawOrderFlag(c,x,y,k=1){
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(k,k);
 c.fillStyle='#0a1530';c.fillRect(-2,-23,5,24);
 c.fillStyle='#fff6c2';c.fillRect(0,-21,2,21);
 c.beginPath();c.moveTo(1,-21);c.lineTo(18,-21);c.lineTo(14,-15);
 c.lineTo(18,-10);c.lineTo(1,-10);c.closePath();
 c.lineWidth=3;c.strokeStyle='#111b39';c.stroke();c.fillStyle='#ffb42b';c.fill();
 c.fillStyle='#ffe780';c.fillRect(1,-21,16,4);
 c.fillStyle='#fffad6';c.fillRect(-1,-24,4,4);c.restore();
}
function drawOrders(c){
 if(!canIssueOrders())return;
 const marked=new Set();
 for(const u of orderUnits()){
  if(!u.order||!canCommand(u)||u.order.kind==='select')continue;
  const move=u.order.kind==='move',t=move?u.order:orderTarget(u);
  if(!t||t.ambush)continue;
  const p=move?project(t.x,t.y):projectUnit(t);
  c.save();
  c.strokeStyle=move?'#ffdc6d':'#ff816b';
  if(u.id===selected&&!u.ambush){
   const a=projectUnit(u);
   c.save();c.setLineDash([8,7]);c.lineDashOffset=-time*24;c.lineWidth=2.5;
   c.beginPath();c.moveTo(a.x,a.y);
   if(activeFloor()&&(move||meleeReach(u,normalAttackRange(u)))){
    for(const step of groundRoute(u,t)){const q=project(step.x,step.y);c.lineTo(q.x,q.y)}
   }else c.lineTo(p.x,p.y);
   c.stroke();c.restore();
  }
  if(!marked.has(t)){
   marked.add(t);c.translate(p.x,p.y);c.scale(p.scale,p.scale);
   c.beginPath();c.ellipse(0,0,move?17:34,move?7:13,0,0,2*Math.PI);
   c.save();c.lineWidth=5;c.strokeStyle='#0b1432';c.stroke();c.restore();
   c.lineWidth=2.5;c.stroke();
   if(move){
    if(u.id!==selected)drawOrderFlag(c,0,0,1.38);
   }
   else{
    for(const side of [-1,1]){
     c.save();c.scale(side,1);c.fillStyle='#fff2c9';c.beginPath();
     c.moveTo(30,0);c.lineTo(42,-5);c.lineTo(42,5);c.fill();c.restore();
    }
   }
  }
  c.restore();
 }
}
function drawFocusCursor(c,target){
 const p=projectUnit(target);
 const radius=target.transformed?58:32;
 c.save();c.translate(p.x,p.y-(radius+6)*p.scale);c.scale(p.scale,p.scale);
 c.beginPath();
 for(const dx of [-1,1])for(const dy of [-1,1]){
  c.moveTo(dx*(radius-13),dy*radius);
  c.lineTo(dx*radius,dy*radius);
  c.lineTo(dx*radius,dy*(radius-13));
 }
 c.lineWidth=8;c.strokeStyle='#1a102b';c.stroke();
 c.lineWidth=5;c.strokeStyle='#ff5145';c.stroke();
 c.lineWidth=1.5;c.strokeStyle='#fff7c7';c.stroke();
 c.restore();
}
function drawOrderArrow(c,unit,cursor,order){
 const a=projectUnit(unit),y=a.y-37*a.scale;
 const angle=Math.atan2(cursor.y-y,cursor.x-a.x),len=Math.hypot(cursor.x-a.x,cursor.y-y);
 if(len<10)return;
 const color=!order?'#91a6ba':order.kind==='focus'?'#ff6453':'#ffbf36';
 const head=Math.min(len*.55,24);
 c.save();c.translate(a.x,y);c.rotate(angle);
 c.beginPath();c.moveTo(0,-4);c.lineTo(len-head,-4);
 c.lineTo(len-head-3,-head*.59);c.lineTo(len,0);
 c.lineTo(len-head-3,head*.59);c.lineTo(len-head,4);c.lineTo(0,4);c.closePath();
 c.lineJoin='round';c.lineWidth=5;c.strokeStyle='#111632';c.stroke();
 c.fillStyle=color;c.fill();
 c.fillStyle='#fff7ce';c.fillRect(0,-3,len-head,2);
 c.fillRect(-5,-5,10,10);c.fillStyle=color;c.fillRect(-3,-3,6,6);
 c.restore();
}
function drawDestination(c,order){
 if(order?.kind==='move'){
  const p=project(order.x,order.y);
  drawOrderFlag(c,p.x,p.y,1.45*p.scale);
 }else if(order?.kind==='focus'){
  const t=orderUnits().find(v=>v.id===order.id);
  if(t&&!t.ambush)drawFocusCursor(c,t);
 }
}
// Keep the current destination visible until the new order is confirmed.
function drawOrderOverlay(c){
 if(!canIssueOrders())return;
 const u=selectedUnit();
 if(canCommand(u))drawDestination(c,u.order);
 if(!orderDrag?.cursor||!canCommand(orderDrag.unit))return;
 const order=dragTarget(orderDrag);
 drawDestination(c,order);
 drawOrderArrow(c,orderDrag.unit,orderDrag.cursor,order);
}
