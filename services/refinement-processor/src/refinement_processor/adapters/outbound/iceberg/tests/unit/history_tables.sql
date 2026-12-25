-- noqa: disable=all
-- DuckDB's dialect: sqlfluff here is set to Spark's and cannot parse it.
-- The history's tables as the reader's queries read them, with those of their columns only, in an
-- in-memory database attached under the catalog's name.
ATTACH ':memory:' AS lake;
CREATE SCHEMA lake.history;
CREATE TABLE lake.history.stop_events (
    event_type VARCHAR,
    operator_id VARCHAR,
    vehicle_number VARCHAR,
    mode VARCHAR,
    event_time TIMESTAMPTZ,
    ingest_time TIMESTAMPTZ,
    latitude DOUBLE,
    longitude DOUBLE,
    kafka_offset BIGINT,
    appended_time TIMESTAMPTZ
);
CREATE TABLE lake.history.positions (
    operator_id VARCHAR,
    vehicle_number VARCHAR,
    mode VARCHAR,
    event_time TIMESTAMPTZ,
    ingest_time TIMESTAMPTZ,
    latitude DOUBLE,
    longitude DOUBLE,
    kafka_offset BIGINT,
    appended_time TIMESTAMPTZ
);
