package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.outbound.PublishPositionPort;
import dev.transitfeed.console.application.port.outbound.RememberPositionPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;

/** Delivers one Position report: a history report is remembered, a live one is published. */
public final class HandlePositionReportService implements HandlePositionReportPort {

    private final RememberPositionPort remember;
    private final PublishPositionPort publish;

    public HandlePositionReportService(RememberPositionPort remember, PublishPositionPort publish) {
        this.remember = remember;
        this.publish = publish;
    }

    @Override
    public void handle(PositionReportRecord report, OriginEnum origin) {
        switch (origin) {
            case HISTORY -> remember.remember(report);
            case LIVE -> publish.publish(report);
        }
    }
}
