package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.outbound.PublishPositionPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;

/** Delivers one Position report: it is kept for the next viewer's backlog, and sent on when it is live. */
public final class HandlePositionReportService implements HandlePositionReportPort {

    private final StreamBacklogBuffer backlog;
    private final PublishPositionPort publish;

    public HandlePositionReportService(StreamBacklogBuffer backlog, PublishPositionPort publish) {
        this.backlog = backlog;
        this.publish = publish;
    }

    @Override
    public void handle(PositionReportRecord report, OriginEnum origin) {
        switch (origin) {
            case HISTORY -> backlog.keep(report);
            case LIVE -> backlog.keepThen(report, () -> publish.publish(report));
        }
    }
}
