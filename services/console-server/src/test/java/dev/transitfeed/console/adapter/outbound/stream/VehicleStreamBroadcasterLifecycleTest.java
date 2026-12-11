package dev.transitfeed.console.adapter.outbound.stream;

import static dev.transitfeed.console.testsupport.SseTestClient.WAIT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import dev.transitfeed.console.testsupport.SseTestClient;
import java.time.Duration;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.NestedTestConfiguration;
import org.springframework.test.context.NestedTestConfiguration.EnclosingConfiguration;

/** The two ends of a stream's life that no connected client brings about: never attached, and shutdown. */
@SpringBootTest(properties = "platform.stream.send-timeout=1s")
class VehicleStreamBroadcasterLifecycleTest {

    @Autowired private VehicleStreamBroadcaster broadcaster;

    @Test
    void subscribe_neverAttachedByTheContainer_isReleasedAfterTheSendTimeout() {
        long subscribedAt = System.nanoTime();
        broadcaster.subscribe();
        assertThat(broadcaster.subscriberCount()).isEqualTo(1);

        await().atMost(WAIT).until(() -> broadcaster.subscriberCount() == 0);

        // A floor as well as a ceiling: the slot is given back by the send timeout, not at once.
        assertThat(Duration.ofNanos(System.nanoTime() - subscribedAt)).isGreaterThanOrEqualTo(Duration.ofSeconds(1));
    }

    /**
     * Its own context, closed afterwards: a stopped broadcaster cannot start again. The property is
     * set by no other class, so no cached context with another class's subscribers is handed over.
     */
    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "test.context=shutdown")
    @DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
    class Shutdown {

        @LocalServerPort private int shutdownPort;

        @Autowired private VehicleStreamBroadcaster stoppedBroadcaster;

        @Test
        void stop_withAClientConnected_endsItsStreamAndKeepsNoSubscriber() throws Exception {
            try (SseTestClient client = SseTestClient.open(shutdownPort)) {
                client.awaitFrame(frame -> frame.comment().equals("heartbeat"), WAIT);
                assertThat(stoppedBroadcaster.subscriberCount()).isEqualTo(1);

                stoppedBroadcaster.stop();

                assertThatThrownBy(() -> client.awaitFrame(frame -> false, WAIT))
                        .hasMessage("the stream ended before a complete SSE frame");
                assertThat(stoppedBroadcaster.subscriberCount()).isZero();
            }
        }
    }
}
