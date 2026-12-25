package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.records.HistoryGapsRecord;

/** What a use case needs from outside: the recorded history's bounds and gaps. */
public interface FetchHistoryGapsPort {

    HistoryGapsRecord fetch() throws HistoryUnavailableException;
}
