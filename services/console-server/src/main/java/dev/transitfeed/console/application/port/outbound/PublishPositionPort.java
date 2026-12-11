package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.domain.records.PositionReportRecord;

/** What a use case needs from outside to send a live report on to the viewers. */
public interface PublishPositionPort {

    void publish(PositionReportRecord report);
}
