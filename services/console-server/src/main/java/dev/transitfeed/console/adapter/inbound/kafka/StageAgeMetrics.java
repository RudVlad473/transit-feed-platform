package dev.transitfeed.console.adapter.inbound.kafka;

import dev.transitfeed.events.CleanVehiclePosition;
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
public class StageAgeMetrics {

    static final String STAGE_AGE = "stage.age";
    static final String INGEST_TO_CONSOLE = "ingest.to.console";
    static final String STALENESS = "staleness.seconds";
    static final String INGEST_RECEIPT = "ingest_receipt";
    static final String AFTER_PRODUCE = "after_produce";
    static final String CONSOLE_RECEIPT = "console_receipt";
    static final String INGEST_TO_CONSOLE_STAGE = "ingest_to_console";

    private static final long NO_RECORD_YET = Long.MIN_VALUE;

    private final Clock clock;
    private final StageAgeSeries ingestReceipt;
    private final StageAgeSeries afterProduce;
    private final StageAgeSeries consoleReceipt;
    private final StageAgeSeries ingestToConsole;
    private final AtomicLong newestIngestMillis = new AtomicLong(NO_RECORD_YET);

    @Autowired
    public StageAgeMetrics(MeterRegistry registry) {
        this(registry, Clock.systemUTC());
    }

    StageAgeMetrics(MeterRegistry registry, Clock clock) {
        this.clock = clock;
        this.ingestReceipt = stageSeries(registry, INGEST_RECEIPT);
        this.afterProduce = stageSeries(registry, AFTER_PRODUCE);
        this.consoleReceipt = stageSeries(registry, CONSOLE_RECEIPT);
        this.ingestToConsole = new StageAgeSeries(registry, Timer.builder(INGEST_TO_CONSOLE), INGEST_TO_CONSOLE_STAGE);
        Gauge.builder(STALENESS, this, StageAgeMetrics::stalenessSeconds)
                .baseUnit("seconds")
                .strongReference(true)
                .register(registry);
    }

    /** Records the ages of one live record; a record with no value is not a report and adds nothing. */
    public void observeLive(ConsumerRecord<String, CleanVehiclePosition> record) {
        CleanVehiclePosition value = record.value();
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

    private static StageAgeSeries stageSeries(MeterRegistry registry, String stage) {
        return new StageAgeSeries(registry, Timer.builder(STAGE_AGE).tag(StageAgeSeries.STAGE_TAG, stage), stage);
    }
}
