package dev.transitfeed.console.application.records;

/**
 * One kept position; both times are epoch milliseconds. {@code ingestTimeMillis} is the Ingest time of
 * the report the position came from. The history reader's answer has no Ingest time per point, so a
 * point read from it carries its Vehicle's.
 */
public record TrailPointRecord(long timeMillis, double latitude, double longitude, long ingestTimeMillis) {}
