package dev.transitfeed.console.application;

import java.util.OptionalLong;

/**
 * When a buffer drops what has fallen silent: once per window, counted in Event time and not in wall
 * time, so a stopped Feed ages nothing out. Not thread-safe: the owning buffer's caller serialises.
 */
final class SweepWindow {

    private final long windowMillis;
    private long newestSeenMillis = Long.MIN_VALUE;
    private long nextSweepMillis = Long.MAX_VALUE;
    private boolean anySeen;

    SweepWindow(long windowMillis) {
        this.windowMillis = windowMillis;
    }

    /** The newest Event time noted; the smallest long before any. */
    long newestSeenMillis() {
        return newestSeenMillis;
    }

    /** Notes an Event time; when a sweep is due, the time before which an entry is too old to keep. */
    OptionalLong see(long timeMillis) {
        if (!anySeen) {
            anySeen = true;
            nextSweepMillis = timeMillis + windowMillis;
        }
        newestSeenMillis = Math.max(newestSeenMillis, timeMillis);
        if (newestSeenMillis < nextSweepMillis) {
            return OptionalLong.empty();
        }
        nextSweepMillis = newestSeenMillis + windowMillis;
        return OptionalLong.of(newestSeenMillis - windowMillis);
    }
}
