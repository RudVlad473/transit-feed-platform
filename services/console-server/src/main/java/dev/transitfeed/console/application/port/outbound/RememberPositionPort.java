package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.domain.records.PositionReportRecord;

/** What a use case needs from outside to keep a replayed history report for the next viewer's backlog. */
public interface RememberPositionPort {

    void remember(PositionReportRecord report);
}
