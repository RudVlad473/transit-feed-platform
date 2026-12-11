package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.records.StageAgeReadingRecord;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.config.records.ConsumerTimingSettingsRecord;
import dev.transitfeed.console.config.records.CspSettingsRecord;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.config.records.StopEventSettingsRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.VehiclePosition;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.apache.kafka.common.record.TimestampType;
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
    void dispatch_observationThrowsOnALiveRecord_doesNotThrowAndStillObservesTheNext() {
        AtomicInteger attempts = new AtomicInteger();
        VehicleReportConsumer failing = consumer(reading -> {
            attempts.incrementAndGet();
            throw new IllegalStateException("the observation failed");
        });
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        assertThatCode(() -> failing.dispatch(List.of(record(10L, 60.1699), record(11L, 60.1699)), replay))
                .doesNotThrowAnyException();

        assertThat(attempts.get()).isEqualTo(2);
    }

    @Test
    void dispatch_observationThrowsOnALiveRecord_stillHandsTheRecordOn() {
        AtomicInteger attempts = new AtomicInteger();
        List<String> handedOn = new ArrayList<>();
        VehicleReportConsumer failing = consumer(
                reading -> {
                    attempts.incrementAndGet();
                    throw new IllegalStateException("the observation failed");
                },
                (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber() + " " + origin));
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        failing.dispatch(List.of(record(10L, 60.1699)), replay);

        assertThat(attempts.get()).isEqualTo(1);
        assertThat(handedOn).containsExactly("01216 LIVE");
    }

    @Test
    void dispatch_liveRecordWithNoValue_isSkippedAndNotObserved() {
        List<StageAgeReadingRecord> readings = new ArrayList<>();
        VehicleReportConsumer reading = consumer(readings::add);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord<String, CleanVehiclePosition> tombstone = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", null);

        reading.dispatch(List.of(tombstone), replay);

        assertThat(readings).isEmpty();
    }

    @Test
    void dispatch_liveRecordStampedByTheBroker_passesItsEventTimeIngestTimeAndAppendTime() {
        List<StageAgeReadingRecord> readings = new ArrayList<>();
        VehicleReportConsumer reading = consumer(readings::add);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        reading.dispatch(
                List.of(stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.LOG_APPEND_TIME)),
                replay);

        assertThat(readings).containsExactly(new StageAgeReadingRecord(
                Instant.parse("2026-11-25T10:00:00Z"),
                Instant.parse("2026-11-25T10:00:00.250Z"),
                Instant.parse("2026-11-25T10:00:00.400Z")));
    }

    @Test
    void dispatch_liveRecordStampedByTheBrokerAtEpochZero_passesTheEpochAsItsAppendTime() {
        List<StageAgeReadingRecord> readings = new ArrayList<>();
        VehicleReportConsumer reading = consumer(readings::add);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        reading.dispatch(List.of(stamped(10L, 0L, TimestampType.LOG_APPEND_TIME)), replay);

        assertThat(readings).extracting(StageAgeReadingRecord::brokerAppendTime).containsExactly(Instant.parse("1970-01-01T00:00:00Z"));
    }

    @Test
    void dispatch_liveRecordStampedByItsProducer_passesNoAppendTime() {
        List<StageAgeReadingRecord> readings = new ArrayList<>();
        VehicleReportConsumer reading = consumer(readings::add);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        reading.dispatch(
                List.of(stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.CREATE_TIME)),
                replay);

        assertThat(readings).extracting(StageAgeReadingRecord::brokerAppendTime).containsExactly((Instant) null);
    }

    @Test
    void dispatch_liveRecordWithNoTimestamp_passesNoAppendTime() {
        List<StageAgeReadingRecord> readings = new ArrayList<>();
        VehicleReportConsumer reading = consumer(readings::add);
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        reading.dispatch(List.of(stamped(10L, -1L, TimestampType.NO_TIMESTAMP_TYPE)), replay);

        assertThat(readings).extracting(StageAgeReadingRecord::brokerAppendTime).containsExactly((Instant) null);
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
        VehicleReportConsumer unresolved = consumer(realStageAge(), "kafka.invalid:9092");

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

    /** The real chain: the inbound port, its service, the outbound port and the metrics adapter on the test's registry. */
    private ObserveStageAgePort realStageAge() {
        return new ObserveStageAgeService(new StageAgeMetrics(registry));
    }

    private VehicleReportConsumer consumer() {
        return consumer(realStageAge());
    }

    private VehicleReportConsumer consumer(ObserveStageAgePort observeStageAge) {
        return consumer(observeStageAge, "localhost:9092");
    }

    /** A consumer that hands each position report to the recorder given, not to a backlog. */
    private static VehicleReportConsumer consumer(
            ObserveStageAgePort observeStageAge, HandlePositionReportPort handlePositionReport) {
        return new VehicleReportConsumer(settings("localhost:9092"), handlePositionReport, (event, origin) -> {}, observeStageAge);
    }

    private static PlatformSettingsRecord settings(String bootstrapServers) {
        return new PlatformSettingsRecord(
                new KafkaSettingsRecord(bootstrapServers, "http://localhost:8081", TOPIC, "hfp.stop-event.v1", false),
                new StreamSettingsRecord(
                        500, 256, Duration.ofSeconds(15), 8, Duration.ofSeconds(10), Duration.ofMinutes(30), Duration.ofSeconds(5)),
                new BacklogSettingsRecord(Duration.ofMinutes(3), 300, Duration.ofSeconds(3), 1_000_000L),
                new StopEventSettingsRecord(Duration.ofSeconds(5)),
                new ConsumerTimingSettingsRecord(
                        Duration.ofMillis(500), Duration.ofSeconds(5), Duration.ofMillis(500), Duration.ofSeconds(10), Duration.ofSeconds(10)),
                "/srv/console-client",
                new CspSettingsRecord(""));
    }

    private VehicleReportConsumer consumer(ObserveStageAgePort observeStageAge, String bootstrapServers) {
        PlatformSettingsRecord settings = settings(bootstrapServers);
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
                settings,
                service,
                new HandleStopEventService(streamBacklog, broadcaster, settings.stopEvent().maxEventAhead()),
                observeStageAge);
    }

    private static ConsumerRecord<String, CleanVehiclePosition> stamped(long offset, long timestamp, TimestampType type) {
        CleanVehiclePosition value = new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                60.1699, 24.9384, 90, 5.5, 57, 1);
        return new ConsumerRecord<>(
                TOPIC, 0, offset, timestamp, type, -1, -1, "0055/01216", value, new RecordHeaders(), Optional.empty());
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
