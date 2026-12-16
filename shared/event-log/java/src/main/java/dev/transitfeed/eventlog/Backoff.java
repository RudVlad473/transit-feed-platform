package dev.transitfeed.eventlog;

import java.time.Duration;

/**
 * The growing wait between tries: each one taken is double the one before, up to the longest. It goes
 * back to the first only after a poll that returned records; an empty poll does not show that the fault
 * has passed, so it leaves the wait where it is. Not thread-safe.
 */
public final class Backoff {

    private final Duration first;
    private final Duration longest;
    private Duration upcoming;

    public Backoff(Duration first, Duration longest) {
        this.first = first;
        this.longest = longest;
        this.upcoming = first;
    }

    /** The wait to use now; the one after it is doubled. */
    public Duration next() {
        Duration current = upcoming;
        Duration doubled = current.multipliedBy(2);
        upcoming = doubled.compareTo(longest) > 0 ? longest : doubled;
        return current;
    }

    public void afterPoll(int recordCount) {
        if (recordCount > 0) {
            upcoming = first;
        }
    }
}
