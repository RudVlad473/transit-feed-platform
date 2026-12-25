package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.records.HistoryGapsRecord;

public interface FetchHistoryGapsPort {

    HistoryGapsRecord fetch() throws HistoryUnavailableException;
}
