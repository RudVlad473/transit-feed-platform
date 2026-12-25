package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.exceptions.MomentBeforeHistoryException;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;

/** What a use case needs from outside: the picture at one past moment, from whoever keeps the history. */
public interface FetchHistoryMomentPort {

    HistoryMomentRecord fetch(Instant at) throws HistoryUnavailableException, MomentBeforeHistoryException;
}
