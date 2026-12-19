package dev.transitfeed.eventlog;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.function.Predicate;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Stopping a consumer that is blocked, with no broker. Each wait it can be in is far longer than the stop wait. */
class ReplayingConsumerStopTest {

    private @Nullable ReplayingConsumer consumer;

    @AfterEach
    void stopTheConsumer() {
        if (consumer != null) {
            consumer.stop();
        }
    }

    // A name under .invalid never resolves (RFC 2606), so building the Kafka client fails.
    @Test
    void stop_consumerWaitingToTryAgain_endsItsThreadBeforeReturning() throws InterruptedException {
        consumer = consumer("kafka.invalid:9092");
        consumer.start();
        Thread thread = awaitConsumerThread(frame -> frame.getClassName().equals("java.util.concurrent.CountDownLatch"));

        consumer.stop();

        assertThat(thread.isAlive()).isFalse();
    }

    // Nothing listens on port 1, so the partition lookup stays blocked until the consumer is woken. The woken
    // thread still has its Kafka client to close, so a stop that did not wait for it returns first.
    @Test
    void stop_consumerAskingForPartitions_endsItsThreadBeforeReturning() throws InterruptedException {
        consumer = consumer("127.0.0.1:1");
        consumer.start();
        Thread thread = awaitConsumerThread(frame -> frame.getMethodName().equals("partitionsFor"));

        consumer.stop();

        assertThat(thread.isAlive()).isFalse();
    }

    private static ReplayingConsumer consumer(String bootstrapServers) {
        return new ReplayingConsumer(
                bootstrapServers,
                "http://127.0.0.1:1",
                List.of("hfp.stop-event.v1"),
                Duration.ofMinutes(3),
                false,
                new ConsumerTimingSettingsRecord(
                        Duration.ofMillis(500),
                        Duration.ofSeconds(30),
                        Duration.ofSeconds(30),
                        Duration.ofSeconds(30),
                        Duration.ofSeconds(5)),
                (record, isHistory) -> false);
    }

    private static Thread awaitConsumerThread(Predicate<StackTraceElement> blockedIn) throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        while (System.nanoTime() < deadline) {
            for (var entry : Thread.getAllStackTraces().entrySet()) {
                if (entry.getKey().getName().equals("event-log-consumer")
                        && Arrays.stream(entry.getValue()).anyMatch(blockedIn)) {
                    return entry.getKey();
                }
            }
            Thread.sleep(10);
        }
        throw new AssertionError("the consumer thread never blocked where the case needs it");
    }
}
