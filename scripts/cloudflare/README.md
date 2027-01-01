# Cloudflareの戦績集計

## 集計を見る

ゲームのフォルダで次のコマンドを実行する。WranglerでCloudflareにログインした管理者が利用できる。

```powershell
node scripts/cloudflare/admin.cjs stats stage
node scripts/cloudflare/admin.cjs stats unit
node scripts/cloudflare/admin.cjs stats relic
node scripts/cloudflare/admin.cjs stats funds
```

| 集計 | 見方 |
| --- | --- |
| stage | バージョン・ステージ別の戦闘数、勝利数、到達して戦ったラン数、クリア数。クリアは最終ステージでのみ計上する。 |
| unit | バージョン・ステージ・自軍ユニット別の出撃戦闘数と勝利数、出撃人数と生存人数、平均ダメージ（敵・味方・自傷）と回復量。同じ★１ユニット2人は1戦2人。 |
| relic | バージョン・レリック別の陳列回数、購入回数、支払った合計Rd。退店まで記録されたショップを対象とする。 |
| funds | バージョン・ステージ・陣営別の予算と軍資の集計。青がプレイヤー側。金額はすべて合計Rd。 |

`allocated` は軍資への配分、`withdrawn` は予算への引き上げ、`budget_spent` は購入・雇用・治療・編成時の回復・イベントの支払い。操作したステージで数える。軍資を移しただけでは支出に含めない。

`battles` は内訳を記録した戦闘数。敗北・引き分けも各1戦とする。`opening` と `closing` は開戦時と精算前の軍資、`earned` は戦闘中の獲得。HP回復・PP回復・復活の消費額（`hp`、`pp`、`revive`）に専用軍資（`halo_used`）と借入（`borrowed`）を含む。旧版の未記録分は集計対象外。個別の消費者は出力したJSONの `members` と `reinforcements` で確認できる。

ユニット集計の `unit_stats` では、内訳がある延べ出撃人数が `classified`。この人数を分母に `damage`（敵）、`friendly_damage`（本人以外の味方）、`self_damage`（自傷）の平均を計算する。内訳のない旧戦績は `legacy_damage` にだけ元のダメージ平均を表示する。集計対象がない列は NULL。出撃・勝敗・生存・回復は新旧両方が対象。

CloudflareダッシュボードのD1で `ygg-autochess-stats` を開いても確認できる。例えばコンソールで次を実行するとステージ別に勝率を確認できる。

```sql
SELECT version, level, battles, wins, round(100.0*wins/battles,1) AS win_pct
FROM stage_stats ORDER BY version, level;
```

## ゲーム内で詳しく見る

```powershell
node scripts/cloudflare/admin.cjs export "$HOME/Downloads/ygg-plays-$(Get-Date -Format yyyyMMdd-HHmmss).json"
```

ゲームで「戦績」から「ファイルを合算」を押し、出力したファイルを選ぶ。ルート候補、出撃、生存、与ダメージ、陳列、購入、雇用、退店、イベントを[ランごとに確認](../BATTLE-DATA.md)できる。端末の戦績も合算され、同じ記録IDは1回だけ数える。クラウドの分だけ見たいときは、端末の戦績がない別ブラウザかプライベートウィンドウで読み込む。

全件出力は開始時の連番までを200件ずつ読み取る。保存先に既にあるファイルは上書きしない。**戦績の出力ファイルはゲームの公開フォルダに置かない。**

## 解析後のデータ整理

解析結果を保存したら、管理者が解析済みの記録だけを Cloudflare D1 の `plays` から削除する。`stats` と `export` は読み取り専用。

1. 解析に使った記録の ID（`runs[].entries[].id`）を重複なく取り出し、D1 の `plays.id` と照合する。
2. 一致した件数を確認し、同じ ID 集合を指定して削除する。解析後に届いた同じランの続きも残すため、ラン ID や通し番号だけで一括削除しない。
3. 対象 ID の残件がゼロで、未解析の記録が残っていることを確認する。ステージ・ユニット・レリックの集計は残った記録から算出される。

## 管理と再デプロイ

通常の集計に再デプロイは不要。別の端末から管理するときは Node.js 24 と pnpm を用意し、次を実行する。ブラウザで当該アカウントのログインを許可する。認証情報をゲームに書き込まない。

```powershell
pnpm --dir scripts/cloudflare install --frozen-lockfile --ignore-scripts
pnpm --dir scripts/cloudflare exec wrangler login --scopes account:read user:read workers_scripts:write d1:write
```

- 受信先は `https://ygg-autochess-stats.ygg-autochess.workers.dev/v1/plays`。送信元は `https://ham-pang.github.io`。公開APIはPOSTとブラウザの事前確認だけを受け付ける。管理用の読み取りはWranglerが行う。
- [受信処理](worker.mjs)と[共通の記録形式](../../assets/ui/history-format.js)を変更したら、プレイヤーの端末にある旧バージョンとの互換性を確認する。Playwrightを利用できる環境で `node scripts/cloudflare/test.cjs` を実行し、ローカルで送信許可、再送、重複、読み込み、集計を検証できる。
- 受信処理だけを更新するときは `node scripts/cloudflare/admin.cjs deploy-worker` を使う。D1のテーブルやビューは変更しない。
- スキーマも更新するときは `node scripts/cloudflare/admin.cjs deploy` を使う。既存の同名D1を参照し、[SQL](schema.sql)で未作成の表とビューを作ってWorkerを更新する。ダメージ内訳を反映するため、集計用ビュー `unit_stats` だけを再作成する。保存済みの戦績は書き換えない。ゲーム本体の公開は別手順。
- 通信は1回24件・192 KiBまで。同じIDの再送は無視する。送信元の制限と送信頻度の制限は悪用を抑えるためのもの。プレイヤー本人や記録の正しさを保証する仕組みはない。極端な記録は検証してから分析する。
- 集計や出力は保存数に応じて読み取りを消費する。無料枠の上限は [Workers](https://developers.cloudflare.com/workers/platform/pricing/)、[D1の料金](https://developers.cloudflare.com/d1/platform/pricing/)、[D1の制限](https://developers.cloudflare.com/d1/platform/limits/)を参照。
