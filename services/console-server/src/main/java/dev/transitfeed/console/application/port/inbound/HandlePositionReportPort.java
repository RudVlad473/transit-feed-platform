package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;

/** What a driving adapter asks for: take one Position report on, by where it came from. */
public interface HandlePositionReportPort {

    void handle(PositionReportRecord report, OriginEnum origin);
}
