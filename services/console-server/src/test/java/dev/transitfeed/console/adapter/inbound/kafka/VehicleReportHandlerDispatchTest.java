package dev.transitfeed.console.adapter.inbound.kafka;

import static dev.transitfeed.console.testsupport.SseTestClient.WAIT;
import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.StopEvent;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * The path from a consumed record to its hand-off, on the application's own handler bean and read
 * back from the stream only. The context and its history are shared, so every case has vehicle
 * numbers of its own.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class VehicleReportHandlerDispatchTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final String STOP_TOPIC = "hfp.stop-event.v1";

    @LocalServerPort private int port;

    @Autowired private VehicleReportHandler handler;

    @Nested
    class WithAClientConnected {

        @Test
        void handle_historyThenLiveRecord_pushesTheLiveVehicleFirst() throws Exception {
            try (SseTestClient client = SseTestClient.open(port)) {
                handler.handle(record(9L, "70001"), true);

                handler.handle(record(10L, "70002"), false);

                SseFrameRecord first = client.awaitFrame(VehicleReportHandlerDispatchTest::isPosition, WAIT);
                assertThat(first.data()).contains("\"vehicle_number\":\"70002\"");
            }
        }

        @Test
        void handle_recordAfterOneWithNoValue_isPushedFirst() throws Exception {
            try (SseTestClient client = SseTestClient.open(port)) {
                handler.handle(new ConsumerRecord<String, CleanVehiclePosition>(TOPIC, 0, 10L, "0055/70004", null), false);

                handler.handle(record(11L, "70005"), false);

                SseFrameRecord first = client.awaitFrame(VehicleReportHandlerDispatchTest::isPosition, WAIT);
                assertThat(first.data()).contains("\"vehicle_number\":\"70005\"");
            }
        }

        @Test
        void handle_liveRecordAfterOneWithoutCoordinates_isPushedFirst() throws Exception {
            try (SseTestClient client = SseTestClient.open(port)) {
                handler.handle(record(10L, "70006", null, 24.9384), false);

                handler.handle(record(11L, "70007"), false);

                SseFrameRecord first = client.awaitFrame(VehicleReportHandlerDispatchTest::isPosition, WAIT);
                assertThat(first.data()).contains("\"vehicle_number\":\"70007\"");
            }
        }
    }

    @Nested
    class BeforeAClientConnects {

        @Test
        void handle_historyRecord_putsTheVehicleInItsBacklog() throws Exception {
            handler.handle(record(9L, "70003"), true);

            try (SseTestClient client = SseTestClient.open(port)) {
                SseFrameRecord backlog = client.awaitFrame(frame -> frame.event().equals("vehicle-backlog"), WAIT);
                assertThat(backlog.data()).contains("\"vehicle_number\":\"70003\"");
            }
        }

        @Test
        void handle_historyRecordWithoutCoordinates_leavesNothingInTheBacklog() throws Exception {
            handler.handle(record(8L, "70008", 60.1699, null), true);

            handler.handle(record(9L, "70009"), true);

            try (SseTestClient client = SseTestClient.open(port)) {
                SseFrameRecord backlog = client.awaitFrame(frame -> frame.event().equals("vehicle-backlog"), WAIT);
                assertThat(backlog.data()).contains("\"vehicle_number\":\"70009\"").doesNotContain("70008");
            }
        }
    }

    /** A handler of its own, so that both ports can be read; its observer is the real chain on a registry of its own. */
    @ParameterizedTest(name = "history {1}: {2}")
    @CsvSource({"70010, true, 70010 HISTORY", "70011, false, 70011 LIVE"})
    void handle_stopEvent_reachesOnlyTheStopPortWithItsOriginAndIsNotObserved(
            String vehicleNumber, boolean isHistory, String expected) {
        List<String> positions = new ArrayList<>();
        List<String> stops = new ArrayList<>();
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        VehicleReportHandler reading = new VehicleReportHandler(
                (report, origin) -> positions.add(report.vehicleId().vehicleNumber()),
                (event, origin) -> stops.add(event.vehicle().vehicleNumber() + " " + origin),
                new ObserveStageAgeService(new StageAgeMetrics(registry)),
                isReadWhole -> {});

        reading.handle(departure(vehicleNumber), isHistory);

        assertThat(stops).containsExactly(expected);
        assertThat(positions).isEmpty();
        assertThat(registry.get("stage.age").tag("stage", "ingest_receipt").timer().count()).isEqualTo(0L);
    }

    private static ConsumerRecord<String, StopEvent> departure(String vehicleNumber) {
        StopEvent value = StopEvent.newBuilder()
                .setEventType("DEP")
                .setOperatorId("0055")
                .setVehicleNumber(vehicleNumber)
                .setMode("bus")
                .setStopId("1020453")
                .setEventTime(Instant.parse("2026-11-25T10:00:00Z"))
                .setIngestTime(Instant.parse("2026-11-25T10:00:00.250Z"))
                .build();
        return new ConsumerRecord<>(STOP_TOPIC, 0, 9L, "0055/" + vehicleNumber, value);
    }

    private static boolean isPosition(SseFrameRecord frame) {
        return frame.event().equals("vehicle-position");
    }

    private static ConsumerRecord<String, CleanVehiclePosition> record(long offset, String vehicleNumber) {
        return record(offset, vehicleNumber, 60.1699, 24.9384);
    }

    private static ConsumerRecord<String, CleanVehiclePosition> record(
            long offset, String vehicleNumber, @Nullable Double latitude, @Nullable Double longitude) {
        CleanVehiclePosition value = new CleanVehiclePosition(
                "0055", vehicleNumber, null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                latitude, longitude, 90, 5.5, 57, 1);
        return new ConsumerRecord<>(TOPIC, 0, offset, "0055/" + vehicleNumber, value);
    }
}
