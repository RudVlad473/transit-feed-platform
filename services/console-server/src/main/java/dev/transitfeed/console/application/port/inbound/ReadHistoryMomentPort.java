package dev.transitfeed.console.application.port.inbound;

import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.exceptions.MomentBeforeHistoryException;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;

/** What a driving adapter asks for: the picture at one past moment. */
public interface ReadHistoryMomentPort {

    HistoryMomentRecord read(Instant at) throws HistoryUnavailableException, MomentBeforeHistoryException;
}
