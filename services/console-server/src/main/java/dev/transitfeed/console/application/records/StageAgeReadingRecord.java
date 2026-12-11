package dev.transitfeed.console.application.records;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * The three instants of one live report from which its age at each stage is read. The broker
 * append time is present only when the broker stamped the record on append; a producer's send time
 * or a missing stamp is not one.
 */
public record StageAgeReadingRecord(Instant eventTime, Instant ingestTime, @Nullable Instant brokerAppendTime) {}
