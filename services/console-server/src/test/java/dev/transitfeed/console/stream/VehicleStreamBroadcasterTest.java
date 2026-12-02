package dev.transitfeed.console.stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import dev.transitfeed.console.testsupport.SamplePositions;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.SseTestClient.Frame;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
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

    private static final Duration WAIT = Duration.ofSeconds(5);

    @LocalServerPort private int port;

    @Autowired private VehicleStreamBroadcaster broadcaster;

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
            Frame opening = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
            Frame scheduled = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, Duration.ofSeconds(1));
            long scheduledAt = System.nanoTime();
            Frame following = client.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, Duration.ofSeconds(1));
            Duration interval = Duration.ofNanos(System.nanoTime() - scheduledAt);

            assertThat(opening.comment()).isEqualTo("heartbeat");
            assertThat(scheduled.comment()).isEqualTo("heartbeat");
            assertThat(following.comment()).isEqualTo("heartbeat");
            // A floor as well as a ceiling: two scheduled heartbeats are one interval apart, not at once.
            assertThat(interval).isBetween(Duration.ofMillis(150), Duration.ofMillis(900));
        }
    }

    @Test
    void slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed() throws Exception {
        int before = broadcaster.subscriberCount();
        try (Socket stalled = openClientThatNeverReads(port);
                SseTestClient reader = SseTestClient.open(port)) {
            reader.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
            await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before + 2);

            // Bulky events, paced, so that the stalled client's socket buffers certainly fill (about 40 MB
            // against buffers of a few MB) and its send blocks, whatever the speed of the drains.
            String bulky = "x".repeat(100_000);
            for (int i = 0; i < 400; i++) {
                broadcaster.publish(SamplePositions.report("B" + i, bulky));
                Thread.sleep(2);
            }
            // A few fixed vehicles: the history persists across the cases of this context, and 20,000
            // distinct vehicles would make the backlog of every later connection about 2 MB.
            for (int i = 0; i < 20_000; i++) {
                broadcaster.publish(SamplePositions.report(String.format("%05d", i % 5), null));
            }
            broadcaster.publish(SamplePositions.report("MARKER", null));

            Frame marker =
                    reader.awaitFrame(
                            frame -> frame.data().contains("\"vehicle_number\":\"MARKER\""), Duration.ofSeconds(2));
            assertThat(marker.event()).isEqualTo("vehicle-position");

            // The stalled client's stream is closed by the watchdog and Tomcat's write timeout, and
            // its slot in the cap is given back only then.
            await().atMost(Duration.ofSeconds(30)).until(() -> broadcaster.subscriberCount() == before + 1);
        }
        await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == before);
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
                broadcaster.publish(SamplePositions.report(String.format("S%03d", i), bulky));
            }
            broadcaster.publish(SamplePositions.report("MARKER", null));

            // Now read everything the server managed to send before the stream closes.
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

        @Test
        void send_stuckOnAClientThatNeverReads_isGivenUpSoAnotherClientStillReceives() throws Exception {
            try (Socket stalled = openClientThatNeverReads(watchdogPort);
                    SseTestClient reader = SseTestClient.open(watchdogPort)) {
                reader.awaitFrame(VehicleStreamBroadcasterTest::isHeartbeat, WAIT);
                await().atMost(WAIT).until(() -> watchdogBroadcaster.subscriberCount() == 2);

                String bulky = "x".repeat(100_000);
                for (int i = 0; i < 400; i++) {
                    watchdogBroadcaster.publish(SamplePositions.report("W" + i, bulky));
                    Thread.sleep(2);
                }
                watchdogBroadcaster.publish(SamplePositions.report("MARKER", null));

                // The send timeout is 1 s; without the watchdog the one permit stays held until Tomcat's 120 s.
                Frame marker =
                        reader.awaitFrame(
                                frame -> frame.data().contains("\"vehicle_number\":\"MARKER\""),
                                Duration.ofSeconds(15));
                assertThat(marker.event()).isEqualTo("vehicle-position");
            }
        }
    }

    private static boolean isHeartbeat(Frame frame) {
        return frame.comment().equals("heartbeat");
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
