package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.testsupport.OriginClient;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.SlowClient;
import dev.transitfeed.console.testsupport.ThrowingRequestConfig;
import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;

/**
 * Clients that ask for a moment of the buffer and do not read the answer, which keeps each request
 * being written.
 *
 * <p>The buffer is filled so that one answer is larger than the kernel's socket buffers take.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "test.clock.instant=2026-12-25T12:00:00Z",
            "platform.history.moment-write-deadline=2s",
            "platform.page.url=https://page.example.test"
        })
@Import({StoppedClockConfig.class, ThrowingRequestConfig.class})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class HistoryMomentsLimitFilterTest {

    private static final String LOOKUP = "/api/v1/snapshots:lookup";
    private static final String MOMENT = "?at=2026-12-25T10:03:00Z";
    private static final Duration PAST_THE_DEADLINE = Duration.ofSeconds(3);

    private final List<SlowClient> clients = new ArrayList<>();

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Autowired private FollowReplayPort replay;

    @BeforeEach
    void fillTheBuffer() {
        Instant oldest = Instant.parse("2026-12-25T10:00:00Z");
        for (int second = 0; second <= 180; second += 3) {
            for (int vehicle = 0; vehicle < 4_000; vehicle++) {
                positions.handle(
                        SamplePositionFactory.report(
                                Integer.toString(vehicle), oldest.plusSeconds(second), 60.170_123, 24.940_123),
                        OriginEnum.HISTORY);
            }
        }
        replay.replayReadWhole(true);
    }

    /** Read to the end, so that every request has given its place back before the next case. */
    @AfterEach
    void readEveryAnswer() throws IOException {
        for (SlowClient client : clients) {
            try (client) {
                client.fetchRest();
            }
        }
    }

    @ParameterizedTest(name = "with {0} answers unread the next gets {1}")
    @CsvSource({"3, HTTP/1.1 200, ''", "4, HTTP/1.1 503, Retry-After: 5"})
    void historyMoments_withAnswersStillBeingWritten_areAnsweredFourAtATime(
            int unread, String status, String retryAfter) throws Exception {
        holdUnread(unread);

        List<String> head = ask(LOOKUP);

        assertThat(head.getFirst()).startsWith(status);
        assertThat(String.join("", head.stream().filter(line -> line.startsWith("Retry-After")).toList()))
                .isEqualTo(retryAfter);
    }

    @Test
    void historyMoments_refusedToThePage_canBeReadByItWithTheWait() throws Exception {
        holdUnread(4);

        HttpResponse<InputStream> response = OriginClient.ask(port, LOOKUP + MOMENT, "https://page.example.test");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(response.headers().allValues("Access-Control-Allow-Origin"))
                .containsExactly("https://page.example.test");
        assertThat(response.headers().allValues("Access-Control-Expose-Headers")).containsExactly("Retry-After");
        assertThat(response.headers().firstValue("Retry-After")).contains("5");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/v1/snapshots%3Alookup", "/api/v1/snapshots:lookup;x=1"})
    void historyMoments_underAnotherSpellingOfThePath_areCountedToo(String path) throws Exception {
        holdUnread(4);

        List<String> head = ask(path);

        assertThat(head.getFirst()).startsWith("HTTP/1.1 503");
    }

    @Test
    void historyMoments_afterFourRequestsThatThrew_areStillAnswered() throws Exception {
        for (int i = 0; i < 4; i++) {
            SlowClient failed = SlowClient.send(port, LOOKUP + MOMENT + "&fail=1", "application/json");
            clients.add(failed);
            assertThat(failed.fetchHead().getFirst()).startsWith("HTTP/1.1 500");
        }

        List<String> head = ask(LOOKUP);

        assertThat(head.getFirst()).startsWith("HTTP/1.1 200");
    }

    /**
     * A part that lets the server's blocked write go on, and less than the answer, so that without a
     * deadline the write blocks again and keeps its place.
     */
    @Test
    void historyMoments_withAnswersReadInPartPastTheDeadline_freeTheirPlaces() throws Exception {
        holdUnread(4);
        Thread.sleep(PAST_THE_DEADLINE);

        for (SlowClient client : List.copyOf(clients)) {
            client.fetchPart(2_000_000);
        }

        await().atMost(Duration.ofSeconds(10))
                .untilAsserted(() -> assertThat(ask(LOOKUP).getFirst()).startsWith("HTTP/1.1 200"));
    }

    @Test
    void historyMoments_withAnAnswerReadPastTheDeadline_endWithoutTheLastChunk() throws Exception {
        holdUnread(1);
        Thread.sleep(PAST_THE_DEADLINE);

        byte[] rest = clients.getFirst().fetchStream(Duration.ofSeconds(30)).readAllBytes();

        assertThat(new String(rest, StandardCharsets.US_ASCII)).doesNotEndWith("\r\n0\r\n\r\n");
    }

    /** Reading starts half the deadline in, so a deadline much shorter than the set one cuts it. */
    @Test
    void historyMoments_withAnAnswerReadWithinTheDeadline_endWithTheLastChunk() throws Exception {
        holdUnread(1);
        Thread.sleep(Duration.ofSeconds(1));

        byte[] rest = clients.getFirst().fetchStream(Duration.ofSeconds(30)).readAllBytes();

        assertThat(new String(rest, StandardCharsets.US_ASCII)).endsWith("\r\n0\r\n\r\n");
    }

    private void holdUnread(int count) throws IOException {
        for (int i = 0; i < count; i++) {
            assertThat(ask(LOOKUP).getFirst()).startsWith("HTTP/1.1 200");
        }
    }

    private List<String> ask(String path) throws IOException {
        SlowClient client = SlowClient.send(port, path + MOMENT, "application/json");
        clients.add(client);
        return client.fetchHead();
    }
}
