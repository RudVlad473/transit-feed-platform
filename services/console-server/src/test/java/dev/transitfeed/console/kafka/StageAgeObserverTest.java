package dev.transitfeed.console.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.events.VehiclePosition;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;
import java.time.Instant;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class StageAgeObserverTest {

    private static final Instant EVENT_TIME = Instant.parse("2026-11-25T10:00:00Z");

    private final PrometheusMeterRegistry registry = new PrometheusMeterRegistry(PrometheusConfig.DEFAULT);
    private final StageAgeObserver observer = new StageAgeObserver(registry);

    @Test
    void observeLive_liveRecord_addsOneSampleOfTheIngestReceiptAge() {
        ConsumerRecord<String, VehiclePosition> record = record(Instant.parse("2026-11-25T10:00:00.250Z"));

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", null)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", null)).isEqualTo(0.25);
    }

    @Test
    void observeLive_ageOnABucketBound_isCountedFromThatBoundUp() {
        ConsumerRecord<String, VehiclePosition> record = record(Instant.parse("2026-11-25T10:00:00.250Z"));

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_bucket", "0.1")).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", "0.25")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", "5.0")).isEqualTo(1.0);
    }

    @Test
    void observeLive_recordWithNoValue_addsNoSample() {
        ConsumerRecord<String, VehiclePosition> tombstone = new ConsumerRecord<>("hfp.vehicle-position.v1", 0, 0L, "0055/01216", null);

        observer.observeLive(tombstone);

        assertThat(sample(registry.scrape(), "stage_age_seconds_count", null)).isEqualTo(0.0);
    }

    private static ConsumerRecord<String, VehiclePosition> record(Instant ingestTime) {
        VehiclePosition value = new VehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null, EVENT_TIME, ingestTime,
                60.1699, 24.9384, 90, 5.5, 57);
        return new ConsumerRecord<>("hfp.vehicle-position.v1", 0, 0L, "0055/01216", value);
    }

    /**
     * The value of the exposition line of the ingest-receipt series of {@code name}, with the {@code le}
     * label when one is named. Labels are matched in any order, because their order belongs to the library.
     */
    private static double sample(String scrape, String name, @Nullable String le) {
        String leClause = le == null ? "" : "(?=[^}]*\\ble=\"" + Pattern.quote(le) + "\")";
        Pattern line = Pattern.compile(
                "^" + Pattern.quote(name) + "\\{(?=[^}]*\\bstage=\"ingest_receipt\")" + leClause + "[^}]*\\} (\\S+)$",
                Pattern.MULTILINE);
        Matcher found = line.matcher(scrape);
        assertThat(found.find()).as("a %s line for stage ingest_receipt%s in:%n%s", name, le == null ? "" : " with le " + le, scrape).isTrue();
        return Double.parseDouble(found.group(1));
    }
}
