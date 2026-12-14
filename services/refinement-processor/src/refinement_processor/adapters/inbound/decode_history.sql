-- Confluent's header is 5 bytes, so the payload starts at byte 6.
WITH framed_records AS (
    SELECT
        value,
        partition,
        offset,
        timestamp,
        -- The record's own header or null, never a value the processor infers. The last one wins.
        try_element_at(
            filter(headers, header -> header.key = 'feed_source'), -1
        ).value AS feed_source,
        (
            value IS NOT NULL
            AND length(value) > 5
            AND substring(value, 1, 5) = :header
        ) AS framed,
        from_avro(
            substring(value, 6), :raw_schema, map('mode', 'PERMISSIVE')
        ) AS record
    FROM {frame}
),

readable_records AS (
    SELECT
        value,
        partition,
        offset,
        timestamp,
        feed_source,
        -- PERMISSIVE turns bytes it cannot read into a record of nulls, so a record was read
        -- only when its required Event time is there.
        if(framed AND record.event_time IS NOT NULL, record, NULL) AS record
    FROM framed_records
)

SELECT
    record.*, -- the value schema's fields, which only the registry names -- noqa: AM04
    cast(feed_source AS STRING) AS feed_source,
    :topic_id AS kafka_topic_id,
    partition AS kafka_partition,
    offset AS kafka_offset,
    timestamp AS appended_time,
    if(record IS NULL, value, NULL) AS undecoded_value
FROM readable_records
