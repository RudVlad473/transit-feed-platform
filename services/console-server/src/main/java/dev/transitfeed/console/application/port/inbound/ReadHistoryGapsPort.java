package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.records.HistoryGapsRecord;

/** What a caller can ask about the extent of the history. */
public interface ReadHistoryGapsPort {

    HistoryGapsRecord read() throws HistoryUnavailableException;
}
