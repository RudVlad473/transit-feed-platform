package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HistoryGapsRecord;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The history reader's answer, contracts/recording-history.schema.json field for field. */
public record ReaderGapsRecord(
        @JsonProperty("history_start") @Nullable Instant historyStart,
        @JsonProperty("recorded_until") @Nullable Instant recordedUntil,
        @JsonProperty("gaps") List<ReaderGapRecord> gaps) {

    /** Refuses an absent list and an absent gap in it, which a copied list cannot hold. */
    public ReaderGapsRecord {
        gaps = List.copyOf(gaps);
    }

    public HistoryGapsRecord toGaps() {
        return new HistoryGapsRecord(
                historyStart, recordedUntil, gaps.stream().map(ReaderGapRecord::toGap).toList());
    }
}
