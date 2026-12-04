package dev.transitfeed.console.adapters.kafka;

import dev.transitfeed.events.VehiclePosition;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.record.TimestampType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Observes how old each live report is at each stage, from the timestamps the record already carries.
 *
 * <p>Tag meters by {@code stage} only, never by vehicle, route or operator: their values are unbounded.
 * Clamping and the Staleness gauge's NaN: docs/engineering-practices/PERFORMANCE.md, "What the meters
 * record".
 */
@Component
public class StageAgeObserver {

    static final String STAGE_AGE = "stage.age";
    static final String STAGE_AGE_CLAMPED = "stage.age.clamped";
    static final String INGEST_TO_CONSOLE = "ingest.to.console";
    static final String STALENESS = "staleness.seconds";
    static final String STAGE_TAG = "stage";
    static final String INGEST_RECEIPT = "ingest_receipt";
    static final String AFTER_PRODUCE = "after_produce";
    static final String CONSOLE_RECEIPT = "console_receipt";
    static final String INGEST_TO_CONSOLE_STAGE = "ingest_to_console";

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

    private static final long NO_RECORD_YET = Long.MIN_VALUE;

    private final Clock clock;
    private final Series ingestReceipt;
    private final Series afterProduce;
    private final Series consoleReceipt;
    private final Series ingestToConsole;
    private final AtomicLong newestIngestMillis = new AtomicLong(NO_RECORD_YET);

    @Autowired
    public StageAgeObserver(MeterRegistry registry) {
        this(registry, Clock.systemUTC());
    }

    StageAgeObserver(MeterRegistry registry, Clock clock) {
        this.clock = clock;
        this.ingestReceipt = new Series(registry, Timer.builder(STAGE_AGE).tag(STAGE_TAG, INGEST_RECEIPT), INGEST_RECEIPT);
        this.afterProduce = new Series(registry, Timer.builder(STAGE_AGE).tag(STAGE_TAG, AFTER_PRODUCE), AFTER_PRODUCE);
        this.consoleReceipt = new Series(registry, Timer.builder(STAGE_AGE).tag(STAGE_TAG, CONSOLE_RECEIPT), CONSOLE_RECEIPT);
        this.ingestToConsole = new Series(registry, Timer.builder(INGEST_TO_CONSOLE), INGEST_TO_CONSOLE_STAGE);
        Gauge.builder(STALENESS, this, StageAgeObserver::stalenessSeconds)
                .baseUnit("seconds")
                .strongReference(true)
                .register(registry);
    }

    /** Records the ages of one live record; a record with no value is not a report and adds nothing. */
    public void observeLive(ConsumerRecord<String, VehiclePosition> record) {
        VehiclePosition value = record.value();
        if (value == null) {
            return;
        }
        Instant now = clock.instant();
        Instant eventTime = value.getEventTime();
        Instant ingestTime = value.getIngestTime();
        ingestReceipt.record(Duration.between(eventTime, ingestTime));
        // A CreateTime stamp is the producer's send time and -1 means none: neither is a broker append time.
        if (record.timestampType() == TimestampType.LOG_APPEND_TIME && record.timestamp() >= 0) {
            afterProduce.record(Duration.between(eventTime, Instant.ofEpochMilli(record.timestamp())));
        }
        consoleReceipt.record(Duration.between(eventTime, now));
        ingestToConsole.record(Duration.between(ingestTime, now));
        newestIngestMillis.accumulateAndGet(ingestTime.toEpochMilli(), Math::max);
    }

    /** Seconds since the newest live Ingest time, evaluated at scrape time; NaN until the first live record. */
    private double stalenessSeconds() {
        long newest = newestIngestMillis.get();
        if (newest == NO_RECORD_YET) {
            return Double.NaN;
        }
        return (clock.millis() - newest) / 1000.0;
    }

    private static final class Series {

        private final Timer timer;
        private final Counter clamped;

        Series(MeterRegistry registry, Timer.Builder timer, String stage) {
            this.timer = timer.serviceLevelObjectives(BUCKETS).register(registry);
            this.clamped = Counter.builder(STAGE_AGE_CLAMPED).tag(STAGE_TAG, stage).register(registry);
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
}
