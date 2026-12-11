-- Confluent's header is 5 bytes, so the payload starts at byte 6.
WITH framed_records AS (
    SELECT
        key,
        partition,
        offset,
        substring(value, 6) AS payload,
        (
            value IS NOT NULL
            AND length(value) > 5
            AND substring(value, 1, 5) = :header
        ) AS framed,
        -- PERMISSIVE: a bad payload becomes a record of nulls instead of failing the query.
        from_avro(
            substring(value, 6), :raw_schema, map('mode', 'PERMISSIVE')
        ) AS record
    FROM {frame}
)

SELECT
    key,
    partition,
    offset,
    payload,
    (
        key IS NOT NULL AND framed AND record.event_time IS NOT NULL
    ) AS decodable,
    unix_millis(record.event_time) AS event_ms,
    unix_millis(record.ingest_time) AS ingest_ms,
    record.latitude,
    record.longitude
FROM framed_records
