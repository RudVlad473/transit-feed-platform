package dev.transitfeed.console.adapter.outbound.metrics;

import dev.transitfeed.console.adapter.outbound.metrics.enums.StageEnum;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Duration;

/** One Timer of ages with the counter of the ages clamped to zero, registered together. */
final class StageAgeSeries {

    static final String STAGE_AGE_CLAMPED = "stage.age.clamped";
    static final String STAGE_TAG = "stage";

    private static final Duration[] BUCKETS = {
        Duration.ofMillis(100),
        Duration.ofMillis(250),
        Duration.ofMillis(500),
        Duration.ofSeconds(1),
        Duration.ofSeconds(2),
        Duration.ofSeconds(3),
        Duration.ofSeconds(5),
        Duration.ofSeconds(10),
        Duration.ofSeconds(30),
        Duration.ofSeconds(60)
    };

    /**
     * The longest age a Timer is given. Far above the 60 s last bucket, so an older report still
     * counts in the +Inf bucket, and far below the 292 years at which {@code Duration.toNanos} (called
     * by {@code Timer.record(Duration)}) throws: the feed's Event time is not range-checked upstream.
     */
    private static final Duration LONGEST_AGE = Duration.ofDays(3650);

    private final Timer timer;
    private final Counter clamped;

    StageAgeSeries(MeterRegistry registry, Timer.Builder timer, StageEnum stage) {
        this.timer = timer.serviceLevelObjectives(BUCKETS).register(registry);
        this.clamped = Counter.builder(STAGE_AGE_CLAMPED).tag(STAGE_TAG, stage.label()).register(registry);
    }

    void record(Duration age) {
        if (age.isNegative()) {
            clamped.increment();
            timer.record(Duration.ZERO);
        } else {
            timer.record(age.compareTo(LONGEST_AGE) > 0 ? LONGEST_AGE : age);
        }
    }
}
