package dev.transitfeed.console.adapter.outbound.stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * Viewers that attach while reports are being published lose no report and see none twice: the
 * backlog and the live events of every viewer meet at one point. The queue capacity differs from
 * VehicleStreamBroadcasterBacklogTest's so that this class gets its own context and its own playhead.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "platform.stream.queue-capacity=20001",
            "platform.backlog.min-point-spacing=0s",
        })
class VehicleStreamBroadcasterSubscribeDuringPublishTest {

    private static final Duration RACE_WAIT = Duration.ofSeconds(10);
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Instant BASE = Instant.parse("2026-11-26T00:00:00Z");
    private static final List<String> VEHICLES = List.of("SD1", "SD2", "SD3");
    private static final long PUBLISH_PAUSE_NANOS = 20_000;
    private static final int VIEWERS_AT_ONCE = 4;
    private static final int CONNECTIONS_PER_VIEWER = 10;
    private static final int LIVE_EVENTS_READ = 20;

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Test
    void connect_severalViewersWhileReportsArePublished_eachSeesEveryReportOnceAcrossBacklogAndLive() throws Exception {
        AtomicLong steps = new AtomicLong();
        Thread publisher =
                Thread.ofPlatform()
                        .name("subscribe-race-publisher")
                        .unstarted(
                                () -> {
                                    while (!Thread.currentThread().isInterrupted()) {
                                        long step = steps.get();
                                        for (String vehicle : VEHICLES) {
                                            positions.handle(
                                                    SamplePositionFactory.report(vehicle, BASE.plusSeconds(step), 60.0, 24.0),
                                                    OriginEnum.LIVE);
                                        }
                                        steps.incrementAndGet();
                                        LockSupport.parkNanos(PUBLISH_PAUSE_NANOS);
                                    }
                                });
        ConcurrentLinkedQueue<String> problems = new ConcurrentLinkedQueue<>();
        ExecutorService viewers = Executors.newFixedThreadPool(
                VIEWERS_AT_ONCE, Thread.ofPlatform().name("subscribe-race-viewer-", 0).factory());
        int liveEventsChecked = 0;
        publisher.start();
        try {
            await().atMost(RACE_WAIT).until(() -> steps.get() >= 1);

            List<Future<Integer>> attached = new ArrayList<>();
            for (int viewer = 0; viewer < VIEWERS_AT_ONCE; viewer++) {
                int number = viewer;
                attached.add(viewers.submit(() -> attachRepeatedly(number, problems)));
            }
            // get() rethrows what ended a viewer, a timeout of the test client included, and a viewer
            // that is still running fails here too.
            for (Future<Integer> viewer : attached) {
                liveEventsChecked += viewer.get(90, TimeUnit.SECONDS);
            }
        } finally {
            viewers.shutdownNow();
            publisher.interrupt();
            publisher.join(Duration.ofSeconds(5));
        }

        assertThat(problems).isEmpty();
        // Viewers times connections per viewer times live events per connection, stated as a literal.
        assertThat(liveEventsChecked).isEqualTo(800);
    }

    /** Returns how many live events it checked. */
    private int attachRepeatedly(int viewer, ConcurrentLinkedQueue<String> problems)
            throws IOException, InterruptedException {
        int checked = 0;
        for (int connection = 0; connection < CONNECTIONS_PER_VIEWER; connection++) {
            String who = "viewer " + viewer + ", connection " + connection;
            try (SseTestClient client = SseTestClient.open(port)) {
                SseFrameRecord first = client.nextFrame(RACE_WAIT);
                if (!first.event().equals("vehicle-backlog")) {
                    problems.add(who + ": the first event was " + first.event());
                    return checked;
                }
                Map<String, Long> expectedNext = lastBacklogPointPlusOneSecond(JSON.readTree(first.data()));
                for (int live = 0; live < LIVE_EVENTS_READ; live++) {
                    JsonNode event =
                            JSON.readTree(
                                    client.awaitFrame(frame -> frame.event().equals("vehicle-position"), RACE_WAIT).data());
                    String vehicle = event.get("vehicle_number").asText();
                    long eventMillis = Instant.parse(event.get("event_time").asText()).toEpochMilli();
                    Long expected = expectedNext.get(vehicle);
                    if (expected == null || eventMillis != expected) {
                        problems.add(
                                who + ", live event " + live + " of " + vehicle + ": got " + eventMillis
                                        + ", expected " + expected);
                        return checked;
                    }
                    expectedNext.put(vehicle, eventMillis + 1000);
                    checked++;
                }
            }
        }
        return checked;
    }

    private static Map<String, Long> lastBacklogPointPlusOneSecond(JsonNode backlog) {
        Map<String, Long> expectedNext = new HashMap<>();
        for (JsonNode vehicle : backlog.get("vehicles")) {
            JsonNode points = vehicle.get("points");
            expectedNext.put(
                    vehicle.get("vehicle_number").asText(), points.get(points.size() - 1).get(0).asLong() + 1000);
        }
        return expectedNext;
    }
}
