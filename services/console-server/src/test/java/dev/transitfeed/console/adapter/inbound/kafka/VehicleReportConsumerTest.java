package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.config.records.CspSettingsRecord;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.VehiclePosition;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

class VehicleReportConsumerTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final TopicPartition PARTITION = new TopicPartition(TOPIC, 0);

    private final PrometheusMeterRegistry registry = new PrometheusMeterRegistry(PrometheusConfig.DEFAULT);
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    private final VehicleReportConsumer consumer = consumer();

    @AfterEach
    void stopTheSchedulerOfTheBroadcaster() {
        scheduler.shutdownNow();
    }

    @Test
    void dispatch_recordBelowTheEndOffsetAtStartUp_isHistoryAndNotObserved() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord<String, CleanVehiclePosition> history = record(9L, 60.1699);

        consumer.dispatch(List.of(history), replay);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
    }

    @Test
    void dispatch_recordAtTheEndOffsetAtStartUp_isLiveAndObserved() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord<String, CleanVehiclePosition> live = record(10L, 60.1699);

        consumer.dispatch(List.of(live), replay);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @Test
    void dispatch_liveRecordWithNoLatitude_isStillObserved() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord<String, CleanVehiclePosition> noCoordinates = record(10L, null);

        consumer.dispatch(List.of(noCoordinates), replay);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @Test
    void dispatch_observerThrowsOnALiveRecord_doesNotThrowAndStillObservesTheNext() {
        FailingObserver observer = new FailingObserver(registry);
        VehicleReportConsumer failing = consumer(observer);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        assertThatCode(() -> failing.dispatch(List.of(record(10L, 60.1699), record(11L, 60.1699)), replay))
                .doesNotThrowAnyException();

        assertThat(observer.attempts).isEqualTo(2);
    }

    // The record is raw because the case is a value whose type breaks the consumer's declared one.
    @SuppressWarnings({"unchecked", "rawtypes"})
    @Test
    void dispatch_historyRecordOfAnotherType_isSkippedAndTheNextIsHandled() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 9L, "0055/01216", "not a vehicle position");

        consumer.dispatch(List.of((ConsumerRecord<String, CleanVehiclePosition>) foreign, record(10L, 60.1699)), replay);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    // A raw type, because the deserializer returns a record of the raw schema by its writer's schema.
    @SuppressWarnings({"unchecked", "rawtypes"})
    @Test
    void dispatch_liveRecordOfTheRawSchema_isNeitherObservedNorHandedOn() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        VehiclePosition uncleaned = new VehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                60.1699, 24.9384, 90, 5.5, 57);
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", uncleaned);

        consumer.dispatch(List.of((ConsumerRecord<String, CleanVehiclePosition>) foreign), replay);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
    }

    // A name under .invalid never resolves (RFC 2606), so building the Kafka client fails each time.
    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void start_brokerNameDoesNotResolve_keepsRunningAndTriesAgain(CapturedOutput output)
            throws InterruptedException {
        VehicleReportConsumer unresolved = consumer(new StageAgeMetrics(registry), "kafka.invalid:9092");

        unresolved.start();

        try {
            long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
            while (System.nanoTime() < deadline && occurrences(output.toString(), "consumer failed") < 2) {
                Thread.sleep(50);
            }
            assertThat(occurrences(output.toString(), "consumer failed")).isGreaterThanOrEqualTo(2);
            assertThat(unresolved.isRunning()).isTrue();
        } finally {
            unresolved.stop();
        }
        assertThat(unresolved.isRunning()).isFalse();
    }

    private static int occurrences(String text, String part) {
        return text.split(Pattern.quote(part), -1).length - 1;
    }

    /** An observer whose every call fails, as one with a later defect would. */
    private static final class FailingObserver extends StageAgeMetrics {

        private int attempts;

        FailingObserver(PrometheusMeterRegistry registry) {
            super(registry);
        }

        @Override
        public void observeLive(ConsumerRecord<String, CleanVehiclePosition> record) {
            attempts++;
            throw new IllegalStateException("the observer failed");
        }
    }

    private VehicleReportConsumer consumer() {
        return consumer(new StageAgeMetrics(registry));
    }

    private VehicleReportConsumer consumer(StageAgeMetrics observer) {
        return consumer(observer, "localhost:9092");
    }

    private VehicleReportConsumer consumer(StageAgeMetrics observer, String bootstrapServers) {
        PlatformSettingsRecord settings =
                new PlatformSettingsRecord(
                        new KafkaSettingsRecord(bootstrapServers,"http://localhost:8081", TOPIC, "hfp.stop-event.v1", false),
                        new StreamSettingsRecord(500, 256, Duration.ofSeconds(15), 8, Duration.ofSeconds(10), Duration.ofMinutes(30)),
                        new BacklogSettingsRecord(Duration.ofMinutes(3), 300, Duration.ofSeconds(3), 1_000_000L),
                        "/srv/console-client",
                        new CspSettingsRecord(""));
        BacklogSettingsRecord backlog = settings.backlog();
        StreamBacklogBuffer streamBacklog =
                new StreamBacklogBuffer(
                        new RecentPositionsBuffer(backlog.window(), backlog.maxPointsPerVehicle(), backlog.minPointSpacing()),
                        new HaltedVehiclesBuffer(backlog.window()));
        VehicleStreamBroadcaster broadcaster =
                new VehicleStreamBroadcaster(
                        settings.stream(),
                        streamBacklog,
                        backlog.maxHeldPoints(),
                        Executors.newVirtualThreadPerTaskExecutor(),
                        scheduler);
        HandlePositionReportService service = new HandlePositionReportService(streamBacklog, broadcaster);
        return new VehicleReportConsumer(
                settings, service, new HandleStopEventService(streamBacklog, broadcaster), observer);
    }

    private static ConsumerRecord<String, CleanVehiclePosition> record(long offset, @Nullable Double latitude) {
        CleanVehiclePosition value = new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                latitude, 24.9384, 90, 5.5, 57, 1);
        return new ConsumerRecord<>(TOPIC, 0, offset, "0055/01216", value);
    }

    private double ingestReceiptCount() {
        Matcher found = Pattern.compile("^stage_age_seconds_count\\{[^}]*\\bstage=\"ingest_receipt\"[^}]*\\} (\\S+)$", Pattern.MULTILINE)
                .matcher(registry.scrape());
        assertThat(found.find()).as("a stage_age_seconds_count line for stage ingest_receipt").isTrue();
        return Double.parseDouble(found.group(1));
    }
}
