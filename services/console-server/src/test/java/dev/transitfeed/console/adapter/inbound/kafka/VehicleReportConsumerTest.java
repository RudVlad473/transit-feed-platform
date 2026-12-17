package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.eventlog.ReplayingConsumer;
import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.VehiclePosition;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerRecord;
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

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    /** One for the class: a second chain on the same registry would not own the staleness gauge. */
    private final ObserveStageAgePort stageAge = new ObserveStageAgeService(new StageAgeMetrics(registry));
    private final VehicleReportHandler handler = handler(stageAge, (report, origin) -> {});

    @AfterEach
    void stopTheSchedulerOfTheBroadcaster() {
        scheduler.shutdownNow();
    }

    @Test
    void dispatch_recordBelowTheEndOffsetAtStartUp_isHistoryAndNotObserved() {
        ConsumerRecord<String, CleanVehiclePosition> history = record(9L, 60.1699);

        handler.handle(history, true);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
    }

    @Test
    void dispatch_recordAtTheEndOffsetAtStartUp_isLiveAndObserved() {
        ConsumerRecord<String, CleanVehiclePosition> live = record(10L, 60.1699);

        handler.handle(live, false);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @Test
    void dispatch_liveRecordWithNoLatitude_isStillObserved() {
        ConsumerRecord<String, CleanVehiclePosition> noCoordinates = record(10L, null);

        handler.handle(noCoordinates, false);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @Test
    void dispatch_observationThrowsOnALiveRecord_doesNotThrowAndStillObservesTheNext() {
        Throwable thrown = catchThrowable(() -> {
            handler.handle(unrecordable(10L), false);
            handler.handle(record(11L, 60.1699), false);
        });

        assertThat(thrown).isNull();
        assertThat(registry.get("staleness.seconds").gauge().value()).isNotNaN();
    }

    @Test
    void dispatch_observationThrowsOnALiveRecord_stillHandsTheRecordOn() {
        List<String> handedOn = new ArrayList<>();
        VehicleReportHandler failing = handler(
                stageAge, (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber() + " " + origin));

        failing.handle(unrecordable(10L), false);

        assertThat(registry.get("staleness.seconds").gauge().value()).isNaN();
        assertThat(handedOn).containsExactly("01216 LIVE");
    }

    @Test
    void dispatch_liveRecordWithNoValue_isSkippedAndNotObserved() {
        ConsumerRecord<String, CleanVehiclePosition> tombstone = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", null);

        handler.handle(tombstone, false);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
    }

    @Test
    void dispatch_liveRecordStampedByTheBroker_observesItsEventTimeIngestTimeAndAppendTime() {
        handler.handle(
                stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.LOG_APPEND_TIME), false);

        assertThat(stageAge("ingest_receipt").totalTime(TimeUnit.SECONDS)).isEqualTo(0.25);
        assertThat(stageAge("after_produce").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").totalTime(TimeUnit.SECONDS)).isEqualTo(0.4);
    }

    @Test
    void dispatch_liveRecordStampedByTheBrokerAtEpochZero_observesTheEpochAsItsAppendTime() {
        handler.handle(stamped(10L, 0L, TimestampType.LOG_APPEND_TIME), false);

        assertThat(stageAge("after_produce").count()).isEqualTo(1L);
    }

    @Test
    void dispatch_liveRecordStampedByItsProducer_observesNoAppendTime() {
        handler.handle(
                stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.CREATE_TIME), false);

        assertThat(stageAge("ingest_receipt").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").count()).isEqualTo(0L);
    }

    @Test
    void dispatch_liveRecordWithNoTimestamp_observesNoAppendTime() {
        handler.handle(stamped(10L, -1L, TimestampType.NO_TIMESTAMP_TYPE), false);

        assertThat(stageAge("ingest_receipt").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").count()).isEqualTo(0L);
    }

    @SuppressWarnings({"unchecked", "rawtypes"}) // the record is raw because the case is a value whose type breaks the consumer's declared one
    @Test
    void dispatch_historyRecordOfAnotherType_isSkippedAndTheNextIsHandled() {
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 9L, "0055/01216", "not a vehicle position");

        handler.handle((ConsumerRecord<String, CleanVehiclePosition>) foreign, true);
        handler.handle(record(10L, 60.1699), false);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @SuppressWarnings({"unchecked", "rawtypes"}) // a raw type, because the deserializer returns a record of the raw schema by its writer's schema
    @Test
    void dispatch_liveRecordOfTheRawSchema_isNeitherObservedNorHandedOn() {
        VehiclePosition uncleaned = new VehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                60.1699, 24.9384, 90, 5.5, 57);
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", uncleaned);
        List<String> handedOn = new ArrayList<>();
        VehicleReportHandler recording = handler(
                stageAge, (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber()));

        recording.handle((ConsumerRecord<String, CleanVehiclePosition>) foreign, false);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
        assertThat(handedOn).isEmpty();
    }

    // A name under .invalid never resolves (RFC 2606), so building the Kafka client fails each time.
    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void start_brokerNameDoesNotResolve_keepsRunningAndTriesAgain(CapturedOutput output)
            throws InterruptedException {
        ReplayingConsumer unresolved = consumer("kafka.invalid:9092");

        try {
            unresolved.start();
            waitForTwoFailures(output);

            assertThat(occurrences(output.toString(), "consumer failed")).isGreaterThanOrEqualTo(2);
            assertThat(unresolved.isRunning()).isTrue();
        } finally {
            unresolved.stop();
        }
    }

    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void stop_consumerThatKeepsFailingToConnect_isNoLongerRunning(CapturedOutput output) throws InterruptedException {
        ReplayingConsumer unresolved = consumer("kafka.invalid:9092");
        unresolved.start();
        waitForTwoFailures(output);

        unresolved.stop();

        assertThat(unresolved.isRunning()).isFalse();
    }

    private static void waitForTwoFailures(CapturedOutput output) throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        while (System.nanoTime() < deadline && occurrences(output.toString(), "consumer failed") < 2) {
            Thread.sleep(50);
        }
    }

    private static int occurrences(String text, String part) {
        return text.split(Pattern.quote(part), -1).length - 1;
    }

    /** A handler that hands each position report to the recorder given, not to a backlog. */
    private static VehicleReportHandler handler(
            ObserveStageAgePort observeStageAge, HandlePositionReportPort handlePositionReport) {
        return new VehicleReportHandler(handlePositionReport, (event, origin) -> {}, observeStageAge);
    }

    /** The library's consumer with the service's handler over the real buffers and broadcaster. */
    private ReplayingConsumer consumer(String bootstrapServers) {
        BacklogSettingsRecord backlog =
                new BacklogSettingsRecord(Duration.ofMinutes(3), 300, Duration.ofSeconds(3), 1_000_000L);
        StreamBacklogBuffer streamBacklog =
                new StreamBacklogBuffer(
                        new RecentPositionsBuffer(backlog.window(), backlog.maxPointsPerVehicle(), backlog.minPointSpacing()),
                        new HaltedVehiclesBuffer(backlog.window()));
        VehicleStreamBroadcaster broadcaster =
                new VehicleStreamBroadcaster(
                        new StreamSettingsRecord(
                                500, 256, Duration.ofSeconds(15), 8, Duration.ofSeconds(10), Duration.ofMinutes(30), Duration.ofSeconds(5)),
                        streamBacklog,
                        backlog.maxHeldPoints(),
                        Executors.newVirtualThreadPerTaskExecutor(),
                        scheduler);
        VehicleReportHandler real =
                new VehicleReportHandler(
                        new HandlePositionReportService(streamBacklog, broadcaster),
                        new HandleStopEventService(streamBacklog, broadcaster, Duration.ofSeconds(5)),
                        stageAge);
        return new ReplayingConsumer(
                bootstrapServers,
                "http://localhost:8081",
                List.of(TOPIC, "hfp.stop-event.v1"),
                backlog.window(),
                false,
                new ConsumerTimingSettingsRecord(
                        Duration.ofMillis(500), Duration.ofSeconds(5), Duration.ofMillis(500), Duration.ofSeconds(10), Duration.ofSeconds(10)),
                real);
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
        return record(offset, latitude, Instant.parse("2026-11-25T10:00:00.250Z"));
    }

    /** An Ingest time the real stage age metrics cannot take: its epoch milliseconds overflow a long. */
    private static ConsumerRecord<String, CleanVehiclePosition> unrecordable(long offset) {
        return record(offset, 60.1699, Instant.MAX);
    }

    private static ConsumerRecord<String, CleanVehiclePosition> record(
            long offset, @Nullable Double latitude, Instant ingestTime) {
        CleanVehiclePosition value = new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), ingestTime,
                latitude, 24.9384, 90, 5.5, 57, 1);
        return new ConsumerRecord<>(TOPIC, 0, offset, "0055/01216", value);
    }

    private double ingestReceiptCount() {
        return stageAge("ingest_receipt").count();
    }

    private Timer stageAge(String stage) {
        return registry.get("stage.age").tag("stage", stage).timer();
    }
}
