package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;

/** What a driving adapter asks for: take one stop event on, by where it came from. */
public interface HandleStopEventPort {

    void handle(StopEventRecord event, OriginEnum origin);
}
