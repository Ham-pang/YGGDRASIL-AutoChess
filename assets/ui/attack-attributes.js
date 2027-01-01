// 技の属性と、命中に使う判定・ダメージの系統を独立に管理する。
// 射程、巻き込み対象、通常命中の半減などは各技の処理で定義する。
// ユニット（装備別）、技ID、図鑑の見出し、属性、判定と効果、補足
const attackCatalog = [
 ["mohawk","normal","通常攻撃","武器 接触","物理命中 物理"],
 ["mohawk.flamer","normal","特殊武装：火炎放射器","炎 異能 遠隔","物理命中 物理"],
 ["cherry","blaze","BLAZE","炎 異能 遠隔","物理命中 物理"],
 ["cherry","incinerate","INCINERATE THEM!","炎 異能 遠隔","物理命中 物理 範囲"],
 ["cherry","volcano","VOLCANO","炎 異能","領域"],
 ["ham","normal","粉砕の一撃","格闘 接触","物理命中 物理"],
 ["ham","hamDebris","殲滅の一撃","格闘 遠隔","物理命中 物理 範囲"],
 ["ham","drugRecoil","増強アンプル|バーサーカー","薬物","反動"],
 ["omerta","shot","通常攻撃","武器 遠隔","物理命中 物理"],
 ["omerta","support","共鳴","武器 遠隔","物理命中 物理"],
 ["omerta","grenade","違法グレネード","武器 遠隔","物理命中 物理 範囲"],
 ["meta","metalFist","メタルフィスト","格闘 異能 接触","物理命中 物理"],
 ["meta","blade","メタルブレード","異能 遠隔","物理命中 物理"],
 ["meta","metalBurst","メタルストーム","異能 遠隔","物理命中 物理 範囲"],
 ["yagi","normal","通常攻撃","格闘 接触","物理命中 物理"],
 ["yagi","sobat","足を空","格闘 接触","物理命中 物理"],
 ["yagi","stomp","踏んだり蹴らず","格闘 遠隔","物理命中 物理"],
 ["yagi","grenade","違法グレネード","武器 遠隔","物理命中 物理 範囲"],
 ["yagi","drugRecoil","バーサーカー","薬物","反動"],
 ["totori","kirin","ワン・ティック","武器 異能 遠隔","物理命中 物理"],
 ["totori","tiger","グラウンド・ゼロ","武器 異能 遠隔","物理命中 物理 範囲"],
 ["waku","bokken","通常攻撃","武器 接触","物理命中 物理","木刀"],
 ["waku","fullbox","全画面食らい判定","武器 遠隔","物理命中 物理"],
 ["waku","pistol","通常攻撃","武器 遠隔","物理命中 物理","拳銃"],
 ["clap","robotShot","通常攻撃","武器 遠隔","物理命中 物理"],
 ["family","smg","迎撃射撃","異能 遠隔","物理命中 物理"],
 ["ydf","baton","ショックバトン","武器 接触 電気","物理命中 物理","電気は制止部分のみ"],
 ["ydf.blaster","blaster","ブラスター","武器 遠隔","物理命中 物理"],
 ["officer","pistol","通常攻撃","武器 遠隔","物理命中 物理"],
 ["clap.nightstick","nightstick","通常攻撃","武器 接触","物理命中 物理"],
 ["enforcer","pistol","通常攻撃","武器 遠隔","物理命中 物理"],
 ["doe","eruption","イラプション","異能 炎 遠隔","物理命中 物理 範囲"],
 ["doe","doePunch","通常攻撃","格闘 接触","物理命中 物理"],
 ["doe","painVeil","ペイン・ヴェール","毒","領域 継続"],
 ["doe","mistPain","ミスト・ペイン","毒","物理命中 継続"],
 ["doe","coldSleep","コールド・スリープ","毒","物理命中 制止"],
 ["doe","painVenom","ペイン・ベノム","毒","物理命中 HP0化"],
 ["doe","eruptionRecoil","イラプション","","反動","反動"],
 ["saki","icicle","アイスィクル・ピック","異能 冷気 遠隔","物理命中 物理"],
 ["saki","blizzard","ブリザード","異能 冷気 遠隔","物理命中 物理 範囲"],
 ["courier","forcePunch","いい感じにやっちゃって～？","異能 遠隔","物理命中 物理"],
 ["kuon","drugGun","電子ドラッグ","武器","SS命中 精神"],
 ["aaron","victoria","戦鎚【ヴィクトリア】","格闘 武器 接触","物理命中 物理"],
 ["zeed","normal","格闘攻撃","格闘 接触","物理命中 物理"],
 ["mom","victoria","戦鎚【ヴィクトリア】","格闘 武器 接触","物理命中 物理"],
 ["viznar","rocket","ロケットランチャー","武器 遠隔","物理命中 物理 範囲"],
 ["viznar","pod","ミサイル・ポッド","武器 遠隔","物理命中 物理 範囲"],
 ["viznar","revenge","誘爆|リベンジ","武器 遠隔","物理命中 物理 範囲"],
 ["salt","train","電光車両","異能 遠隔","物理命中 物理 範囲"],
 ["salt","trainRecoil","不可思議路線","","反動"],
 ["aiou","rod","武器攻撃","武器 接触","物理命中 物理"],
 ["tact","lightBeam","イケメンビーム","異能 遠隔","物理命中 物理"],
 ["tact","lightRush","アプリポワゼ","異能 遠隔","物理命中 物理"],
 ["hamcel","diamond","俺様の拳はダイヤモンド！比喩だぞ。それほど硬いって事だ。","格闘 異能 接触","物理命中 物理"],
 ["richter","richterBomb","B-Bom.|＋V-BoM.","異能 遠隔","物理命中 物理 範囲"],
 ["richter","richterTrap","T-BoM.","異能 遠隔","必中 物理"],
 ["richter","richterSummon","G-BoM.","異能","召喚"],
 ["tomi","staff","棍での武器攻撃","武器 接触","物理命中 物理"],
 ["tomi","fatedStaff","当たるに決まっておるだろ。そう見たのだからな。","武器 接触","物理命中 物理"],
 ["jiro","friendship","友情の証（虚構の関係）","異能","SS命中 精神"],
 ["pom","pomBlast","自爆","異能 遠隔","物理命中 物理 範囲"],
 ["kagami","mirror","我眼差すは汝、汝眼差すは我","異能 遠隔","SS命中 物理"],
 ["ippon","normal","通常攻撃","格闘 武器 接触","物理命中 物理"],
 ["electroRat","thunderShock","でんきショック","異能 電気 遠隔","物理命中 物理"],
 ["electroRat","quickAttack","でんこうせっか","格闘 接触","物理命中 物理"],
 ["badassElectroRat","lightning","らいげき","異能 電気 遠隔","物理命中 物理"],
 ["badassElectroRat","discharge","ほうでん","異能 電気 遠隔","物理命中 物理 範囲"],
 ["badassElectroRat","quickAttack","でんこうせっか","格闘 接触","物理命中 物理"],
 ["kuro","crushingClaw","破砕の爪","格闘 異能 接触","物理命中 物理"],
 ["grigori","knife","粗末なナイフ","武器 接触","物理命中 物理"],
 ["grigori","pistol","粗末な銃","武器 遠隔","物理命中 物理"],
 ["grigori","pomBlast","また逢う日まで","武器 遠隔","物理命中 物理 範囲"],
 ["grigori","sacrifice","特攻","","HP消費"],
 ["pj","cradle","“ねこ”の揺り籠","異能","SS命中 精神 範囲"],
 ["neko","mental","あなたのことですよ","異能","SS命中 精神"],
 ["ia","sesame","オープン・セサミ","異能 接触","物理命中 精神"],
 ["eggra","eggFire","しゃくねつ","炎 遠隔","物理命中 物理 範囲"],
 ["eggra","eggIce","かがやくいき","冷気 遠隔","物理命中 物理 範囲"],
 ["eggra","eggDance","メダパニダンス","異能","SS命中 精神 範囲"],
 ["eggra","eggThrow","武器攻撃","武器 遠隔","物理命中 物理","投擲"],
 ["eggra","eggSlash","武器攻撃","武器 接触","物理命中 物理","斬撃"],
 ["eggra","eggSlam","痛恨の一撃","武器 接触","物理命中 物理"],
 ["chikira","birdChop","通常攻撃","格闘 接触","物理命中 物理"],
 ["chikira","birdPunch","せいけんづき","格闘 接触","物理命中 物理"],
 ["chikira","birdSpin","まわしげり","格闘 接触","物理命中 物理 範囲"],
 ["chikira","birdFlurry","ばくれつけん","格闘 接触","物理命中 物理 範囲"],
 ["chikira","birdRush","たいあたり","格闘 接触","物理命中 物理"],
 ["chikira","birdRock","がんせきおとし","格闘 遠隔","物理命中 物理 範囲"],
 ["marina","normal","光輪投げ！","武器 異能 遠隔","物理命中 物理"],
 ["jill","ambush","弱肉淘汰","格闘 異能 接触","隠密命中 物理"],
 ["jill","selection","選択圧の支配者","格闘 異能 接触","物理命中 物理"],
 ["jill","normal","通常攻撃","格闘 異能 接触","物理命中 物理"],
 ["jill","bleed","状態異常／出血","出血","継続"],
 ["frontMember","normal","通常攻撃","格闘 武器 接触","物理命中 物理"],
 ["hakurato","normal","獣狩りの炎","武器 炎 遠隔","物理命中 物理"],
 ["girl","normal","通常攻撃","武器 遠隔","物理命中 物理"],
 ["carol","drugGun","電子ドラッグ","武器","SS命中 精神"],
 ["carol","trapBomb","トラップボム","武器 遠隔","SS命中 物理"],
 ["carol","tripWire","ワイヤートラップ","武器 遠隔","SS命中 物理"],
 ["workBot","drill","ドリル","武器 接触","物理命中 物理"],
 ["luster","chaosBlade","カオスドライブレード","武器 接触 異能","物理命中 物理"],
 ["luster","flurry","バラバラに引き裂いてやろうか？","武器 接触 異能","物理命中 物理"],
 ["luster","superStrike","超戦士の一撃","武器 異能 遠隔","物理命中 物理 範囲"],
 ["luster","dusk","宵闇の騎士","異能","固定"],
 ["sister","normal","通常攻撃","武器 接触","物理命中 物理"],
 ["sisterDiary","normal","通常攻撃","武器 接触","物理命中 物理"],
 ["sisterDiary","sisterShot","妹弾","異能 遠隔","物理命中 物理"],
 ["sisterDiary","sisterMeteor","妹メテオ","異能 遠隔","物理命中 物理 範囲"],
 ["ushiro","jam","サイキックジャミング","異能","自動命中 領域"],
 ["ushiro","drugGun","ニューロハッカー","武器","SS命中 精神"],
 ["ushiro","tripWire","ワイヤートラップ","武器 遠隔","SS命中 物理"],
 ["apostle","normal","通常攻撃","武器 接触","物理命中 物理"],
 ["roland","normal","格闘攻撃","格闘 接触","物理命中 物理"],
 ["roland","gorilla","神魔滅殺剛理羅拳","格闘 異能 接触","物理命中 物理"],
 ["roland","risk","リスク|SO5","","反動"],
 ["hayato","hayatoFan","違法改造・ガトリング型ブラスター","武器 遠隔","物理命中 物理 範囲"],
 ["hayato","pistol","武器攻撃","武器 遠隔","物理命中 物理"],
 ["hayato","revenge","爆発オチなんてサイテー！|リベンジ","武器 遠隔","物理命中 物理 範囲"],
 ["hayato","recoil","違法改造・ガトリング型ブラスター","","反動","反動"],
 ["nikolaus","giftShot","悪夢の贈り物","武器 遠隔","物理命中 物理"],
 ["nikolaus","sleigh","衰弱の霧","異能","領域"],
 ["snowGolem","snowball","雪投げ","異能 冷気 遠隔","物理命中 物理"],
 ["blackApostle","normal","通常攻撃","武器 接触","物理命中 物理"],
 ["kyle","grenade","手榴弾","武器 遠隔","物理命中 物理 範囲"],
 ["kyle","pistol","武器攻撃","武器 遠隔","物理命中 物理"],
 ["tony","grenade","手榴弾","武器 遠隔","物理命中 物理 範囲"],
 ["tony","pistol","武器攻撃","武器 遠隔","物理命中 物理"],
 ["rain","grenade","手榴弾","武器 遠隔","物理命中 物理 範囲"],
 ["rain","pistol","武器攻撃","武器 遠隔","物理命中 物理"],
 ["seer","blur","手ブレ無補正","異能","SS命中 精神"],
 ["seer","quake","震度６","異能","SS命中 精神 範囲"],
 ["seer","bat20","バット２０回分","異能","SS命中 精神"],
 ["taroman","artBlast","芸術は、爆発だ","異能","SS命中 精神"],
 ["taroman","myth","明日の神話","異能","SS命中 精神 範囲"],
 ["soboro","normal","掠奪の一閃","武器 接触","物理命中 物理"],
 ["soboro","grenade","グレネード","武器 遠隔","物理命中 物理 範囲"],
 ["soboro","stolen","武器攻撃（盗品）","武器 遠隔","物理命中 物理"],
 ["meika","fireShow","炎劇上映","炎 異能 遠隔","物理命中 物理"],
 ["meika","fireSwim","炎泳","炎 異能 遠隔","物理命中 物理"],
 ["meika","puddle","炎幕","炎 異能 遠隔","SS命中 物理","初回"],
 ["meika","puddleEntry","炎幕","炎 異能","領域","着火後"],
 ["meika","burn","＋炎上包囲","炎 異能","継続"],
 ["mina","nervous","神経質（ナーバス）","異能","SS命中 精神 範囲"],
 ["mina","nerveArea","神経圧迫/全区域破壊","異能","SS命中 精神 範囲"],
 ["mina","nerveBreak","神経圧迫/破壊","異能","SS命中 精神"],
 ["mina","immature","未熟","","反動"],
 ["snowGiant","snowFist","剛拳・雪雪崩","格闘 接触","物理命中 物理","打撃"],
 ["snowGiant","avalanche","剛拳・雪雪崩","冷気 遠隔","物理命中 物理 範囲","雪崩"],
 ["snowGiant","snowWorld","スノーワールド","異能 冷気","領域 継続"],
 ["gaston","normal","格闘攻撃","格闘 接触","物理命中 物理"],
 ["gaston","emperor","帝王","","HP消費"],
 ["shunya","inkWave","千絵の海","異能 遠隔","物理命中 物理 範囲"],
 ["shunya","inkOctopus","蛸","異能 遠隔","物理命中 物理"],
 ["shunya","inkBird","鶯","異能 遠隔","物理命中 物理"],
 ["hyaku","inkFire","通常攻撃","異能 炎 遠隔","物理命中 物理"],
 ["suma","tremor","直震","異能 接触","物理命中 物理"],
 ["suma","resonanceTouch","共不震","異能 接触","物理命中 物理"],
 ["suma","foreshock","予震","異能 遠隔","物理命中 物理"],
 ["suma","windCut","震空波","異能 遠隔","物理命中 物理"],
 ["suma","quakeField","爆震地","異能 遠隔","物理命中 物理 範囲"],
 ["suma","erase","オーバーキルは基本","","消滅"],
 ["urushi","urushiScratch","ウルシスクラッチ","異能","物理命中 精神"],
 ["urushi","urushiClaw","ウルシクロウ","異能","物理命中 精神"],
 ["urushi","urushiSpike","ウルシスパイク","異能","物理命中 精神","直撃"],
 ["urushi","urushiSpikeDot","ウルシスパイク","異能","継続","継続"],
 ["goldHam","goldFire","火炎放射","武器 炎 遠隔","物理命中 物理"],
 ["goldHam","pod","ミサイル","武器 遠隔","物理命中 物理 範囲"],
 ["goldHam","awaken","ニュー・ハムセル・デュシャン地区","","起動"],
 ["vishnul","dragonMissile","ミサイル","武器 遠隔","物理命中 物理 範囲"],
 ["vishnul","dragonSpike","未完模倣：垂裳凛然の夜","異能 遠隔","物理命中 物理"],
 ["vishnul","magtoughRain","未完模倣：スーパーカリフラジリスティックエクスピアリドーシャス","武器 遠隔","物理命中 物理 範囲"],
 ["brahmal","dragonMissile","ミサイル","武器 遠隔","物理命中 物理 範囲"],
 ["brahmal","delattante","未完模倣：Delattante","異能 遠隔","物理命中 物理 範囲"],
 ["brahmal","thirdEye","未完模倣：第三者視点","異能","SS命中 精神 範囲"],
 ["vishival","dragonMissile","ミサイル","武器 遠隔","物理命中 物理 範囲"],
 ["vishival","train","未完模倣：電車でＧＯ！","異能 遠隔","物理命中 物理 範囲"],
 ["field","drums","工業地帯・赤ドラム缶","炎","範囲 継続"],
 ["field","dischargeField","放電テリトリー","電気","領域 継続"],
 ["field","calamity","災いの箱","強化","取得"],
 ["field","wall","氷壁・鉄壁","","遮蔽"],
 ["field","pandora","パンドラ","固定","範囲"],
 ["field","omikuji","おみくじ（大凶）","","範囲 自傷"],
 ["field","burn","炎上","炎","継続"],
 ["field","self","暴走による発作・自爆・自壊・過負荷","","自傷"],
 ["field","misfire","暴発・操作・混乱","対象変更","対象変更"]
];
const attackByUnit=new Map(), attackByHeading=new Map();
for(const [unit,kind,title,attribute,rule,label] of attackCatalog){
 const tags=attribute.split(' ').filter(Boolean),checks=rule.split(' ');
 const info={kind,tags,checks,label,ss:checks.includes('SS命中'),mental:checks.includes('精神')};
 if(!attackByUnit.has(unit)){
  attackByUnit.set(unit,new Map());
  attackByHeading.set(unit,new Map());
 }
 attackByUnit.get(unit).set(kind,info);
 const headings=attackByHeading.get(unit);
 for(const key of title.split('|')){
  if(!headings.has(key))headings.set(key,[]);
  headings.get(key).push(info);
 }
}
function attackUnitKey(u){
 return u.weapon&&attackByUnit.has(u.type+'.'+u.weapon)?u.type+'.'+u.weapon:u.type;
}
// 暴発は通常技とは別の異能攻撃。操作・混乱で通常攻撃を持たない
// ユニットが攻撃した場合も、技本来の特殊効果や異能補正は付けない。
const misfireProfile={tags:['異能','遠隔'],ss:false,mental:false};
const forcedMelee={tags:['接触'],ss:false,mental:false};
const forcedRanged={tags:['遠隔'],ss:false,mental:false};
function attackProfile(u,kind,mods){
 if(kind==='strike')return misfireProfile;
 if(kind==='dragonSpike'&&isDragon(u))return attackByUnit.get('vishnul').get(kind);
 if(kind==='counterRod')kind='rod';
 if(kind==='normal'&&u.type==='roland'&&mods?.[0]?.gorillaAim!=null)kind='gorilla';
 const move=attackByUnit.get(attackUnitKey(u))?.get(kind);
 if(!move&&kind==='normal')return meleeReach(u,normalAttackRange(u))?forcedMelee:forcedRanged;
 return move;
}
// ダメージ判定にだけ加算する。射程の変更や実際の間合いで対象属性は変わらない。
function attackRelics(u,kind,mods){
 const tags=attackProfile(u,kind,mods)?.tags;
 if(!tags)return 0;
 let count=0;
 if(tags.includes('接触')&&equipped(u,'melee'))count++;
 if(tags.includes('遠隔')&&equipped(u,'ranged'))count++;
 if(tags.includes('異能')&&equipped(u,'ability'))count++;
 return count*battleStars(u);
}
function appendAttackTags(item,u,title){
 const profiles=title==='カウンター'&&isDragon(u)
  ?[attackProfile(u,'dragonSpike')]:attackByHeading.get(attackUnitKey(u))?.get(title);
 if(!profiles)return;
 for(const {label,tags,checks} of profiles){
  const line=node('span',undefined,'attackTags');
  if(label&&!tags.includes(label)&&!checks.includes(label))line.append(node('span',label,'attackHint'));
  for(const tag of tags)line.append(node('span',tag,'attackType'));
  for(const check of checks)line.append(node('span',check,'attackCheck'));
  item.append(line);
 }
}
