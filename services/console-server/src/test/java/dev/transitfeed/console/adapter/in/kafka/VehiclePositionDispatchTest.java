package dev.transitfeed.console.adapter.in.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.SseTestClient.Frame;
import dev.transitfeed.events.CleanVehiclePosition;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * The path from a consumed record to its hand-off, on the application's own consumer bean and read
 * back from the stream only. Offsets below 10 are history. The context and its history are shared,
 * so every case has vehicle numbers of its own.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class VehiclePositionDispatchTest {

    private static final Duration WAIT = Duration.ofSeconds(5);
    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final long END_OFFSET_AT_START_UP = 10L;

    @LocalServerPort private int port;

    @Autowired private VehiclePositionConsumer consumer;

    @Test
    void dispatch_historyThenLiveRecordWithAClientConnected_pushesTheLiveVehicleFirst() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            HistoryBacklogRead replay = replay();
            List<ConsumerRecord<String, CleanVehiclePosition>> records = List.of(record(9L, "70001"), record(10L, "70002"));

            consumer.dispatch(records, replay);

            Frame first = client.awaitFrame(VehiclePositionDispatchTest::isPosition, WAIT);
            assertThat(first.data()).contains("\"vehicle_number\":\"70002\"");
        }
    }

    @Test
    void dispatch_historyRecordBeforeAClientConnects_putsTheVehicleInItsBacklog() throws Exception {
        HistoryBacklogRead replay = replay();
        List<ConsumerRecord<String, CleanVehiclePosition>> records = List.of(record(9L, "70003"));

        consumer.dispatch(records, replay);

        try (SseTestClient client = SseTestClient.open(port)) {
            Frame backlog = client.awaitFrame(frame -> frame.event().equals("vehicle-backlog"), WAIT);
            assertThat(backlog.data()).contains("\"vehicle_number\":\"70003\"");
        }
    }

    @Test
    void dispatch_recordWithNoValue_skipsItAndPushesTheNext() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            HistoryBacklogRead replay = replay();
            ConsumerRecord<String, CleanVehiclePosition> noValue = new ConsumerRecord<>(TOPIC, 0, 10L, "0055/70004", null);
            List<ConsumerRecord<String, CleanVehiclePosition>> records = List.of(noValue, record(11L, "70005"));

            consumer.dispatch(records, replay);

            Frame first = client.awaitFrame(VehiclePositionDispatchTest::isPosition, WAIT);
            assertThat(first.data()).contains("\"vehicle_number\":\"70005\"");
        }
    }

    @Test
    void dispatch_liveRecordWithoutCoordinates_isSkippedAndTheNextIsPushed() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            HistoryBacklogRead replay = replay();
            List<ConsumerRecord<String, CleanVehiclePosition>> records =
                    List.of(record(10L, "70006", null, 24.9384), record(11L, "70007"));

            consumer.dispatch(records, replay);

            Frame first = client.awaitFrame(VehiclePositionDispatchTest::isPosition, WAIT);
            assertThat(first.data()).contains("\"vehicle_number\":\"70007\"");
        }
    }

    @Test
    void dispatch_historyRecordWithoutCoordinates_isSkippedAndLeavesNothingInTheBacklog() throws Exception {
        HistoryBacklogRead replay = replay();
        List<ConsumerRecord<String, CleanVehiclePosition>> records =
                List.of(record(8L, "70008", 60.1699, null), record(9L, "70009"));

        consumer.dispatch(records, replay);

        try (SseTestClient client = SseTestClient.open(port)) {
            Frame backlog = client.awaitFrame(frame -> frame.event().equals("vehicle-backlog"), WAIT);
            assertThat(backlog.data()).contains("\"vehicle_number\":\"70009\"").doesNotContain("70008");
        }
    }

    private static HistoryBacklogRead replay() {
        return new HistoryBacklogRead(Map.of(new TopicPartition(TOPIC, 0), END_OFFSET_AT_START_UP));
    }

    private static boolean isPosition(Frame frame) {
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
