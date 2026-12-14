-- Confluent's header is 5 bytes, so the payload starts at byte 6.
WITH framed_records AS (
    SELECT
        partition,
        offset,
        timestamp,
        -- The record's own header or null; the last one wins, as Kafka's clients read it.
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
        partition,
        offset,
        timestamp,
        feed_source,
        if(framed, record, NULL) AS record
    FROM framed_records
)

SELECT
    record.*, -- the value schema's fields, which only the registry names -- noqa: AM04
    cast(feed_source AS STRING) AS feed_source,
    :topic_id AS kafka_topic_id,
    partition AS kafka_partition,
    offset AS kafka_offset,
    timestamp AS appended_time,
    cast(NULL AS BINARY) AS undecoded_value
FROM readable_records
