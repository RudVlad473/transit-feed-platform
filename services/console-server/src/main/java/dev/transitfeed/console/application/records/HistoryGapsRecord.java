package dev.transitfeed.console.application.records;

import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Where the history starts, the newest moment that can be asked for and where data is missing between.
 * The two moments are null when nothing is recorded.
 */
public record HistoryGapsRecord(
        @Nullable Instant historyStart, @Nullable Instant recordedUntil, List<RecordingGapRecord> gaps) {

    /** The same history with a newest moment no older than the given one. */
    public HistoryGapsRecord reachingAtLeast(Instant newest) {
        if (recordedUntil != null && !recordedUntil.isBefore(newest)) {
            return this;
        }
        return new HistoryGapsRecord(historyStart, newest, gaps);
    }
}
