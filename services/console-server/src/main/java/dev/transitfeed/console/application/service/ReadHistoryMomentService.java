package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryMomentPort;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;

public final class ReadHistoryMomentService implements ReadHistoryMomentPort {

    private final FetchHistoryMomentPort fetchHistoryMoment;

    public ReadHistoryMomentService(FetchHistoryMomentPort fetchHistoryMoment) {
        this.fetchHistoryMoment = fetchHistoryMoment;
    }

    @Override
    public HistoryMomentRecord read(Instant at) {
        return fetchHistoryMoment.fetch(at);
    }
}
