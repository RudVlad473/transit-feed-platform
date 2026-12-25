package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.RecordingGapRecord;
import java.time.Instant;
import java.util.Objects;

/** One gap of the reader's answer. */
public record ReaderGapRecord(
        @JsonProperty("start_time") Instant startTime, @JsonProperty("end_time") Instant endTime) {

    public ReaderGapRecord {
        Objects.requireNonNull(startTime, "start_time");
        Objects.requireNonNull(endTime, "end_time");
    }

    public RecordingGapRecord toGap() {
        return new RecordingGapRecord(startTime, endTime);
    }
}
