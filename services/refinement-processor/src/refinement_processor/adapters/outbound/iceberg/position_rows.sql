-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- The positions of one window of Ingest times, in the column order of PositionRow. The bound on
-- appended_time prunes partitions; there is no upper one, since a stopped processor appends rows
-- hours after they were ingested (06-RESEARCH.md, Pitfall 2).
SELECT
    operator_id,
    vehicle_number,
    mode,
    epoch_ms(event_time),
    epoch_ms(ingest_time),
    latitude,
    longitude
FROM lake.history.positions
WHERE
    appended_time >= $appended_from
    AND ingest_time >= $ingest_from
    AND ingest_time <= $ingest_to
-- One Vehicle's rows together, in the order they arrived. The offset alone is not that order: a
-- topic created again starts its offsets over.
ORDER BY operator_id, vehicle_number, appended_time, kafka_offset
