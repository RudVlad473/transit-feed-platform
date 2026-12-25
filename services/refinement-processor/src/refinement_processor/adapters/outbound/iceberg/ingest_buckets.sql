-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- The buckets of Ingest time of the positions appended since a time: the first and last Ingest
-- time in each, and the newest append time of its rows. The bound on appended_time prunes
-- partitions and files, so a later scan reads little. A record that was no readable frame has no
-- Ingest time and is in no bucket.
SELECT
    epoch_ms(ingest_time) // $bucket_ms * $bucket_ms AS bucket_start_ms,
    min(epoch_ms(ingest_time)),
    max(epoch_ms(ingest_time)),
    max(epoch_ms(appended_time))
FROM lake.history.positions
WHERE
    appended_time >= $appended_from
    AND ingest_time IS NOT NULL
GROUP BY bucket_start_ms
