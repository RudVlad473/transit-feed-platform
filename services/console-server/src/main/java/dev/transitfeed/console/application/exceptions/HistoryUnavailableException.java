package dev.transitfeed.console.application.exceptions;

/** The history could not be read: nothing answered, or the answer was not the agreed one. */
public class HistoryUnavailableException extends RuntimeException {

    public HistoryUnavailableException(Throwable cause) {
        super("the history could not be read", cause);
    }
}
