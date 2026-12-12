package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.port.outbound.RecordStageAgePort;
import dev.transitfeed.console.application.records.StageAgeReadingRecord;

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
