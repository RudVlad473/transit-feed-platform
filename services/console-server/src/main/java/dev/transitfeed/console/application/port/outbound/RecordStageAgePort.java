package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.application.records.StageAgeReadingRecord;

/** What a use case needs from outside to keep the ages at which one live report reached each stage. */
public interface RecordStageAgePort {

    void record(StageAgeReadingRecord reading);
}
