-- The fields are listed one by one because sqlfluff 4.6.0 cannot parse STRUCT(* EXCEPT (...)).
-- An integration test compares a whole Clean record, so a field left out of this list fails it.
WITH decoded AS (
    SELECT
        key,
        time_ms,
        from_avro(payload, :raw_schema) AS record
    FROM {kept}
),

fields AS (
    SELECT
        key AS kafka_key,
        time_ms,
        record.*
    FROM decoded
)

SELECT
    kafka_key AS key,
    concat(
        :header,
        to_avro(
            STRUCT(
                operator_id,
                vehicle_number,
                operating_contractor_id,
                mode,
                route_id,
                designation,
                direction,
                headsign,
                operating_day,
                start_time,
                stop_id,
                timestamp_millis(time_ms) AS event_time,
                ingest_time,
                latitude,
                longitude,
                heading_degrees,
                speed_ms,
                delay_seconds,
                :rule_version AS rule_version
            ),
            :clean_schema
        )
    ) AS value
FROM fields
