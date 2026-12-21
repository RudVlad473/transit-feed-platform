-- The history's namespace and tables: each table holds the fields of its topic's value schema, in
-- the schema's order, then the archive's own columns. A table that exists is left as it is.
CREATE SCHEMA IF NOT EXISTS lake.history;

-- Partitioned by the append time, which is never null and follows the offsets.
CREATE TABLE IF NOT EXISTS lake.history.positions (
    operator_id STRING,
    vehicle_number STRING,
    operating_contractor_id INT,
    mode STRING,
    route_id STRING,
    designation STRING,
    direction INT,
    headsign STRING,
    operating_day DATE,
    start_time STRING,
    stop_id STRING,
    event_time TIMESTAMP,
    ingest_time TIMESTAMP,
    latitude DOUBLE,
    longitude DOUBLE,
    heading_degrees INT,
    speed_ms DOUBLE,
    delay_seconds INT,
    feed_source STRING,
    kafka_topic_id STRING,
    kafka_partition INT,
    kafka_offset BIGINT,
    appended_time TIMESTAMP,
    undecoded_value BINARY
) USING ICEBERG
PARTITIONED BY (days(appended_time)) -- Iceberg's transform, not the keyword -- noqa: CP01,LT01
TBLPROPERTIES (
    'write.metadata.delete-after-commit.enabled' = 'true', -- Iceberg's name -- noqa: RF05
    'write.metadata.previous-versions-max' = '100' -- Iceberg's name -- noqa: RF05
);

CREATE TABLE IF NOT EXISTS lake.history.stop_events (
    event_type STRING,
    operator_id STRING,
    vehicle_number STRING,
    operating_contractor_id INT,
    mode STRING,
    route_id STRING,
    designation STRING,
    direction INT,
    headsign STRING,
    operating_day DATE,
    start_time STRING,
    stop_id STRING,
    event_time TIMESTAMP,
    ingest_time TIMESTAMP,
    scheduled_time TIMESTAMP,
    delay_seconds INT,
    latitude DOUBLE,
    longitude DOUBLE,
    feed_source STRING,
    kafka_topic_id STRING,
    kafka_partition INT,
    kafka_offset BIGINT,
    appended_time TIMESTAMP,
    undecoded_value BINARY
) USING ICEBERG
PARTITIONED BY (days(appended_time)) -- Iceberg's transform, not the keyword -- noqa: CP01,LT01
TBLPROPERTIES (
    'write.metadata.delete-after-commit.enabled' = 'true', -- Iceberg's name -- noqa: RF05
    'write.metadata.previous-versions-max' = '100' -- Iceberg's name -- noqa: RF05
);
