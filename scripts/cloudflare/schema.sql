-- One idempotent insert per observed action. No session, player or network identifiers.
CREATE TABLE IF NOT EXISTS plays (
  n INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL CHECK(json_valid(payload))
);

CREATE VIEW IF NOT EXISTS stage_stats AS
SELECT payload->>'version' AS version, payload->>'level' AS level,
       count(*) AS battles, sum(payload->>'result' = 'win') AS wins,
       count(DISTINCT payload->>'runId') AS runs,
       count(DISTINCT CASE WHEN payload->>'ending' = 'clear' THEN payload->>'runId' END) AS clears
FROM plays WHERE payload->>'kind' = 'battle'
GROUP BY version, level;

-- Refresh the derived view only. Older rows have no breakdown and retain their original total.
DROP VIEW IF EXISTS unit_stats;
CREATE VIEW unit_stats AS
SELECT payload->>'version' AS version, payload->>'level' AS level, m.value->>'key' AS unit,
       count(DISTINCT plays.id) AS battles,
       count(DISTINCT CASE WHEN payload->>'result' = 'win' THEN plays.id END) AS wins,
       count(*) AS deployed, sum(m.value->>'hpEnd' > 0) AS survived,
       round(avg(m.value->>'damage') FILTER (WHERE m.value->>'friendlyDamage' IS NOT NULL),1) AS damage,
       round(avg(m.value->>'healing'),1) AS healing,
       count(m.value->>'friendlyDamage') AS classified,
       round(avg(m.value->>'friendlyDamage'),1) AS friendly_damage,
       round(avg(m.value->>'selfDamage'),1) AS self_damage,
       round(avg(m.value->>'damage') FILTER (WHERE m.value->>'friendlyDamage' IS NULL),1) AS legacy_damage
FROM plays, json_each(payload,'$.members') m
WHERE payload->>'kind' = 'battle' AND m.value->>'side' = 0
GROUP BY version, level, unit;

-- Match the in-game summary. Do not treat an unfinished visit as passing on the offers.
CREATE VIEW IF NOT EXISTS relic_stats AS
WITH visits AS (
  SELECT payload FROM plays
  WHERE payload->>'kind' IN ('shop','buy') AND payload->>'afterBattle' IN
    (SELECT payload->>'afterBattle' FROM plays WHERE payload->>'kind' = 'leave')
), listings AS (
  SELECT payload->>'version' AS version, stock.value AS relic, 1 AS listed, 0 AS bought, 0 AS cost
  FROM visits, json_each(payload,'$.stock') stock WHERE payload->>'kind' = 'shop'
  UNION ALL
  SELECT payload->>'version', payload->>'relic', 0, 1, payload->>'cost'
  FROM visits WHERE payload->>'kind' = 'buy'
)
SELECT version, relic, sum(listed) AS offers, sum(bought) AS purchases, sum(cost) AS spent
FROM listings GROUP BY version, relic;
