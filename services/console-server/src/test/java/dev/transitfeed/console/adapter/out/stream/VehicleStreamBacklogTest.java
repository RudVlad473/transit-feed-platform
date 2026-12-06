package dev.transitfeed.console.adapter.out.stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.testsupport.PushContract;
import dev.transitfeed.console.testsupport.SamplePositions;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.SseTestClient.Frame;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.NestedTestConfiguration;
import org.springframework.test.context.NestedTestConfiguration.EnclosingConfiguration;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            // Large enough that the race case never drops a live item of a client that reads a few dozen.
            "platform.stream.queue-capacity=20000",
            // Every published report is kept, whatever the default spacing; RecentPositionsBufferTest holds the thinning.
            "platform.backlog.min-point-spacing=0s",
        })
class VehicleStreamBacklogTest {

    private static final Duration WAIT = Duration.ofSeconds(5);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Instant TEN = Instant.parse("2026-11-25T10:00:00Z");
    private static final long PUBLISH_PAUSE_NANOS = 20_000;
    private static final int CONNECTIONS = 60;
    private static final int LIVE_EVENTS_READ = 30;

    @LocalServerPort private int port;

    @Autowired private VehicleStreamBroadcaster broadcaster;

    private static boolean isPosition(Frame frame) {
        return frame.event().equals("vehicle-position");
    }

    private static JsonNode vehicleOf(JsonNode backlog, String vehicleNumber) {
        for (JsonNode vehicle : backlog.get("vehicles")) {
            if (vehicle.get("vehicle_number").asText().equals(vehicleNumber)) {
                return vehicle;
            }
        }
        throw new AssertionError("no vehicle " + vehicleNumber + " in the backlog");
    }

    @Test
    void connect_afterReportsWerePublished_firstEventIsTheBacklogWithTheirPoints() throws Exception {
        broadcaster.publish(SamplePositions.report("BL001", TEN, 60.1, 24.9));
        broadcaster.publish(SamplePositions.report("BL001", TEN.plusSeconds(1), 60.2, 25.0));

        try (SseTestClient client = SseTestClient.open(port)) {
            Frame first = client.nextFrame(WAIT);

            assertThat(first.event()).isEqualTo("vehicle-backlog");
            assertThat(PushContract.backlogViolations(first.data())).isEmpty();
            JsonNode vehicle = vehicleOf(JSON.readTree(first.data()), "BL001");
            assertThat(vehicle.get("operator_id").asText()).isEqualTo("0055");
            assertThat(vehicle.get("mode").asText()).isEqualTo("bus");
            assertThat(vehicle.get("points").toString()).isEqualTo("[[1795600800000,60.1,24.9],[1795600801000,60.2,25.0]]");
        }
    }

    @Test
    void remember_reportOfHistory_appearsInTheBacklogOfTheNextConnection() throws Exception {
        broadcaster.remember(SamplePositions.report("RM003", TEN, 60.3, 25.3));

        try (SseTestClient client = SseTestClient.open(port)) {
            Frame first = client.nextFrame(WAIT);

            assertThat(first.event()).isEqualTo("vehicle-backlog");
            assertThat(vehicleOf(JSON.readTree(first.data()), "RM003").get("points").toString())
                    .isEqualTo("[[1795600800000,60.3,25.3]]");
        }
    }

    @Test
    void remember_reportOfHistory_isNotSentLiveToAConnectedClientButAFollowingPublishIs() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            client.nextFrame(WAIT);

            broadcaster.remember(SamplePositions.report("RM001", TEN, 60.1, 24.9));
            broadcaster.publish(SamplePositions.report("RM002", TEN, 60.2, 25.0));
            Frame live = client.awaitFrame(VehicleStreamBacklogTest::isPosition, WAIT);

            assertThat(JSON.readTree(live.data()).get("vehicle_number").asText()).isEqualTo("RM002");
        }
    }

    @Test
    void connect_whileReportsArePublishedContinuously_backlogAndLiveEventsMeetWithoutGapOrRepeat() throws Exception {
        List<String> vehicles = List.of("RC1", "RC2", "RC3");
        Instant base = Instant.parse("2026-11-26T00:00:00Z");
        AtomicLong steps = new AtomicLong();
        Thread publisher =
                Thread.ofPlatform()
                        .name("race-publisher")
                        .unstarted(
                                () -> {
                                    while (!Thread.currentThread().isInterrupted()) {
                                        long step = steps.get();
                                        for (String vehicle : vehicles) {
                                            broadcaster.publish(
                                                    SamplePositions.report(vehicle, base.plusSeconds(step), 60.0, 24.0));
                                        }
                                        steps.incrementAndGet();
                                        LockSupport.parkNanos(PUBLISH_PAUSE_NANOS);
                                    }
                                });
        publisher.start();
        try {
            await().atMost(WAIT).until(() -> steps.get() >= 1);

            for (int connection = 0; connection < CONNECTIONS; connection++) {
                try (SseTestClient client = SseTestClient.open(port)) {
                    Frame first = client.nextFrame(WAIT);
                    assertThat(first.event()).as("connection %d", connection).isEqualTo("vehicle-backlog");
                    JsonNode backlog = JSON.readTree(first.data());
                    Map<String, Long> expectedNext = new HashMap<>();
                    for (String vehicle : vehicles) {
                        JsonNode points = vehicleOf(backlog, vehicle).get("points");
                        expectedNext.put(vehicle, points.get(points.size() - 1).get(0).asLong() + 1000);
                    }

                    for (int live = 0; live < LIVE_EVENTS_READ; live++) {
                        JsonNode event = JSON.readTree(client.awaitFrame(VehicleStreamBacklogTest::isPosition, WAIT).data());
                        String vehicle = event.get("vehicle_number").asText();
                        long eventMillis = Instant.parse(event.get("event_time").asText()).toEpochMilli();
                        assertThat(eventMillis)
                                .as("connection %d, live event %d of %s", connection, live, vehicle)
                                .isEqualTo(expectedNext.get(vehicle));
                        expectedNext.put(vehicle, eventMillis + 1000);
                    }
                }
            }
        } finally {
            publisher.interrupt();
            publisher.join(Duration.ofSeconds(5));
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=2", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetSmallerThanTheBacklog {

        @LocalServerPort private int budgetPort;

        @Autowired private VehicleStreamBroadcaster budgetBroadcaster;

        @Test
        void connect_backlogOfThreePointsAgainstABudgetOfTwo_gets503() throws Exception {
            budgetBroadcaster.publish(SamplePositions.report("BG001", TEN, 60.1, 24.9));
            budgetBroadcaster.publish(SamplePositions.report("BG001", TEN.plusSeconds(1), 60.2, 25.0));
            budgetBroadcaster.publish(SamplePositions.report("BG001", TEN.plusSeconds(2), 60.3, 25.1));

            try (SseTestClient client = SseTestClient.open(budgetPort)) {
                assertThat(client.status()).isEqualTo(503);
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=4", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetOfOneBacklogAndAHalf {

        @LocalServerPort private int budgetPort;

        @Autowired private VehicleStreamBroadcaster budgetBroadcaster;

        @Test
        void connect_afterAnEarlierConnectionsBacklogWasSent_isAdmittedAgain() throws Exception {
            budgetBroadcaster.publish(SamplePositions.report("BG002", TEN, 60.1, 24.9));
            budgetBroadcaster.publish(SamplePositions.report("BG002", TEN.plusSeconds(1), 60.2, 25.0));
            budgetBroadcaster.publish(SamplePositions.report("BG002", TEN.plusSeconds(2), 60.3, 25.1));

            try (SseTestClient first = SseTestClient.open(budgetPort)) {
                Frame backlog = first.nextFrame(WAIT);

                assertThat(backlog.event()).isEqualTo("vehicle-backlog");
                // The first connection stays open: what frees its points is the end of the send, not the disconnect.
                await().atMost(WAIT)
                        .until(
                                () -> {
                                    try (SseTestClient second = SseTestClient.open(budgetPort)) {
                                        return second.status() == 200;
                                    }
                                });
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=3", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetEqualToTheBacklog {

        @LocalServerPort private int budgetPort;

        @Autowired private VehicleStreamBroadcaster budgetBroadcaster;

        @Test
        void connect_backlogOfThreePointsAgainstABudgetOfThree_isAdmitted() throws Exception {
            budgetBroadcaster.publish(SamplePositions.report("BG003", TEN, 60.1, 24.9));
            budgetBroadcaster.publish(SamplePositions.report("BG003", TEN.plusSeconds(1), 60.2, 25.0));
            budgetBroadcaster.publish(SamplePositions.report("BG003", TEN.plusSeconds(2), 60.3, 25.1));

            try (SseTestClient client = SseTestClient.open(budgetPort)) {
                assertThat(client.status()).isEqualTo(200);
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = "platform.stream.max-emitters=100")
    class WithNothingPublished {

        @LocalServerPort private int emptyPort;

        @Test
        void connect_nothingWasPublished_firstEventIsAnEmptyBacklog() throws Exception {
            try (SseTestClient client = SseTestClient.open(emptyPort)) {
                Frame first = client.nextFrame(WAIT);

                assertThat(first.event()).isEqualTo("vehicle-backlog");
                assertThat(first.data()).isEqualTo("{\"vehicles\":[]}");
            }
        }
    }
}
