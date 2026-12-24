package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.PositionReportRecord;
import java.time.Duration;
import java.util.List;

/** One generated case: a retention of at least the window, and the reports added to the buffer in order. */
public record BufferCaseRecord(Duration retention, List<PositionReportRecord> reports) {}
