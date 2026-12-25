package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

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
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** console-server asks a real HTTP stub for the history reader, over a path that can be closed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ExtendWith(OutputCaptureExtension.class)
class HistoryGapsControllerTest {

    private static final String CONTROLLER_LOGGER =
            "dev.transitfeed.console.adapter.inbound.web.HistoryGapsController";

    private static final String ONE_GAP =
            "{\"history_start\":\"2026-12-18T10:00:00Z\",\"recorded_until\":\"2026-12-25T09:58:40Z\","
                    + "\"gaps\":[{\"start_time\":\"2026-12-20T01:00:00Z\",\"end_time\":\"2026-12-20T01:05:00Z\"}]}";

    private static final String NOTHING_RECORDED = "{\"history_start\":null,\"recorded_until\":null,\"gaps\":[]}";

    private static final HistoryReaderStub READER = HistoryReaderStub.of("/api/v1/recordingHistory");

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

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

    /** No report has reached the buffer, so the answer is the reader's alone. */
    @Nested
    class ABufferThatHoldsNoPosition {

        @ParameterizedTest(name = "[{index}]")
        @ValueSource(strings = {ONE_GAP, NOTHING_RECORDED})
        void historyGaps_answerWhatTheReaderHolds(String answer) throws Exception {
            READER.open(answer);

            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(answer);
            assertThat(PushContractValidator.recordingHistoryViolations(response.body())).isEmpty();
        }
    }

    /**
     * One Vehicle reported at 10:00:00 and 10:04:30. No report ever leaves the buffer, so the context is
     * dropped after these cases.
     */
    @Nested
    @DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
    class ABufferThatHoldsPositions {

        @BeforeEach
        void fillTheBuffer() {
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:00:00Z"), 60.17, 24.94),
                    OriginEnum.HISTORY);
            positions.handle(
                    SamplePositionFactory.report("01216", Instant.parse("2026-12-25T10:04:30Z"), 60.18, 24.95),
                    OriginEnum.HISTORY);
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

        /** The reader refuses by design while others' requests are being read. */
        @Test
        void historyGaps_theReaderAnswering503_logNothingAtTheDefaultLevel(CapturedOutput output) throws Exception {
            READER.open(ONE_GAP);
            READER.refuseWith(503);
            int before = output.getAll().length();

            HttpResponse<String> response = get();

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(output.getAll().substring(before)).doesNotContain(CONTROLLER_LOGGER);
        }

        @Test
        void historyGaps_withNoReaderListening_logAWarning(CapturedOutput output) throws Exception {
            int before = output.getAll().length();

            get();

            assertThat(output.getAll().substring(before))
                    .contains("\"level\":\"WARN\",\"logger\":\"" + CONTROLLER_LOGGER + "\"");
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

        List<String> violations = PushContractValidator.recordingHistoryViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    private HttpResponse<String> get() throws IOException, InterruptedException {
        URI uri = URI.create("http://127.0.0.1:" + port + "/api/v1/recordingHistory");
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
