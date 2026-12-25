package dev.transitfeed.console.application.exceptions;

/** The history answered that it cannot say yet: it is busy, or has not recorded that far. */
public class HistoryRefusedException extends HistoryUnavailableException {

    public HistoryRefusedException(Throwable cause) {
        super(cause);
    }
}
