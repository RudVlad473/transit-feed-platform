package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.junit.jupiter.api.Named.named;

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
import dev.transitfeed.console.config.records.ConsumerTimingSettingsRecord;
import dev.transitfeed.console.config.records.CspSettingsRecord;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.config.records.StopEventSettingsRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.VehiclePosition;
import io.confluent.kafka.schemaregistry.client.rest.exceptions.RestClientException;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.io.EOFException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.apache.avro.InvalidNumberEncodingException;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.KafkaException;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.errors.SerializationException;
import org.apache.kafka.common.errors.TimeoutException;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.apache.kafka.common.record.TimestampType;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

class VehicleReportConsumerTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final TopicPartition PARTITION = new TopicPartition(TOPIC, 0);

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    /** One for the class: a second chain on the same registry would not own the staleness gauge. */
    private final ObserveStageAgePort stageAge = new ObserveStageAgeService(new StageAgeMetrics(registry));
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
        VehicleReportConsumer failing = consumer(stageAge, (report, origin) -> {});
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        Throwable thrown = catchThrowable(() -> failing.dispatch(List.of(unrecordable(10L), record(11L, 60.1699)), replay));

        assertThat(thrown).isNull();
        assertThat(registry.get("staleness.seconds").gauge().value()).isNotNaN();
    }

    @Test
    void dispatch_observationThrowsOnALiveRecord_stillHandsTheRecordOn() {
        List<String> handedOn = new ArrayList<>();
        VehicleReportConsumer failing = consumer(
                stageAge, (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber() + " " + origin));
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        failing.dispatch(List.of(unrecordable(10L)), replay);

        assertThat(registry.get("staleness.seconds").gauge().value()).isNaN();
        assertThat(handedOn).containsExactly("01216 LIVE");
    }

    @Test
    void dispatch_liveRecordWithNoValue_isSkippedAndNotObserved() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord<String, CleanVehiclePosition> tombstone = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", null);

        consumer.dispatch(List.of(tombstone), replay);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
    }

    @Test
    void dispatch_liveRecordStampedByTheBroker_observesItsEventTimeIngestTimeAndAppendTime() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        consumer.dispatch(
                List.of(stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.LOG_APPEND_TIME)),
                replay);

        assertThat(stageAge("ingest_receipt").totalTime(TimeUnit.SECONDS)).isEqualTo(0.25);
        assertThat(stageAge("after_produce").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").totalTime(TimeUnit.SECONDS)).isEqualTo(0.4);
    }

    @Test
    void dispatch_liveRecordStampedByTheBrokerAtEpochZero_observesTheEpochAsItsAppendTime() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        consumer.dispatch(List.of(stamped(10L, 0L, TimestampType.LOG_APPEND_TIME)), replay);

        assertThat(stageAge("after_produce").count()).isEqualTo(1L);
    }

    @Test
    void dispatch_liveRecordStampedByItsProducer_observesNoAppendTime() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        consumer.dispatch(
                List.of(stamped(10L, Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.CREATE_TIME)),
                replay);

        assertThat(stageAge("ingest_receipt").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").count()).isEqualTo(0L);
    }

    @Test
    void dispatch_liveRecordWithNoTimestamp_observesNoAppendTime() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));

        consumer.dispatch(List.of(stamped(10L, -1L, TimestampType.NO_TIMESTAMP_TYPE)), replay);

        assertThat(stageAge("ingest_receipt").count()).isEqualTo(1L);
        assertThat(stageAge("after_produce").count()).isEqualTo(0L);
    }

    @SuppressWarnings({"unchecked", "rawtypes"}) // the record is raw because the case is a value whose type breaks the consumer's declared one
    @Test
    void dispatch_historyRecordOfAnotherType_isSkippedAndTheNextIsHandled() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 9L, "0055/01216", "not a vehicle position");

        consumer.dispatch(List.of((ConsumerRecord<String, CleanVehiclePosition>) foreign, record(10L, 60.1699)), replay);

        assertThat(ingestReceiptCount()).isEqualTo(1.0);
    }

    @SuppressWarnings({"unchecked", "rawtypes"}) // a raw type, because the deserializer returns a record of the raw schema by its writer's schema
    @Test
    void dispatch_liveRecordOfTheRawSchema_isNeitherObservedNorHandedOn() {
        ReportHistoryRead replay = new ReportHistoryRead(Map.of(PARTITION, 10L));
        VehiclePosition uncleaned = new VehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                60.1699, 24.9384, 90, 5.5, 57);
        ConsumerRecord foreign = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", uncleaned);
        List<String> handedOn = new ArrayList<>();
        VehicleReportConsumer recording = consumer(
                stageAge, (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber()));

        recording.dispatch(List.of((ConsumerRecord<String, CleanVehiclePosition>) foreign), replay);

        assertThat(ingestReceiptCount()).isEqualTo(0.0);
        assertThat(handedOn).isEmpty();
    }

    // A name under .invalid never resolves (RFC 2606), so building the Kafka client fails each time.
    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void start_brokerNameDoesNotResolve_keepsRunningAndTriesAgain(CapturedOutput output)
            throws InterruptedException {
        VehicleReportConsumer unresolved = consumer(stageAge, "kafka.invalid:9092");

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
        VehicleReportConsumer unresolved = consumer(stageAge, "kafka.invalid:9092");
        unresolved.start();
        waitForTwoFailures(output);

        unresolved.stop();

        assertThat(unresolved.isRunning()).isFalse();
    }

    // The registry client's 500 and 503 reach the consumer inside Kafka's TimeoutException (kafka-schema-serializer 8.4.1).
    private static Stream<Named<KafkaException>> failuresOfARegistryThatDidNotAnswer() {
        return Stream.of(
                named("connection refused", decodeFailure(new ConnectException("Connection refused"))),
                named("unknown host", decodeFailure(new UnknownHostException("schema-registry"))),
                named("read timed out", decodeFailure(new SocketTimeoutException("Read timed out"))),
                named("registry answers 500", new TimeoutException(
                        "Error retrieving schema", new RestClientException("Internal Server Error", 500, 50001))),
                named("registry answers 503", new TimeoutException(
                        "Error retrieving schema", new RestClientException("Service Unavailable", 503, 50301))));
    }

    @ParameterizedTest
    @MethodSource("failuresOfARegistryThatDidNotAnswer")
    void isRegistryUnreachable_registryThatDidNotAnswer_isTrue(KafkaException failure) {
        boolean unreachable = VehicleReportConsumer.isRegistryUnreachable(failure);

        assertThat(unreachable).isTrue();
    }

    private static Stream<Named<KafkaException>> failuresThatReadingAgainCannotMend() {
        return Stream.of(
                named("schema id not found", decodeFailure(new RestClientException("Schema not found", 404, 40403))),
                named("status just below 500", decodeFailure(new RestClientException("Client closed request", 499, 49901))),
                named("truncated payload", decodeFailure(new EOFException())),
                named("garbage payload", decodeFailure(new InvalidNumberEncodingException("Invalid int encoding"))),
                named("no magic byte", decodeFailure(new IllegalArgumentException("Unknown magic byte!"))),
                named("no cause", new SerializationException("Error deserializing")));
    }

    @ParameterizedTest
    @MethodSource("failuresThatReadingAgainCannotMend")
    void isRegistryUnreachable_failureThatReadingAgainCannotMend_isFalse(KafkaException failure) {
        boolean unreachable = VehicleReportConsumer.isRegistryUnreachable(failure);

        assertThat(unreachable).isFalse();
    }

    private static SerializationException decodeFailure(Exception cause) {
        return new SerializationException("Error deserializing", cause);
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

    private VehicleReportConsumer consumer() {
        return consumer(stageAge);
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
