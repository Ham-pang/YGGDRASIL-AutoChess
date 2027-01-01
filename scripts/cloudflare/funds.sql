/* Count payments once per action, regardless of team size. Older records lack funds. */
WITH actions AS (
  SELECT payload->>'version' AS version, payload->>'level' AS level, 0 AS side,
         sum(CASE WHEN payload->>'kind'='allocate' AND payload->>'delta'>0 THEN payload->>'delta' ELSE 0 END) AS allocated,
         sum(CASE WHEN payload->>'kind'='allocate' AND payload->>'delta'<0 THEN -(payload->>'delta') ELSE 0 END) AS withdrawn,
         sum(CASE WHEN payload->>'kind' IN ('buy','hire','treat','boost','eventEnd') THEN coalesce(payload->>'cost',0) ELSE 0 END) AS budget_spent
  FROM plays
  WHERE payload->>'funds' IS NOT NULL AND payload->>'kind' IN ('allocate','buy','hire','treat','boost','eventEnd')
  GROUP BY version,level
), battles AS (
  SELECT id,payload,payload->>'version' AS version,payload->>'level' AS level
  FROM plays WHERE payload->>'kind'='battle' AND json_type(payload,'$.members[0].hpBurstRd')='integer'
), fighters AS (
  SELECT b.id AS battle_id,m.value AS u FROM battles b, json_each(b.payload,'$.members') m
  UNION ALL
  SELECT b.id AS battle_id,m.value AS u FROM battles b, json_each(b.payload,'$.reinforcements') m
), costs AS (
  SELECT battle_id,u->>'side' AS side,sum(u->>'hpBurstRd') AS hp,sum(u->>'ppBurstRd') AS pp,
         sum(u->>'reviveBurstRd') AS revive,sum(u->>'earnedRd') AS earned,
         sum(coalesce(u->>'burstDebt',0)) AS borrowed,
         sum(coalesce((u->>'haloFunds')-(u->>'haloFundsEnd'),0)) AS exclusive
  FROM fighters WHERE u->>'side' IN (0,1)
  GROUP BY battle_id,side
), totals AS (
  SELECT version,level,side,count(*) AS battles,
         sum(json_extract(payload,'$.openingFunds['||side||']')) AS opening,
         sum(earned) AS earned,sum(hp) AS hp,sum(pp) AS pp,sum(revive) AS revive,
         sum(exclusive) AS halo_used,sum(borrowed) AS borrowed,
         sum(json_extract(payload,'$.closingFunds['||side||']')) AS closing
  FROM costs JOIN battles ON id=battle_id GROUP BY version,level,side
)
SELECT version,level,CASE side WHEN 0 THEN 'blue' ELSE 'red' END AS team,
       allocated,withdrawn,budget_spent,coalesce(battles,0) AS battles,
       opening,earned,hp,pp,revive,halo_used,borrowed,closing
FROM totals FULL JOIN actions USING(version,level,side)
ORDER BY version,level,team;
