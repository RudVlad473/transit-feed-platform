package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HistoryGapsRecord;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The answer of contracts/recording-history.schema.json, field for field. */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record HistoryGapsResponseRecord(
        @JsonProperty("history_start") @Nullable Instant historyStart,
        @JsonProperty("recorded_until") @Nullable Instant recordedUntil,
        @JsonProperty("gaps") List<RecordingGapResponseRecord> gaps) {

    public static HistoryGapsResponseRecord from(HistoryGapsRecord history) {
        return new HistoryGapsResponseRecord(
                history.historyStart(),
                history.recordedUntil(),
                history.gaps().stream().map(RecordingGapResponseRecord::from).toList());
    }
}
