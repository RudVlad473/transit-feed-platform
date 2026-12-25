package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.exceptions.MomentBeforeHistoryException;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;

public interface FetchHistoryMomentPort {

    HistoryMomentRecord fetch(Instant at) throws HistoryUnavailableException, MomentBeforeHistoryException;
}
