package dev.transitfeed.console.adapter.outbound.stream;

import static dev.transitfeed.console.testsupport.SseTestClient.WAIT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.NestedTestConfiguration;
import org.springframework.test.context.NestedTestConfiguration.EnclosingConfiguration;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "platform.stream.heartbeat-interval=300ms",
            "platform.stream.send-timeout=1s",
            "platform.stream.queue-capacity=32",
            // Tomcat's write timeout is what ends a send that is stuck on a client that never reads.
            "server.tomcat.connection-timeout=2s",
        })
class VehicleStreamBroadcasterTest {

    private static final ObjectMapper JSON = new ObjectMapper();

    @LocalServerPort private int port;

    @Autowired private VehicleStreamBroadcaster broadcaster;

    @Autowired private HandlePositionReportPort positions;

    /** The context is shared, and a stalled client of an earlier test is released only after its timeouts. */
    @BeforeEach
    void noSubscribersLeftFromAnEarlierTest() {
        await().atMost(Duration.ofSeconds(30)).until(() -> broadcaster.subscriberCount() == 0);
    }

    @Test
    void heartbeat_idleConnection_arrivesAgainWithinTheInterval() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {

            // The first heartbeat opens the stream at once; the scheduled ones follow every 300 ms,
            // the first of them at any point within that interval.
            SseFrameRecord opening = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
            SseFrameRecord scheduled = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, Duration.ofSeconds(1));
            long scheduledAt = System.nanoTime();
            SseFrameRecord following = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, Duration.ofSeconds(1));
            Duration interval = Duration.ofNanos(System.nanoTime() - scheduledAt);

            assertThat(opening.comment()).isEqualTo("heartbeat");
            assertThat(scheduled.comment()).isEqualTo("heartbeat");
            assertThat(following.comment()).isEqualTo("heartbeat");
            // A floor as well as a ceiling: two scheduled heartbeats are one interval apart, not at once.
            assertThat(interval).isBetween(Duration.ofMillis(150), Duration.ofMillis(900));
        }
    }

    @Test
    void slowClient_neverReading_doesNotDelayAnotherClient() throws Exception {
        int before = broadcaster.subscriberCount();
        try (Socket stalled = openClientThatNeverReads(port);
                SseTestClient reader = SseTestClient.open(port)) {
            reader.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
            await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before + 2);

            publishUntilTheStalledClientsSendBlocks();
            positions.handle(SamplePositionFactory.report("MARKER", null), OriginEnum.LIVE);
            SseFrameRecord marker =
                    reader.awaitFrame(
                            frame -> frame.data().contains("\"vehicle_number\":\"MARKER\""), Duration.ofSeconds(2));

            assertThat(marker.event()).isEqualTo("vehicle-position");
        }
    }

    @Test
    void slowClient_neverReading_isClosedAndItsSlotInTheCapGivenBack() throws Exception {
        int before = broadcaster.subscriberCount();
        try (Socket stalled = openClientThatNeverReads(port)) {
            await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before + 1);

            publishUntilTheStalledClientsSendBlocks();

            // The stalled client's stream is closed by the watchdog and Tomcat's write timeout, and
            // its slot in the cap is given back only then.
            await().atMost(Duration.ofSeconds(30)).until(() -> broadcaster.subscriberCount() == before);
        }
    }

    @Test
    void heartbeat_clientThatDisconnected_isRemovedWhenTheNextSendFails() throws Exception {
        int before = broadcaster.subscriberCount();
        SseTestClient client = SseTestClient.open(port);
        client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
        await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before + 1);

        client.close();

        // Nothing is published: only the 300 ms heartbeat can discover that the connection is gone.
        await().atMost(Duration.ofSeconds(10)).until(() -> broadcaster.subscriberCount() == before);
    }

    @Test
    void queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest() throws Exception {
        int before = broadcaster.subscriberCount();
        try (Socket stalled = openClientThatNeverReads(port)) {
            await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before + 1);

            String bulky = "x".repeat(100_000);
            int published = 300;
            for (int i = 0; i < published; i++) {
                positions.handle(SamplePositionFactory.report(String.format("S%03d", i), bulky), OriginEnum.LIVE);
            }
            positions.handle(SamplePositionFactory.report("MARKER", null), OriginEnum.LIVE);

            stalled.setSoTimeout(5_000);
            List<String> received = new ArrayList<>();
            BufferedReader reader =
                    new BufferedReader(new InputStreamReader(stalled.getInputStream(), StandardCharsets.UTF_8));
            Pattern vehicle = Pattern.compile("\"vehicle_number\":\"([^\"]+)\"");
            String event = "message";
            String line = reader.readLine();
            while (line != null && !received.contains("MARKER")) {
                Matcher matcher = vehicle.matcher(line);
                if (line.startsWith("event:")) {
                    event = line.substring("event:".length()).trim();
                } else if (event.equals("vehicle-position") && line.startsWith("data:") && matcher.find()) {
                    received.add(matcher.group(1));
                }
                line = reader.readLine();
            }

            assertThat(received).endsWith("MARKER");
            assertThat(received).as("a bounded queue dropped the superseded events").hasSizeLessThan(published / 2);
            assertThat(received.subList(0, received.size() - 1))
                    .as("what survives is in order")
                    .isSorted();
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.stream.emitter-timeout=1s", "platform.stream.heartbeat-interval=1h"})
    class EmitterLifetime {

        @LocalServerPort private int lifetimePort;

        @Autowired private VehicleStreamBroadcaster lifetimeBroadcaster;

        @Test
        void emitterTimeout_connectionOutlivesIt_isEndedAndReleased() throws Exception {
            try (SseTestClient client = SseTestClient.open(lifetimePort)) {
                client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
                // A floor: the stream is still registered right after it opened.
                assertThat(lifetimeBroadcaster.subscriberCount()).isEqualTo(1);

                // No heartbeat can remove it (interval 1 h): only the finite emitter timeout can.
                await().atMost(Duration.ofSeconds(10)).until(() -> lifetimeBroadcaster.subscriberCount() == 0);
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = "platform.stream.max-emitters=2")
    class EmitterCap {

        @LocalServerPort private int capPort;

        @Test
        void subscribe_thirdConnectionBeyondCapOfTwo_gets503AndRetryAfter() throws Exception {
            try (SseTestClient first = SseTestClient.open(capPort);
                    SseTestClient second = SseTestClient.open(capPort);
                    SseTestClient third = SseTestClient.open(capPort)) {

                assertThat(first.status()).isEqualTo(200);
                assertThat(second.status()).isEqualTo(200);
                assertThat(third.status()).isEqualTo(503);
                assertThat(third.response().headers().firstValue("Retry-After")).contains("5");
            }
        }
    }

    /**
     * The watchdog alone: a send pool of one and a Tomcat write timeout far above the test's wait, so
     * neither a second permit nor the container can free the stalled send; only the watchdog giving the
     * permit back lets the other client's events through.
     */
    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {
                "platform.stream.send-pool-size=1",
                "platform.stream.send-timeout=1s",
                "platform.stream.heartbeat-interval=300ms",
                "server.tomcat.connection-timeout=120s",
            })
    class SendWatchdog {

        @LocalServerPort private int watchdogPort;

        @Autowired private VehicleStreamBroadcaster watchdogBroadcaster;

        @Autowired private HandlePositionReportPort watchdogPositions;

        @Test
        void send_stuckOnAClientThatNeverReads_isGivenUpSoAnotherClientStillReceives() throws Exception {
            try (Socket stalled = openClientThatNeverReads(watchdogPort);
                    SseTestClient reader = SseTestClient.open(watchdogPort)) {
                reader.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
                await().atMost(WAIT).until(() -> watchdogBroadcaster.subscriberCount() == 2);

                String bulky = "x".repeat(100_000);
                for (int i = 0; i < 400; i++) {
                    watchdogPositions.handle(SamplePositionFactory.report("W" + i, bulky), OriginEnum.LIVE);
                    Thread.sleep(2);
                }
                watchdogPositions.handle(SamplePositionFactory.report("MARKER", null), OriginEnum.LIVE);

                // The send timeout is 1 s; without the watchdog the one permit stays held until Tomcat's 120 s.
                SseFrameRecord marker =
                        reader.awaitFrame(
                                frame -> frame.data().contains("\"vehicle_number\":\"MARKER\""),
                                Duration.ofSeconds(15));
                assertThat(marker.event()).isEqualTo("vehicle-position");
            }
        }
    }

    /** Each case gets its own context, since the halt state's clock only runs forward. */
    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            // The halt sweep runs once per retention, and these cases' times are set against 180 s.
            properties = "platform.backlog.retention=180s")
    @DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
    class Halts {

        private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");
        private static final VehicleIdRecord TRAM = new VehicleIdRecord("0055", "01216");
        private static final VehicleIdRecord OTHER = new VehicleIdRecord("0055", "00901");

        @LocalServerPort private int haltPort;

        @Autowired private HandleStopEventPort haltStops;

        @Autowired private HandlePositionReportPort haltPositions;

        @Test
        void publish_theSameLiveArrivalTwice_sendsOneVehicleHaltEventToEveryClient() throws Exception {
            try (SseTestClient first = openedClient(haltPort);
                    SseTestClient second = openedClient(haltPort)) {
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
                haltPositions.handle(SamplePositionFactory.report("SENTINEL", SIX, 60.1, 24.9), OriginEnum.LIVE);

                for (SseTestClient client : List.of(first, second)) {
                    List<SseFrameRecord> halts = haltFramesBeforeTheSentinel(client);
                    assertThat(halts).hasSize(1);
                    assertThat(PushContractValidator.haltViolations(halts.get(0).data())).isEmpty();
                    assertThat(JSON.readTree(halts.get(0).data()))
                            .isEqualTo(JSON.readTree(
                                    """
                                    {"operator_id":"0055","vehicle_number":"01216","mode":"tram","halted":true,
                                     "event_time":"2026-12-07T18:00:00Z","latitude":60.17,"longitude":24.94}
                                    """));
                }
            }
        }

        @Test
        void publish_departureOfAHaltWithoutCoordinates_sendsNullsThatMatchTheContract() throws Exception {
            try (SseTestClient client = openedClient(haltPort)) {
                haltStops.handle(
                        new StopEventRecord(TRAM, StopEventTypeEnum.ARRIVAL, "tram", SIX, SIX, null, null), OriginEnum.LIVE);
                haltStops.handle(
                        new StopEventRecord(
                                TRAM, StopEventTypeEnum.DEPARTURE, "tram", SIX.plusSeconds(30), SIX.plusSeconds(30), null, null),
                        OriginEnum.LIVE);
                haltPositions.handle(SamplePositionFactory.report("SENTINEL", SIX, 60.1, 24.9), OriginEnum.LIVE);

                List<SseFrameRecord> halts = haltFramesBeforeTheSentinel(client);

                assertThat(halts).hasSize(2);
                assertThat(PushContractValidator.haltViolations(halts.get(1).data())).isEmpty();
                assertThat(JSON.readTree(halts.get(1).data()))
                        .isEqualTo(JSON.readTree(
                                """
                                {"operator_id":"0055","vehicle_number":"01216","mode":"tram","halted":false,
                                 "event_time":"2026-12-07T18:00:30Z","latitude":null,"longitude":null}
                                """));
            }
        }

        @Test
        void remember_historyArrival_sendsNothingButTheLaterLiveDepartureEndsThatHalt() throws Exception {
            try (SseTestClient client = openedClient(haltPort)) {
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.HISTORY);
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.DEPARTURE, SIX.plusSeconds(30)), OriginEnum.LIVE);
                haltPositions.handle(SamplePositionFactory.report("SENTINEL", SIX, 60.1, 24.9), OriginEnum.LIVE);

                List<SseFrameRecord> halts = haltFramesBeforeTheSentinel(client);

                assertThat(halts).extracting(halt -> haltedOf(halt)).containsExactly(false);
            }
        }

        /** The other Vehicle's stop event is later than the retention after the Arrival, so it brings a sweep. */
        @Test
        void publish_departureAfterLivePositionsThroughAHaltLongerThanTheRetention_sendsTheEnd() throws Exception {
            try (SseTestClient client = openedClient(haltPort)) {
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
                for (int second = 3; second <= 240; second += 3) {
                    haltPositions.handle(
                            SamplePositionFactory.report("01216", SIX.plusSeconds(second), 60.17, 24.94), OriginEnum.LIVE);
                }
                haltStops.handle(stopEvent(OTHER, StopEventTypeEnum.ARRIVAL, SIX.plusSeconds(210)), OriginEnum.LIVE);

                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.DEPARTURE, SIX.plusSeconds(245)), OriginEnum.LIVE);
                haltPositions.handle(SamplePositionFactory.report("SENTINEL", SIX.plusSeconds(245), 60.1, 24.9), OriginEnum.LIVE);

                assertThat(haltFramesBeforeTheSentinel(client))
                        .filteredOn(halt -> halt.data().contains("\"vehicle_number\":\"01216\""))
                        .extracting(halt -> haltedOf(halt))
                        .containsExactly(true, false);
            }
        }

        @Test
        void publish_departureAfterRememberedPositionsThroughAHaltLongerThanTheRetention_sendsTheEnd() throws Exception {
            try (SseTestClient client = openedClient(haltPort)) {
                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.HISTORY);
                for (int second = 3; second <= 240; second += 3) {
                    haltPositions.handle(
                            SamplePositionFactory.report("01216", SIX.plusSeconds(second), 60.17, 24.94), OriginEnum.HISTORY);
                }
                haltStops.handle(stopEvent(OTHER, StopEventTypeEnum.ARRIVAL, SIX.plusSeconds(210)), OriginEnum.HISTORY);

                haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.DEPARTURE, SIX.plusSeconds(245)), OriginEnum.LIVE);
                haltPositions.handle(SamplePositionFactory.report("SENTINEL", SIX.plusSeconds(245), 60.1, 24.9), OriginEnum.LIVE);

                assertThat(haltFramesBeforeTheSentinel(client))
                        .extracting(halt -> haltedOf(halt))
                        .containsExactly(false);
            }
        }

        @Test
        void haltContract_messageWithAnExtraKey_isRefused() {
            String extra =
                    """
                    {"operator_id":"0055","vehicle_number":"01216","mode":"tram","halted":true,
                     "event_time":"2026-12-07T18:00:00Z","latitude":60.17,"longitude":24.94,"stop_id":"1010101"}
                    """;

            List<String> violations = PushContractValidator.haltViolations(extra);

            assertThat(violations).singleElement().asString().contains("stop_id");
        }

        private static StopEventRecord stopEvent(VehicleIdRecord vehicle, StopEventTypeEnum type, Instant eventTime) {
            return new StopEventRecord(vehicle, type, "tram", eventTime, eventTime, 60.17, 24.94);
        }

        /** Its first frame has been read, so the client is registered and misses nothing published after. */
        private static SseTestClient openedClient(int port) throws IOException, InterruptedException {
            SseTestClient client = SseTestClient.open(port);
            client.nextFrame(WAIT);
            return client;
        }

        /** The frames come in the order published, so no halt frame can still follow the sentinel's. */
        private static List<SseFrameRecord> haltFramesBeforeTheSentinel(SseTestClient client) throws InterruptedException {
            List<SseFrameRecord> halts = new ArrayList<>();
            SseFrameRecord frame = client.nextFrame(WAIT);
            while (!frame.data().contains("\"vehicle_number\":\"SENTINEL\"")) {
                if (frame.event().equals("vehicle-halt")) {
                    halts.add(frame);
                }
                frame = client.nextFrame(WAIT);
            }
            return halts;
        }

        private static boolean haltedOf(SseFrameRecord halt) {
            return halt.data().contains("\"halted\":true");
        }
    }

    private static boolean isHeartbeat(SseFrameRecord frame) {
        return frame.comment().equals("heartbeat");
    }

    private void publishUntilTheStalledClientsSendBlocks() throws InterruptedException {
        // Bulky events, paced, so that the stalled client's socket buffers certainly fill and its send
        // blocks, whatever the speed of the drains.
        String bulky = "x".repeat(100_000);
        for (int i = 0; i < 400; i++) {
            positions.handle(SamplePositionFactory.report("B" + i, bulky), OriginEnum.LIVE);
            Thread.sleep(2);
        }
        // A few fixed vehicles: the history persists across the cases of this context, and a new vehicle
        // per report would bloat the backlog of every later connection.
        for (int i = 0; i < 20_000; i++) {
            positions.handle(SamplePositionFactory.report(String.format("%05d", i % 5), null), OriginEnum.LIVE);
        }
    }

    /** Sends the request and then never reads, with a small receive buffer so that the server's send blocks. */
    private static Socket openClientThatNeverReads(int port) throws IOException {
        Socket socket = new Socket();
        socket.setReceiveBufferSize(1024);
        socket.connect(new InetSocketAddress("127.0.0.1", port));
        socket.getOutputStream()
                .write(
                        ("GET " + SseTestClient.STREAM_PATH + " HTTP/1.1\r\nHost: localhost\r\n"
                                        + "Accept: text/event-stream\r\n\r\n")
                                .getBytes(StandardCharsets.US_ASCII));
        socket.getOutputStream().flush();
        return socket;
    }
}
