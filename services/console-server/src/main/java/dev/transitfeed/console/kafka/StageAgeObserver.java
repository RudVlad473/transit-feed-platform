package dev.transitfeed.console.kafka;

import dev.transitfeed.events.VehiclePosition;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.time.Duration;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Observes how old each live report is at each stage of the path, from the timestamps every record
 * already carries, so no schema changes and the ingest does no timing of its own.
 *
 * <p>The age at a stage is a Timer named {@code stage.age}, exported as {@code stage_age_seconds}, with
 * the fixed tag {@code stage}: never a vehicle, route or operator, whose values are unbounded. The
 * buckets are service-level objectives, the 5 s bound of the delivery objective among them, so the
 * share of reports within a bound is a ratio of two counters. The Timer is registered at construction,
 * so its series exists before the first record.
 */
@Component
public class StageAgeObserver {

    static final String STAGE_AGE = "stage.age";
    static final String STAGE_TAG = "stage";
    static final String INGEST_RECEIPT = "ingest_receipt";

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

    private final Clock clock;
    private final Timer ingestReceipt;

    @Autowired
    public StageAgeObserver(MeterRegistry registry) {
        this(registry, Clock.systemUTC());
    }

    StageAgeObserver(MeterRegistry registry, Clock clock) {
        this.clock = clock;
        this.ingestReceipt =
                Timer.builder(STAGE_AGE)
                        .tag(STAGE_TAG, INGEST_RECEIPT)
                        .serviceLevelObjectives(BUCKETS)
                        .register(registry);
    }

    /** Records the ages of one live record; a record with no value is not a report and adds nothing. */
    public void observeLive(ConsumerRecord<String, VehiclePosition> record) {
        VehiclePosition value = record.value();
        if (value == null) {
            return;
        }
        ingestReceipt.record(Duration.between(value.getEventTime(), value.getIngestTime()));
    }
}
