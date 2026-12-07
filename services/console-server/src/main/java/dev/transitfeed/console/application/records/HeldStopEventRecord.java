package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.StopEventRecord;

/** What is held of one Vehicle: its newest stop event, and the newest time anything was heard from it. */
public record HeldStopEventRecord(StopEventRecord newest, long lastHeardMillis) {}
