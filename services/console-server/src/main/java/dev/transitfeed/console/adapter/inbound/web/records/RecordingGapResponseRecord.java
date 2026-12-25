package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.RecordingGapRecord;
import java.time.Instant;

/** One gap of the answer. */
public record RecordingGapResponseRecord(
        @JsonProperty("start_time") Instant startTime, @JsonProperty("end_time") Instant endTime) {

    public static RecordingGapResponseRecord from(RecordingGapRecord gap) {
        return new RecordingGapResponseRecord(gap.startTime(), gap.endTime());
    }
}
