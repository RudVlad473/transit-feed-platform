package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.records.HistoryGapsRecord;

public interface ReadHistoryGapsPort {

    HistoryGapsRecord read() throws HistoryUnavailableException;
}
