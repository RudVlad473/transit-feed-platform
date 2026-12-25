package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Named.named;

import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.VehiclePosition;
import io.micrometer.core.instrument.Timer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.apache.kafka.common.record.TimestampType;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

class VehicleReportHandlerTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
    /** One for the class: a second chain on the same registry would not own the staleness gauge. */
    private final ObserveStageAgePort stageAge = new ObserveStageAgeService(new StageAgeMetrics(registry));
    private final List<String> handedOn = new ArrayList<>();
    private final VehicleReportHandler handler = new VehicleReportHandler(
            (report, origin) -> handedOn.add(report.vehicleId().vehicleNumber() + " " + origin),
            (event, origin) -> handedOn.add(event.vehicle().vehicleNumber() + " " + origin),
            stageAge,
            isReadWhole -> {});

    @Nested
    class Observation {

        @ParameterizedTest(name = "history {0}, latitude {1}: {2} observed")
        @CsvSource({"true, 60.1699, 0", "false, 60.1699, 1", "false, , 1"})
        void handle_positionReport_isObservedOnlyWhenLive(boolean isHistory, @Nullable Double latitude, long observed) {
            ConsumerRecord<String, CleanVehiclePosition> report = record(10L, latitude);

            handler.handle(report, isHistory);

            assertThat(stageAge("ingest_receipt").count()).isEqualTo(observed);
        }

        @Test
        void handle_liveReportAfterOneWhoseObservationThrows_isObserved() {
            handler.handle(unrecordable(10L), false);

            handler.handle(record(11L, 60.1699), false);

            assertThat(registry.get("staleness.seconds").gauge().value()).isNotNaN();
        }

        @Test
        void handle_liveReportStampedByTheBroker_observesItsEventTimeIngestTimeAndAppendTime() {
            ConsumerRecord<String, CleanVehiclePosition> report =
                    stamped(Instant.parse("2026-11-25T10:00:00.400Z").toEpochMilli(), TimestampType.LOG_APPEND_TIME);

            handler.handle(report, false);

            assertThat(stageAge("ingest_receipt").totalTime(TimeUnit.SECONDS)).isEqualTo(0.25);
            assertThat(stageAge("after_produce").count()).isEqualTo(1L);
            assertThat(stageAge("after_produce").totalTime(TimeUnit.SECONDS)).isEqualTo(0.4);
        }

        @Test
        void handle_liveReportStampedByTheBrokerAtEpochZero_observesTheEpochAsItsAppendTime() {
            ConsumerRecord<String, CleanVehiclePosition> report = stamped(0L, TimestampType.LOG_APPEND_TIME);

            handler.handle(report, false);

            assertThat(stageAge("after_produce").count()).isEqualTo(1L);
        }

        @ParameterizedTest(name = "timestamp {0} of type {1}")
        @CsvSource({"1795600800400, CREATE_TIME", "-1, NO_TIMESTAMP_TYPE"})
        void handle_liveReportWithNoAppendTime_observesNoAppendTime(long timestamp, TimestampType type) {
            ConsumerRecord<String, CleanVehiclePosition> report = stamped(timestamp, type);

            handler.handle(report, false);

            assertThat(stageAge("ingest_receipt").count()).isEqualTo(1L);
            assertThat(stageAge("after_produce").count()).isEqualTo(0L);
        }
    }

    @Nested
    class HandOff {

        @ParameterizedTest(name = "history {0}: {1}")
        @CsvSource({"true, 01216 HISTORY", "false, 01216 LIVE"})
        void handle_positionReport_isTakenAndHandedOnWithItsOrigin(boolean isHistory, String expected) {
            ConsumerRecord<String, CleanVehiclePosition> report = record(10L, 60.1699);

            boolean taken = handler.handle(report, isHistory);

            assertThat(taken).isTrue();
            assertThat(handedOn).containsExactly(expected);
        }

        // Taken, so the consumer counts it in its replay line, though no port is handed anything.
        @Test
        void handle_positionReportWithNoLatitude_isTakenAndHandsNothingOn() {
            ConsumerRecord<String, CleanVehiclePosition> noCoordinates = record(10L, null);

            boolean taken = handler.handle(noCoordinates, true);

            assertThat(taken).isTrue();
            assertThat(handedOn).isEmpty();
        }

        @Test
        void handle_liveReportWhoseObservationThrows_isStillHandedOn() {
            ConsumerRecord<String, CleanVehiclePosition> report = unrecordable(10L);

            boolean taken = handler.handle(report, false);

            assertThat(taken).isTrue();
            assertThat(registry.get("staleness.seconds").gauge().value()).isNaN();
            assertThat(handedOn).containsExactly("01216 LIVE");
        }

        private static Stream<Named<Object>> valuesThatAreNeitherReportNorStopEvent() {
            VehiclePosition uncleaned = new VehiclePosition(
                    "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                    Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                    60.1699, 24.9384, 90, 5.5, 57);
            return Stream.of(
                    named("no value", null),
                    named("a string", "not a vehicle position"),
                    named("a record of the raw schema", uncleaned));
        }

        @ParameterizedTest
        @MethodSource("valuesThatAreNeitherReportNorStopEvent")
        void handle_valueThatIsNeitherReportNorStopEvent_isSkippedAndNotObserved(@Nullable Object value) {
            ConsumerRecord<String, Object> foreign = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/01216", value);

            boolean taken = handler.handle(foreign, false);

            assertThat(taken).isFalse();
            assertThat(handedOn).isEmpty();
            assertThat(stageAge("ingest_receipt").count()).isEqualTo(0L);
        }
    }

    private static ConsumerRecord<String, CleanVehiclePosition> stamped(long timestamp, TimestampType type) {
        CleanVehiclePosition value = new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                60.1699, 24.9384, 90, 5.5, 57, 1);
        return new ConsumerRecord<>(
                TOPIC, 0, 10L, timestamp, type, -1, -1, "0055/01216", value, new RecordHeaders(), Optional.empty());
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

    private Timer stageAge(String stage) {
        return registry.get("stage.age").tag("stage", stage).timer();
    }
}
