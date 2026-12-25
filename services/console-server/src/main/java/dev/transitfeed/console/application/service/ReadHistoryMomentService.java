package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryMomentPort;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;

/**
 * A moment the backlog buffer covers is answered from it, and every other one is fetched from the
 * history: one boundary, the buffer's coverage rule (ADR-tech-0023).
 */
public final class ReadHistoryMomentService implements ReadHistoryMomentPort {

    private final StreamBacklogBuffer backlog;
    private final FetchHistoryMomentPort fetchHistoryMoment;

    public ReadHistoryMomentService(StreamBacklogBuffer backlog, FetchHistoryMomentPort fetchHistoryMoment) {
        this.backlog = backlog;
        this.fetchHistoryMoment = fetchHistoryMoment;
    }

    @Override
    public HistoryMomentRecord read(Instant at) {
        return backlog.momentAt(at).orElseGet(() -> fetchHistoryMoment.fetch(at));
    }
}
