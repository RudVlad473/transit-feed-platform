package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.application.records.StageAgeReadingRecord;

/** What a driving adapter asks for: take on the instants of one live report so its ages are observed. */
public interface ObserveStageAgePort {

    void observe(StageAgeReadingRecord reading);
}
