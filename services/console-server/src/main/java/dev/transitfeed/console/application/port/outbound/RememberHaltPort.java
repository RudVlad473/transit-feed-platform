package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.domain.records.StopEventRecord;

/** What a use case needs from outside to keep what a replayed history stop event says, telling no viewer. */
public interface RememberHaltPort {

    void remember(StopEventRecord event);
}
