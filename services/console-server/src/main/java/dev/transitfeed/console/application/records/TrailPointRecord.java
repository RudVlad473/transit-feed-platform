package dev.transitfeed.console.application.records;

/** One kept position; {@code timeMillis} is epoch milliseconds. */
public record TrailPointRecord(long timeMillis, double latitude, double longitude) {}
