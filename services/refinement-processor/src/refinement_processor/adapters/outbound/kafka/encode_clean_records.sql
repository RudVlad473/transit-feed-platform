-- Only event_time of the raw record is named, so a field a newer schema adds is carried over.
WITH decoded AS (
    SELECT
        key,
        time_ms,
        from_avro(payload, :raw_schema) AS record
    FROM {kept}
),

trimmed AS (
    SELECT
        key,
        time_ms,
        -- Alone in its STRUCT: sqlfluff 4.6.0 cannot parse EXCEPT beside another argument.
        STRUCT(record.* EXCEPT(event_time)) AS unchanged  -- EXCEPT read as function -- noqa: CP03
    FROM decoded
)

SELECT
    key,
    concat(
        :header,
        to_avro(
            STRUCT(
                unchanged.*,
                timestamp_millis(time_ms) AS event_time,
                :rule_version AS rule_version
            ),
            :clean_schema
        )
    ) AS value
FROM trimmed
