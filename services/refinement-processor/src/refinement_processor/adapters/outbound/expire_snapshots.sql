-- noqa: disable=all
-- Never retain_last => 1: with only the newest snapshot left, a streaming batch replayed after a
-- restart no longer finds its own earlier commit in the table, and is appended a second time
-- (RESEARCH Pitfall 1: 75,000 rows for 73,000 distinct). 100 snapshots reach back past any restart.
CALL lake.system.expire_snapshots(
    table => :table,
    older_than => current_timestamp(),
    retain_last => 100
)
