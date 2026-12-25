-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- The halts at a moment T: those running at T and those that ended in the trail before it, each
-- placed at its arrival. They are paired here, not in Python: the stop events of the look-back
-- (60 minutes) never become Python objects (C-046).
--
-- The rule is that of console-server's live classes: StopEventMapper reads an Arrival only with a
-- place; HandleStopEventService sets back an Event time too far ahead of its Ingest time; and
-- HaltedVehiclesBuffer lets a stop event count only when it is newer than every one of its Vehicle
-- that arrived before it, begins a halt at an Arrival and ends it at the Departure that follows.
WITH
events AS (
    SELECT
        event_type,
        operator_id,
        vehicle_number,
        mode,
        latitude,
        longitude,
        appended_time,
        kafka_offset,
        least(epoch_ms(event_time), epoch_ms(ingest_time) + $max_event_ahead_ms) AS time_ms
    FROM lake.history.stop_events
    -- As in position_rows.sql, the bound on appended_time prunes partitions and there is no upper one.
    WHERE
        appended_time >= $appended_from
        AND ingest_time >= $ingest_from
        AND ingest_time <= $ingest_to
        AND event_type IN ('ARS', 'DEP')
        -- least() passes over a null, which would count an event with no time as ahead.
        AND event_time IS NOT NULL
        -- NaN and infinity are no place either, and are no JSON number.
        AND (event_type = 'DEP' OR (isfinite(latitude) AND isfinite(longitude)))
),

accepted AS (
    SELECT *
    FROM events
    -- In the order a Vehicle's stop events arrived: the offset alone is not that order, a topic
    -- created again starts its offsets over.
    QUALIFY coalesce(
        time_ms > max(time_ms) OVER (
            PARTITION BY operator_id, vehicle_number
            ORDER BY appended_time, kafka_offset
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
        ),
        TRUE
    )
),

followed AS (
    SELECT
        event_type,
        operator_id,
        vehicle_number,
        mode,
        time_ms,
        latitude,
        longitude,
        lead(event_type) OVER vehicle AS next_type,
        lead(time_ms) OVER vehicle AS next_time_ms,
        lead(mode) OVER vehicle AS next_mode
    FROM accepted
    WHERE time_ms <= $at_ms
    WINDOW vehicle AS (PARTITION BY operator_id, vehicle_number ORDER BY time_ms)
)

-- An Arrival followed by nothing is a halt that is running; by a Departure, one that ended; by
-- another Arrival, one that was replaced. An ended halt has its Departure's mode, as live.
SELECT
    operator_id,
    vehicle_number,
    coalesce(next_mode, mode),
    time_ms,
    next_time_ms,
    latitude,
    longitude
FROM followed
WHERE
    event_type = 'ARS'
    AND (next_type IS NULL OR (next_type = 'DEP' AND next_time_ms >= $ended_from_ms))
ORDER BY operator_id, vehicle_number, time_ms
