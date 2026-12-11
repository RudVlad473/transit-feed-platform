package dev.transitfeed.console.adapter.outbound.stream;

import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;

/** One permit of the send pool, given back once by whoever gets there first: the send or the watchdog. */
final class SendPermitLease {

    private final Semaphore permits;
    private final long startedNanos = System.nanoTime();
    private final AtomicBoolean released = new AtomicBoolean();

    /** Takes over a permit the caller has already acquired from {@code permits}. */
    SendPermitLease(Semaphore permits) {
        this.permits = permits;
    }

    long startedNanos() {
        return startedNanos;
    }

    void release() {
        if (released.compareAndSet(false, true)) {
            permits.release();
        }
    }
}
