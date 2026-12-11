package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.port.outbound.RecordStageAgePort;
import dev.transitfeed.console.application.records.StageAgeReadingRecord;

/** Observes the stage ages of one live report: it hands the reading to the port that keeps the ages. */
public final class ObserveStageAgeService implements ObserveStageAgePort {

    private final RecordStageAgePort record;

    public ObserveStageAgeService(RecordStageAgePort record) {
        this.record = record;
    }

    @Override
    public void observe(StageAgeReadingRecord reading) {
        record.record(reading);
    }
}
