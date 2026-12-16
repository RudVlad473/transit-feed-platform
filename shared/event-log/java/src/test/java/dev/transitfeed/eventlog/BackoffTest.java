package dev.transitfeed.eventlog;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class BackoffTest {

    @Nested
    class Doubling {

        @Test
        void next_upToTheLongest_doublesAndThenStaysThere() {
            Backoff backoff = new Backoff(Duration.ofMillis(10), Duration.ofMillis(80));

            List<Duration> waits = Stream.generate(backoff::next).limit(5).toList();

            assertThat(waits)
                    .containsExactly(
                            Duration.ofMillis(10),
                            Duration.ofMillis(20),
                            Duration.ofMillis(40),
                            Duration.ofMillis(80),
                            Duration.ofMillis(80));
        }

        @Test
        void next_doublingPastTheLongest_stopsAtTheLongest() {
            Backoff backoff = new Backoff(Duration.ofMillis(30), Duration.ofMillis(50));

            List<Duration> waits = Stream.generate(backoff::next).limit(3).toList();

            assertThat(waits).containsExactly(Duration.ofMillis(30), Duration.ofMillis(50), Duration.ofMillis(50));
        }
    }

    @Nested
    class AfterPoll {

        @Test
        void afterPoll_noRecords_keepsTheWait() {
            Backoff backoff = new Backoff(Duration.ofMillis(10), Duration.ofMillis(80));
            backoff.next();
            backoff.next();

            backoff.afterPoll(0);

            assertThat(backoff.next()).isEqualTo(Duration.ofMillis(40));
        }

        @Test
        void afterPoll_oneRecord_goesBackToTheFirstWait() {
            Backoff backoff = new Backoff(Duration.ofMillis(10), Duration.ofMillis(80));
            backoff.next();
            backoff.next();

            backoff.afterPoll(1);

            assertThat(backoff.next()).isEqualTo(Duration.ofMillis(10));
        }
    }
}
