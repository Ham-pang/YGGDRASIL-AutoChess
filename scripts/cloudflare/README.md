# Cloudflareの戦績集計

## 集計を見る

ゲームのフォルダで次のコマンドを実行する。WranglerでCloudflareにログインした管理者が利用できる。

```powershell
node scripts/cloudflare/admin.cjs stats stage
node scripts/cloudflare/admin.cjs stats unit
node scripts/cloudflare/admin.cjs stats relic
```

| 集計 | 見方 |
| --- | --- |
| stage | バージョン・ステージ別の戦闘数、勝利数、到達して戦ったラン数、クリア数。クリアは最終ステージでのみ計上する。 |
| unit | バージョン・ステージ・自軍ユニット別の出撃戦闘数と勝利数、出撃人数と生存人数、平均与ダメージ・回復量。同じ汎用2人は1戦2人。 |
| relic | バージョン・レリック別の陳列回数、購入回数、支払った合計Rd。退店まで記録されたショップを対象とする。 |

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

## 管理と再デプロイ

通常の集計に再デプロイは不要。別の端末から管理するときは Node.js 24 と pnpm を用意し、次を実行する。ブラウザで当該アカウントのログインを許可する。認証情報をゲームに書き込まない。

```powershell
pnpm --dir scripts/cloudflare install --frozen-lockfile --ignore-scripts
pnpm --dir scripts/cloudflare exec wrangler login --scopes account:read user:read workers_scripts:write d1:write
```

- 受信先は `https://ygg-autochess-stats.ygg-autochess.workers.dev/v1/plays`。送信元は `https://ham-pang.github.io`。公開APIはPOSTとブラウザの事前確認だけを受け付ける。管理用の読み取りはWranglerが行う。
- [受信処理](worker.mjs)と[共通の記録形式](../../assets/ui/history-format.js)を変更したら、プレイヤーの端末にある旧バージョンとの互換性を確認する。Playwrightを利用できる環境で `node scripts/cloudflare/test.cjs` を実行し、ローカルで送信許可、再送、重複、読み込み、集計を検証できる。
- 更新には `node scripts/cloudflare/admin.cjs deploy` を使う。既存の同名D1を参照し、[SQL](schema.sql)で未作成の表とビューを作ってWorkerを更新する。既存の表やビューは上書きしない。集計定義の変更には別途マイグレーションを行う。ゲーム本体の公開は別手順。
- 通信は1回24件・192 KiBまで。同じIDの再送は無視する。送信元の制限と送信頻度の制限は悪用を抑えるためのもの。プレイヤー本人や記録の正しさを保証する仕組みはない。極端な記録は検証してから分析する。
- データは自動削除しない。定期的にD1の使用量を確認して書き出しを保管する。集計や出力は保存数に応じて読み取りを消費する。無料枠の上限は [Workers](https://developers.cloudflare.com/workers/platform/pricing/)、[D1の料金](https://developers.cloudflare.com/d1/platform/pricing/)、[D1の制限](https://developers.cloudflare.com/d1/platform/limits/)を参照。
