package dev.transitfeed.console.adapter.outbound.stream.exceptions;

/** Thrown when a connection would exceed {@code max-emitters} or the budget of points held for backlogs. */
public final class CapacityExceededException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public CapacityExceededException(int maxEmitters) {
        this("the stream already has " + maxEmitters + " subscribers");
    }

    public CapacityExceededException(String message) {
        super(message);
    }
}
