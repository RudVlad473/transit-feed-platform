package dev.transitfeed.console.application.exceptions;

/** The moment is older than the history, so no picture of it exists and asking again brings none. */
public class MomentBeforeHistoryException extends RuntimeException {

    public MomentBeforeHistoryException(Throwable cause) {
        super("the moment is before the history's start", cause);
    }
}
