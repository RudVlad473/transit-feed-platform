package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import dev.transitfeed.console.testsupport.PushContractValidator;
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
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** console-server asks a real HTTP stub for the history reader, over a path that can be closed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class HistoryMomentsControllerTest {

    private static final String AT = "2026-12-23T04:26:44Z";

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

    private static final AtomicReference<String> READER_ANSWER = new AtomicReference<>(MOMENT);
    private static final HttpServer READER = startReader();
    private static final TcpForwarder PATH = closedPathTo(READER);

    @LocalServerPort private int port;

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
            READER_ANSWER.set(MOMENT);
            PATH.open();
        }

        @AfterEach
        void closePath() throws IOException {
            PATH.close();
        }

        @Test
        void historyMoments_answerWhatTheReaderHoldsForThatMillisecond() throws Exception {
            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(MOMENT);
        }

        @Test
        void historyMoments_answerMatchesItsContract() throws Exception {
            HttpResponse<String> response = get(AT);

            assertThat(PushContractValidator.historyMomentViolations(response.body())).isEmpty();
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

    @ParameterizedTest
    @ValueSource(strings = {"1969-12-31T23:59:59Z", "2026-02-30T00:00:00Z"})
    void historyMoments_atNoInstant_answer400(String at) throws Exception {
        HttpResponse<String> response = get(at);

        assertThat(response.statusCode()).isEqualTo(400);
    }

    @Test
    void historyMomentContract_answerWithAnExtraKey_isRefused() {
        String extra = "{\"at\":\"2026-12-23T04:26:44Z\",\"vehicles\":[],\"halts\":[],\"ended_halts\":[],\"zone\":1}";

        List<String> violations = PushContractValidator.historyMomentViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    private HttpResponse<String> get(String at) throws IOException, InterruptedException {
        URI uri = URI.create("http://127.0.0.1:" + port + "/api/v1/history-moments?at=" + at);
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());
        }
    }

    /** Answers only the millisecond {@link #AT} names, so a wrongly converted instant gets a 404. */
    private static HttpServer startReader() {
        try {
            HttpServer server =
                    HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/api/v1/history-moments", exchange -> {
                try (exchange) {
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
