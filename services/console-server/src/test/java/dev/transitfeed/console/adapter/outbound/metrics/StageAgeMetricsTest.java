package dev.transitfeed.console.adapter.outbound.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.records.StageAgeReadingRecord;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class StageAgeMetricsTest {

    private static final Instant EVENT_TIME = Instant.parse("2026-11-25T10:00:00Z");
    private static final String INGEST_RECEIPT = "stage=\"ingest_receipt\"";
    private static final String AFTER_PRODUCE = "stage=\"after_produce\"";
    private static final String CONSOLE_RECEIPT = "stage=\"console_receipt\"";

    private final PrometheusMeterRegistry registry = new PrometheusMeterRegistry(PrometheusConfig.DEFAULT);

    @Test
    void record_liveReport_addsOneSampleOfTheIngestReceiptAge() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.25);
    }

    @Test
    void record_ageOnABucketBound_isCountedFromThatBoundUp() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"0.1\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"0.25\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"5.0\"")).isEqualTo(1.0);
    }

    @Test
    void record_readingWithABrokerAppendTime_recordsTheFourAges() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.25);
        assertThat(sample(scrape, "stage_age_seconds_sum", AFTER_PRODUCE)).isEqualTo(0.4);
        assertThat(sample(scrape, "stage_age_seconds_sum", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_sum")).isEqualTo(0.75);
    }

    @Test
    void record_readingWithNoBrokerAppendTime_leavesAfterProduceEmptyAndRecordsTheOtherStages() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", null));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", AFTER_PRODUCE)).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_count")).isEqualTo(1.0);
    }

    @Test
    void record_brokerAppendTimeAtEpochZero_isAStampAndNotAbsent() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "1970-01-01T00:00:00Z"));

        assertThat(sample(registry.scrape(), "stage_age_seconds_count", AFTER_PRODUCE)).isEqualTo(1.0);
    }

    @Test
    void record_ingestTimeBeforeEventTime_recordsZeroAndCountsTheClamp() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-24T23:59:59.940Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_clamped_total", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_clamped_total", CONSOLE_RECEIPT)).isEqualTo(0.0);
    }

    @Test
    void record_eventTimeThreeCenturiesAgo_recordsTenYearsInThePlusInfBucketAndDoesNotThrow() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(new StageAgeReadingRecord(
                Instant.parse("1730-01-01T00:00:00Z"),
                Instant.parse("2026-11-25T10:00:00.250Z"),
                Instant.parse("2026-11-25T10:00:00.400Z")));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_sum", INGEST_RECEIPT)).isEqualTo(315_360_000.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"60.0\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"+Inf\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", CONSOLE_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "staleness_seconds")).isEqualTo(0.75);
    }

    @Test
    void record_sixSecondsFromIngestToConsole_countsInTheTenSecondBucketOnly() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:06.250Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(0.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"10.0\"")).isEqualTo(1.0);
    }

    @Test
    void record_threeQuartersOfASecondFromIngestToConsole_countsInBothBuckets() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"10.0\"")).isEqualTo(1.0);
    }

    @Test
    void staleness_beforeAnyLiveReport_isNaN() {
        metricsAt("2026-11-25T10:00:21.250Z");

        String scrape = registry.scrape();

        assertThat(sample(scrape, "staleness_seconds")).isNaN();
    }

    @Test
    void staleness_afterALiveReport_isTheSecondsSinceItsIngestTime() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:21.250Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        assertThat(sample(registry.scrape(), "staleness_seconds")).isEqualTo(21.0);
    }

    @Test
    void staleness_afterAReportWithAnOlderIngestTime_staysAtTheNewest() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:21.250Z");
        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        metrics.record(reading("2026-11-25T10:00:00.100Z", "2026-11-25T10:00:00.400Z"));

        assertThat(sample(registry.scrape(), "staleness_seconds")).isEqualTo(21.0);
    }

    @Test
    void scrape_afterALiveReport_namesTheSeriesTheRulesRead() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

        String scrape = registry.scrape();
        assertThat(sample(scrape, "stage_age_seconds_bucket", INGEST_RECEIPT, "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "ingest_to_console_seconds_bucket", "le=\"5.0\"")).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_seconds_count", INGEST_RECEIPT)).isEqualTo(1.0);
        assertThat(sample(scrape, "stage_age_clamped_total", INGEST_RECEIPT)).isEqualTo(0.0);
        assertThat(sample(scrape, "staleness_seconds")).isEqualTo(0.75);
    }

    @Test
    void scrape_afterALiveReport_labelsASeriesByStageAndBucketBoundOnly() {
        StageAgeMetrics metrics = metricsAt("2026-11-25T10:00:01Z");

        metrics.record(reading("2026-11-25T10:00:00.250Z", "2026-11-25T10:00:00.400Z"));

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

    private StageAgeMetrics metricsAt(String now) {
        return new StageAgeMetrics(registry, Clock.fixed(Instant.parse(now), ZoneOffset.UTC));
    }

    private static StageAgeReadingRecord reading(String ingestTime, @Nullable String brokerAppendTime) {
        return new StageAgeReadingRecord(
                EVENT_TIME, Instant.parse(ingestTime), brokerAppendTime == null ? null : Instant.parse(brokerAppendTime));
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
