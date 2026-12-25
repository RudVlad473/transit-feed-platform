package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.TcpForwarder;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** console-server asks a real HTTP stub for the history reader, over a path that can be closed. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "test.clock.instant=2026-12-25T12:00:00Z")
@Import(StoppedClockConfig.class)
class HistoryMomentsControllerTest {

    private static final String AT = "at=2026-12-23T04:26:44Z";

    private static final String MOMENT =
            "{\"at\":\"2026-12-23T04:26:44Z\","
                    + "\"vehicles\":[{\"operator_id\":\"0055\",\"vehicle_number\":\"01216\",\"mode\":\"bus\","
                    + "\"ingest_time_ms\":1798000003200,"
                    + "\"points\":[[1798000000000,60.17,24.94],[1798000003000,60.1702,24.95]]}],"
                    + "\"halts\":[{\"operator_id\":\"0055\",\"vehicle_number\":\"01216\",\"mode\":\"bus\","
                    + "\"event_time\":\"2026-12-23T04:26:43Z\",\"latitude\":60.1702,\"longitude\":24.95}],"
                    + "\"ended_halts\":[{\"operator_id\":\"0055\",\"vehicle_number\":\"01216\",\"mode\":\"bus\","
                    + "\"event_time\":\"2026-12-23T04:25:00Z\",\"end_time\":\"2026-12-23T04:25:30Z\","
                    + "\"latitude\":60.16,\"longitude\":24.93}]}";

    /** The one position the buffer holds at 10:03:00, taken at 10:00:00. */
    private static final String HELD_MOMENT =
            "{\"at\":\"2026-12-25T10:03:00Z\","
                    + "\"vehicles\":[{\"operator_id\":\"0055\",\"vehicle_number\":\"01216\",\"mode\":\"bus\","
                    + "\"ingest_time_ms\":1798192800000,"
                    + "\"points\":[[1798192800000,60.17,24.94]]}],"
                    + "\"halts\":[],\"ended_halts\":[]}";

    private static final AtomicReference<String> READER_ANSWER = new AtomicReference<>(MOMENT);
    private static final AtomicInteger READER_STATUS = new AtomicInteger(200);
    private static final List<String> ASKED_OF_THE_READER = new CopyOnWriteArrayList<>();
    private static final HttpServer READER = startReader();
    private static final TcpForwarder PATH = closedPathTo(READER);

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Autowired private FollowReplayPort replay;

    @DynamicPropertySource
    static void readerUrl(DynamicPropertyRegistry registry) {
        registry.add("platform.history.reader-url", () -> "http://127.0.0.1:" + PATH.port());
    }

    @AfterAll
    static void stopReader() {
        READER.stop(0);
    }

    @Nested
    class AReaderThatAnswers {

        @BeforeEach
        void openPath() throws IOException {
            openReader();
        }

        @AfterEach
        void closePath() throws IOException {
            PATH.close();
        }

        @ParameterizedTest
        @ValueSource(strings = {AT, "at=2026-12-23T06:26:44%2B02:00"})
        void historyMoments_answerWhatTheReaderHoldsForThatMillisecond(String query) throws Exception {
            HttpResponse<String> response = get(query);

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(MOMENT);
        }

        @Test
        void historyMoments_answerMatchesItsContract() throws Exception {
            HttpResponse<String> response = get(AT);

            assertThat(PushContractValidator.historyMomentViolations(response.body())).isEmpty();
        }

        @Test
        void historyMoments_atAHelsinkiLocalTime_askTheReaderForThatInstant() throws Exception {
            get("local_time=2026-12-21T12:00:00");

            assertThat(ASKED_OF_THE_READER).containsExactly("at=1797847200000");
        }

        /** The server's clock stands at 12:00:00, and a browser's may run a little ahead of it. */
        @Test
        void historyMoments_atFiveSecondsAfterTheServersClock_askTheReader() throws Exception {
            get("at=2026-12-25T12:00:05Z");

            assertThat(ASKED_OF_THE_READER).containsExactly("at=1798200005000");
        }

        @ParameterizedTest(name = "the reader''s {0}")
        @CsvSource({"404,", "503, 5"})
        void historyMoments_theReaderRefusing_answerItsRefusal(int status, @Nullable String retryAfter)
                throws Exception {
            READER_STATUS.set(status);

            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(status);
            assertThat(response.headers().firstValue("Retry-After")).isEqualTo(Optional.ofNullable(retryAfter));
        }
    }

    /**
     * One Vehicle reported at 10:00:00 and 10:04:30, in a replay read whole. The buffer keeps 270 s
     * and a trail is 180 s, so it covers from 10:03:00 on.
     */
    @Nested
    class ABufferThatCoversTheMoment {

        @BeforeEach
        void fillTheBufferAndOpenPath() throws IOException {
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:00:00Z"), 60.17, 24.94),
                    OriginEnum.HISTORY);
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:04:30Z"), 60.18, 24.95),
                    OriginEnum.HISTORY);
            replay.replayReadWhole(true);
            openReader();
        }

        @AfterEach
        void closePath() throws IOException {
            PATH.close();
        }

        @Test
        void historyMoments_atTheOldestCoveredMoment_answerFromTheBufferAndAskTheReaderNothing() throws Exception {
            HttpResponse<String> response = get("at=2026-12-25T10:03:00Z");

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(HELD_MOMENT);
            assertThat(ASKED_OF_THE_READER).isEmpty();
        }

        @Test
        void historyMoments_oneMillisecondBeforeTheOldestCoveredMoment_askTheReader() throws Exception {
            get("at=2026-12-25T10:02:59.999Z");

            assertThat(ASKED_OF_THE_READER).containsExactly("at=1798192979999");
        }
    }

    @Nested
    class AReaderThatGivesNoUsableAnswer {

        @AfterEach
        void closePath() throws IOException {
            PATH.close();
        }

        @Test
        void historyMoments_withNoReaderListening_answer503WithRetryAfter() throws Exception {
            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(response.headers().firstValue("Retry-After")).hasValue("5");
        }

        @ParameterizedTest
        @ValueSource(
                strings = {
                    "{\"at\":\"2026-12-23T04:26:44Z\",\"vehicles\":[],\"halts\":[],\"ended_halts\":[],\"zone\":1}",
                    // A halt without its mode, which would otherwise pass through to the browser as null.
                    "{\"at\":\"2026-12-23T04:26:44Z\",\"vehicles\":[],\"halts\":[{\"operator_id\":\"0055\","
                            + "\"vehicle_number\":\"01216\",\"event_time\":\"2026-12-23T04:26:43Z\","
                            + "\"latitude\":60.17,\"longitude\":24.95}],\"ended_halts\":[]}"
                })
        void historyMoments_withAnAnswerOfAnotherShape_answer503(String answer) throws Exception {
            READER_ANSWER.set(answer);
            PATH.open();

            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(503);
        }
    }

    /** The path to the reader is closed, so a request that got as far as asking it would answer 503. */
    @ParameterizedTest(name = "[{index}] {0}")
    @ValueSource(
            strings = {
                "",
                "at=2026-12-21T10:00:00Z&local_time=2026-12-21T12:00:00",
                "at=yesterday",
                "at=1969-12-31T23:59:59Z",
                // Year 1970 as written, and before it as an instant.
                "at=1970-01-01T00:00:00%2B02:00",
                "at=2026-02-30T00:00:00Z",
                "local_time=12:00",
                "local_time=2026-02-30T12:00:00",
                "at=2026-12-25T12:00:06Z",
                "local_time=2026-12-25T14:00:06"
            })
    void historyMoments_withoutExactlyOneMomentUpToNow_answer400(String query) throws Exception {
        HttpResponse<String> response = get(query);

        assertThat(response.statusCode()).isEqualTo(400);
    }

    @Test
    void historyMomentContract_answerWithAnExtraKey_isRefused() {
        String extra = "{\"at\":\"2026-12-23T04:26:44Z\",\"vehicles\":[],\"halts\":[],\"ended_halts\":[],\"zone\":1}";

        List<String> violations = PushContractValidator.historyMomentViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    private static void openReader() throws IOException {
        READER_ANSWER.set(MOMENT);
        READER_STATUS.set(200);
        ASKED_OF_THE_READER.clear();
        PATH.open();
    }

    private HttpResponse<String> get(String query) throws IOException, InterruptedException {
        URI uri = URI.create("http://127.0.0.1:" + port + "/api/v1/history-moments?" + query);
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());
        }
    }

    /**
     * Notes what it is asked. It answers only the millisecond {@link #AT} names, so a wrongly converted
     * instant gets a 404, and any other status than 200 it is told to give it gives to every request.
     */
    private static HttpServer startReader() {
        try {
            HttpServer server =
                    HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/api/v1/history-moments", exchange -> {
                try (exchange) {
                    ASKED_OF_THE_READER.add(exchange.getRequestURI().getQuery());
                    if (READER_STATUS.get() != 200) {
                        exchange.sendResponseHeaders(READER_STATUS.get(), -1);
                        return;
                    }
                    if (!"at=1798000004000".equals(exchange.getRequestURI().getQuery())) {
                        exchange.sendResponseHeaders(404, -1);
                        return;
                    }
                    byte[] body = READER_ANSWER.get().getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().set("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, body.length);
                    try (OutputStream out = exchange.getResponseBody()) {
                        out.write(body);
                    }
                }
            });
            server.start();
            return server;
        } catch (IOException unbound) {
            throw new UncheckedIOException(unbound);
        }
    }

    private static TcpForwarder closedPathTo(HttpServer target) {
        try {
            return new TcpForwarder(
                    InetAddress.getLoopbackAddress().getHostAddress(), target.getAddress().getPort());
        } catch (IOException unbound) {
            throw new UncheckedIOException(unbound);
        }
    }
}
