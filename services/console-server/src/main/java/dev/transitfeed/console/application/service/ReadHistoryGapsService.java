package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.ReadHistoryGapsPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryGapsPort;
import dev.transitfeed.console.application.records.HistoryGapsRecord;

/**
 * The history's bounds and gaps as recorded, except that the newest moment is the backlog buffer's when
 * the buffer is ahead: the recorded history trails the live feed, and while the buffer replays, the
 * buffer is the one behind.
 */
public final class ReadHistoryGapsService implements ReadHistoryGapsPort {

    private final StreamBacklogBuffer backlog;
    private final FetchHistoryGapsPort fetchHistoryGaps;

    public ReadHistoryGapsService(StreamBacklogBuffer backlog, FetchHistoryGapsPort fetchHistoryGaps) {
        this.backlog = backlog;
        this.fetchHistoryGaps = fetchHistoryGaps;
    }

    @Override
    public HistoryGapsRecord read() {
        HistoryGapsRecord recorded = fetchHistoryGaps.fetch();
        return backlog.newestEventTime().map(recorded::reachingAtLeast).orElse(recorded);
    }
}
