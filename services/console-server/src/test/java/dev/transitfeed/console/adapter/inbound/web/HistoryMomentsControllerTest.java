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
import java.util.Optional;
import org.jspecify.annotations.Nullable;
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
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** console-server asks a real HTTP stub for the history reader, over a path that can be closed. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "test.clock.instant=2026-12-25T12:00:00Z")
@Import(StoppedClockConfig.class)
@ExtendWith(OutputCaptureExtension.class)
class HistoryMomentsControllerTest {

    private static final String CONTROLLER_LOGGER =
            "dev.transitfeed.console.adapter.inbound.web.HistoryMomentsController";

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

    /** Answers only the millisecond {@link #AT} names, so a wrongly converted instant gets a 404. */
    private static final HistoryReaderStub READER =
            HistoryReaderStub.answeringOnly("/api/v1/snapshots:lookup", "at=1798000004000");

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

    @Nested
    class AReaderThatAnswers {

        @BeforeEach
        void openPath() throws IOException {
            READER.open(MOMENT);
        }

        @AfterEach
        void closePath() throws IOException {
            READER.closePath();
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

            assertThat(PushContractValidator.snapshotViolations(response.body())).isEmpty();
        }

        @Test
        void historyMoments_atAHelsinkiLocalTime_askTheReaderForThatInstant() throws Exception {
            get("local_time=2026-12-21T12:00:00");

            assertThat(READER.asked()).containsExactly("at=1797847200000");
        }

        /**
         * The server's clock stands at 12:00:00, and a browser's may run a little ahead of it. The
         * reader counts milliseconds from 1970.
         */
        @ParameterizedTest
        @CsvSource({"2026-12-25T12:00:05Z, at=1798200005000", "1970-01-01T00:00:00Z, at=0"})
        void historyMoments_atEitherEndOfTheMomentsAnswered_askTheReader(String at, String asked)
                throws Exception {
            get("at=" + at);

            assertThat(READER.asked()).containsExactly(asked);
        }

        @ParameterizedTest(name = "the reader''s {0}")
        @CsvSource({"404,", "503, 5"})
        void historyMoments_theReaderRefusing_answerItsRefusal(int status, @Nullable String retryAfter)
                throws Exception {
            READER.refuseWith(status);

            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(status);
            assertThat(response.headers().firstValue("Retry-After")).isEqualTo(Optional.ofNullable(retryAfter));
        }

        /** The reader refuses by design while it is busy or has not recorded that far. */
        @Test
        void historyMoments_theReaderRefusing503_logNothingAtTheDefaultLevel(CapturedOutput output)
                throws Exception {
            READER.refuseWith(503);
            int before = output.getAll().length();

            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(output.getAll().substring(before)).doesNotContain(CONTROLLER_LOGGER);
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
            READER.open(MOMENT);
        }

        @AfterEach
        void closePath() throws IOException {
            READER.closePath();
        }

        @Test
        void historyMoments_atTheOldestCoveredMoment_answerFromTheBufferAndAskTheReaderNothing() throws Exception {
            HttpResponse<String> response = get("at=2026-12-25T10:03:00Z");

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(HELD_MOMENT);
            assertThat(READER.asked()).isEmpty();
        }

        @Test
        void historyMoments_oneMillisecondBeforeTheOldestCoveredMoment_askTheReader() throws Exception {
            get("at=2026-12-25T10:02:59.999Z");

            assertThat(READER.asked()).containsExactly("at=1798192979999");
        }
    }

    @Nested
    class AReaderThatGivesNoUsableAnswer {

        @AfterEach
        void closePath() throws IOException {
            READER.closePath();
        }

        @Test
        void historyMoments_withNoReaderListening_answer503WithRetryAfter() throws Exception {
            HttpResponse<String> response = get(AT);

            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(response.headers().firstValue("Retry-After")).hasValue("5");
        }

        @Test
        void historyMoments_withNoReaderListening_logAWarning(CapturedOutput output) throws Exception {
            int before = output.getAll().length();

            get(AT);

            assertThat(output.getAll().substring(before))
                    .contains("\"level\":\"WARN\",\"logger\":\"" + CONTROLLER_LOGGER + "\"");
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
            READER.open(answer);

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

        List<String> violations = PushContractValidator.snapshotViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    private HttpResponse<String> get(String query) throws IOException, InterruptedException {
        URI uri = URI.create("http://127.0.0.1:" + port + "/api/v1/snapshots:lookup?" + query);
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
