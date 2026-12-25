package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.testsupport.HistoryReaderStub;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.List;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** console-server asks a real HTTP stub for the history reader, over a path that can be closed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class HistoryGapsControllerTest {

    private static final String ONE_GAP =
            "{\"history_start\":\"2026-12-18T10:00:00Z\",\"recorded_until\":\"2026-12-25T09:58:40Z\","
                    + "\"gaps\":[{\"start_time\":\"2026-12-20T01:00:00Z\",\"end_time\":\"2026-12-20T01:05:00Z\"}]}";

    private static final String NOTHING_RECORDED = "{\"history_start\":null,\"recorded_until\":null,\"gaps\":[]}";

    private static final HistoryReaderStub READER = HistoryReaderStub.of("/api/v1/history-gaps");

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Autowired private FollowReplayPort replay;

    @DynamicPropertySource
    static void readerUrl(DynamicPropertyRegistry registry) {
        registry.add("platform.history.reader-url", READER::url);
    }

    @AfterAll
    static void stopReader() throws IOException {
        READER.close();
    }

    @AfterEach
    void closePath() throws IOException {
        READER.closePath();
    }

    /** A replay is running, so the buffer covers no moment whatever it already holds. */
    @Nested
    class ABufferThatCoversNothing {

        @BeforeEach
        void startAReplay() {
            replay.replayReadWhole(false);
        }

        @ParameterizedTest(name = "[{index}]")
        @ValueSource(strings = {ONE_GAP, NOTHING_RECORDED})
        void historyGaps_answerWhatTheReaderHolds(String answer) throws Exception {
            READER.open(answer);

            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(answer);
            assertThat(PushContractValidator.historyGapsViolations(response.body())).isEmpty();
        }
    }

    /** One Vehicle reported at 10:00:00 and 10:04:30, in a replay read whole: the buffer covers 10:04:30. */
    @Nested
    class ABufferThatCoversItsNewestMoment {

        @BeforeEach
        void fillTheBuffer() {
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:00:00Z"), 60.17, 24.94),
                    OriginEnum.HISTORY);
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:04:30Z"), 60.18, 24.95),
                    OriginEnum.HISTORY);
            replay.replayReadWhole(true);
        }

        @ParameterizedTest(name = "the reader has recorded until {0}: {1}")
        @CsvSource({
            "'\"2026-12-25T09:58:40Z\"', 2026-12-25T10:04:30Z",
            "'\"2026-12-25T10:05:00Z\"', 2026-12-25T10:05:00Z",
            "'null', 2026-12-25T10:04:30Z",
        })
        void historyGaps_answerTheLaterOfTheTwoNewestMoments(String readers, String answered) throws Exception {
            READER.open(
                    "{\"history_start\":\"2026-12-18T10:00:00Z\",\"recorded_until\":" + readers + ",\"gaps\":[]}");

            HttpResponse<String> response = get();

            assertThat(response.body())
                    .isEqualTo("{\"history_start\":\"2026-12-18T10:00:00Z\",\"recorded_until\":\"" + answered
                            + "\",\"gaps\":[]}");
        }
    }

    @Nested
    class AReaderThatGivesNoUsableAnswer {

        @Test
        void historyGaps_withNoReaderListening_answer503WithRetryAfter() throws Exception {
            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(response.headers().firstValue("Retry-After")).hasValue("5");
        }

        @Test
        void historyGaps_theReaderAnswering503_answer503WithRetryAfter() throws Exception {
            READER.open(ONE_GAP);
            READER.refuseWith(503);

            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(response.headers().firstValue("Retry-After")).hasValue("5");
        }

        /** Each answer breaks the contract in one way, which a lenient reading would pass to the browser. */
        @ParameterizedTest
        @ValueSource(
                strings = {
                    "{\"history_start\":null,\"recorded_until\":null,\"gaps\":[],\"zone\":1}",
                    "{\"history_start\":null,\"gaps\":[]}",
                    "{\"history_start\":null,\"recorded_until\":null,\"gaps\":null}",
                    "{\"history_start\":null,\"recorded_until\":null,\"gaps\":[null]}",
                    "{\"history_start\":null,\"recorded_until\":null,"
                            + "\"gaps\":[{\"start_time\":\"2026-12-20T01:00:00Z\",\"end_time\":null}]}"
                })
        void historyGaps_withAnAnswerOfAnotherShape_answer503(String answer) throws Exception {
            READER.open(answer);

            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(503);
        }
    }

    @Test
    void historyGapsContract_answerWithAnExtraKey_isRefused() {
        String extra = "{\"history_start\":null,\"recorded_until\":null,\"gaps\":[],\"zone\":1}";

        List<String> violations = PushContractValidator.historyGapsViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    private HttpResponse<String> get() throws IOException, InterruptedException {
        URI uri = URI.create("http://127.0.0.1:" + port + "/api/v1/history-gaps");
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
