package dev.transitfeed.console.application.records;

import java.time.Instant;

/** A stretch of the history with no data: from the last data before it to the time data resumes. */
public record RecordingGapRecord(Instant startTime, Instant endTime) {}
