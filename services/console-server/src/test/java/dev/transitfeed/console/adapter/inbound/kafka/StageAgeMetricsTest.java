package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.events.CleanVehiclePosition;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.apache.kafka.common.record.TimestampType;
import org.junit.jupiter.api.Test;

class StageAgeMetricsTest {

    private static final Instant EVENT_TIME = Instant.parse("2026-11-25T10:00:00Z");
    private static final String INGEST_RECEIPT = "stage=\"ingest_receipt\"";
    private static final String AFTER_PRODUCE = "stage=\"after_produce\"";
    private static final String CONSOLE_RECEIPT = "stage=\"console_receipt\"";

    private final PrometheusMeterRegistry registry = new PrometheusMeterRegistry(PrometheusConfig.DEFAULT);

    @Test
    void observeLive_liveRecord_addsOneSampleOfTheIngestReceiptAge() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.25);
    }

    @Test
    void observeLive_ageOnABucketBound_isCountedFromThatBoundUp() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"0.1\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"0.25\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"5.0\"")).isEqualTo(1.0);
    }

    @Test
    void observeLive_recordWithNoValue_addsNoSample() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> tombstone =
                new ConsumerRecord<>("hfp.vehicle-position.clean.v1", 0, 0L, "0055/01216", null);

        observer.observeLive(tombstone);

        assertThat(sample(registry.scrape(), "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(0.0);
    }

    @Test
    void observeLive_logAppendTimeRecord_recordsTheFourAges() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.25);
        assertThat(sample(scrape, "stage_age_seconds_sum", AFTER_PRODUCE)).isEqualTo(0.4);
        assertThat(sample(scrape, "stage_age_seconds_sum", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_sum")).isEqualTo(0.75);
    }

    @Test
    void observeLive_createTimeRecord_leavesAfterProduceEmptyAndRecordsTheOtherStages() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.CREATE_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", AFTER_PRODUCE)).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_count")).isEqualTo(1.0);
    }

    @Test
    void observeLive_recordWithNoTimestamp_leavesAfterProduceEmpty() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record = new ConsumerRecord<>(
                "hfp.vehicle-position.clean.v1",
                0,
                0L,
                -1L,
                TimestampType.NO_TIMESTAMP_TYPE,
                -1,
                -1,
                "0055/01216",
                value("2026-11-25T10:00:00.250Z"),
                new RecordHeaders(),
                Optional.empty());

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", AFTER_PRODUCE)).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
    }

    @Test
    void observeLive_logAppendTimeAtEpochZero_isAStampAndNotAbsent() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "1970-01-01T00:00:00Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        assertThat(sample(registry.scrape(), "stage_age_seconds_count", AFTER_PRODUCE)).isEqualTo(1.0);
    }

    @Test
    void observeLive_ingestTimeBeforeEventTime_recordsZeroAndCountsTheClamp() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-24T23:59:59.940Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_clamped_total", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_clamped_total", CONSOLE_RECEIPT)).isEqualTo(0.0);
    }

    @Test
    void observeLive_eventTimeThreeCenturiesAgo_recordsTenYearsInThePlusInfBucketAndDoesNotThrow() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record = new ConsumerRecord<>(
                "hfp.vehicle-position.clean.v1",
                0,
                0L,
                Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(),
                TimestampType.LOG_APPEND_TIME,
                -1,
                -1,
                "0055/01216",
                value(Instant.parse("1730-01-01T00:00:00Z"), "2026-11-25T10:00:00.250Z"),
                new RecordHeaders(),
                Optional.empty());

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(315_360_000.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"60.0\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"+Inf\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "staleness_seconds")).isEqualTo(0.75);
    }

    @Test
    void observeLive_sixSecondsFromIngestToConsole_countsInTheTenSecondBucketOnly() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:06.250Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"10.0\"")).isEqualTo(1.0);
    }

    @Test
    void observeLive_threeQuartersOfASecondFromIngestToConsole_countsInBothBuckets() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"10.0\"")).isEqualTo(1.0);
    }

    @Test
    void staleness_beforeAnyLiveRecord_isNaN() {
        observerAt("2026-11-25T10:00:21.250Z");

        String scrape = registry.scrape();

        assertThat(sample(scrape, "staleness_seconds")).isNaN();
    }

    @Test
    void staleness_afterALiveRecord_isTheSecondsSinceItsIngestTime() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:21.250Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        assertThat(sample(registry.scrape(), "staleness_seconds")).isEqualTo(21.0);
    }

    @Test
    void staleness_afterARecordWithAnOlderIngestTime_staysAtTheNewest() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:21.250Z");
        observer.observeLive(record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME));
        ConsumerRecord<String, CleanVehiclePosition> older =
                record("2026-11-25T10:00:00.100Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(older);

        assertThat(sample(registry.scrape(), "staleness_seconds")).isEqualTo(21.0);
    }

    @Test
    void scrape_afterALiveRecord_namesTheSeriesTheRulesRead() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_clamped_total", INGEST_RECEIPT)).isEqualTo(0.0);
        assertThat(sample(scrape, "staleness_seconds")).isEqualTo(0.75);
    }

    @Test
    void scrape_afterALiveRecord_labelsASeriesByStageAndBucketBoundOnly() {
        StageAgeMetrics observer = observerAt("2026-11-25T10:00:01Z");
        ConsumerRecord<String, CleanVehiclePosition> record =
                record("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z", TimestampType.LOG_APPEND_TIME);

        observer.observeLive(record);

        Set<String> labelNames = new HashSet<>();
        Matcher series = Pattern.compile("^(?:stage_age|ingest_to_console|staleness)\\w*\\{([^}]*)\\}", Pattern.MULTILINE)
                .matcher(registry.scrape());
        while (series.find()) {
            Matcher label = Pattern.compile("(\\w+)=\"").matcher(series.group(1));
            while (label.find()) {
                labelNames.add(label.group(1));
            }
        }
        assertThat(labelNames).containsExactlyInAnyOrder("stage", "le");
    }

    private StageAgeMetrics observerAt(String now) {
        return new StageAgeMetrics(registry, Clock.fixed(Instant.parse(now), ZoneOffset.UTC));
    }

    private static ConsumerRecord<String, CleanVehiclePosition> record(
            String ingestTime, String recordTimestamp, TimestampType timestampType) {
        return new ConsumerRecord<>(
                "hfp.vehicle-position.clean.v1",
                0,
                0L,
                Instant.parse(recordTimestamp).toEpochMilli(),
                timestampType,
                -1,
                -1,
                "0055/01216",
                value(ingestTime),
                new RecordHeaders(),
                Optional.empty());
    }

    private static CleanVehiclePosition value(String ingestTime) {
        return value(EVENT_TIME, ingestTime);
    }

    private static CleanVehiclePosition value(Instant eventTime, String ingestTime) {
        return new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null, eventTime, Instant.parse(ingestTime),
                60.1699, 24.9384, 90, 5.5, 57, 1);
    }

    /**
     * The value of the exposition line of {@code name} that carries every label fragment given, such as
     * {@code stage="ingest_receipt"}; a series with no labels has no braces. Labels are matched in any
     * order, because their order belongs to the library.
     */
    private static double sample(String scrape, String name, String... labels) {
        StringBuilder lookaheads = new StringBuilder();
        for (String label : labels) {
            lookaheads.append("(?=[^}]*\\b").append(Pattern.quote(label)).append(")");
        }
        String braces = labels.length == 0 ? "" : "\\{" + lookaheads + "[^}]*\\}";
        Pattern line = Pattern.compile("^" + Pattern.quote(name) + braces + " (\\S+)$", Pattern.MULTILINE);
        Matcher found = line.matcher(scrape);
        assertThat(found.find()).as("a %s line carrying %s in:%n%s", name, String.join(" ", labels), scrape).isTrue();
        return Double.parseDouble(found.group(1));
    }
}
