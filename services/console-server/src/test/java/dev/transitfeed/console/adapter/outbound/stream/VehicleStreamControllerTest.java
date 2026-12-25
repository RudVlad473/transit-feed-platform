package dev.transitfeed.console.adapter.outbound.stream;

import static dev.transitfeed.console.testsupport.SseTestClient.WAIT;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class VehicleStreamControllerTest {

    private static final ObjectMapper JSON = new ObjectMapper();

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Test
    void stream_connection_answers200AsAnEventStream() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {

            assertThat(client.status()).isEqualTo(200);
            assertThat(client.response().headers().firstValue("Content-Type").orElse(""))
                    .startsWith("text/event-stream");
        }
    }

    @Test
    void stream_releasedPath_stillAnswersTheEventStream() throws Exception {
        try (SseTestClient client = SseTestClient.open(port, "/api/v1/vehicle-positions/stream")) {

            assertThat(client.status()).isEqualTo(200);
            assertThat(client.response().headers().firstValue("Content-Type").orElse(""))
                    .startsWith("text/event-stream");
        }
    }

    @Test
    void stream_publishedReport_arrivesAsSchemaValidVehiclePositionEvent() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {

            positions.handle(SamplePositionFactory.report(), OriginEnum.LIVE);
            SseFrameRecord frame = client.awaitFrame(candidate -> candidate.event().equals("vehicle-position"), WAIT);

            assertThat(frame.event()).isEqualTo("vehicle-position");
            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
            JsonNode data = JSON.readTree(frame.data());
            assertThat(data.get("operator_id").asText()).isEqualTo("0055");
            assertThat(data.get("vehicle_number").asText()).isEqualTo("01216");
            assertThat(data.get("delay_seconds").asInt()).isEqualTo(57);
            assertThat(data.get("latitude").asDouble()).isEqualTo(60.1699);
            assertThat(data.get("event_time").asText()).isEqualTo("2026-11-25T10:00:00Z");
        }
    }

    @Test
    void stream_reportWithoutDelay_pushesNullDelayNotZero() throws Exception {
        PositionReportRecord withoutDelay = SamplePositionFactory.report();
        withoutDelay = withNullDelay(withoutDelay);
        try (SseTestClient client = SseTestClient.open(port)) {

            positions.handle(withoutDelay, OriginEnum.LIVE);
            SseFrameRecord frame = client.awaitFrame(candidate -> candidate.event().equals("vehicle-position"), WAIT);

            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
            JsonNode delay = JSON.readTree(frame.data()).get("delay_seconds");
            assertThat(delay).isNotNull();
            assertThat(delay.isNull()).isTrue();
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"POST", "PUT", "DELETE"})
    void stream_nonGetRequest_isRejectedWith405AndNoSubscriber(String method) throws Exception {
        HttpRequest request =
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + SseTestClient.STREAM_PATH))
                        .method(method, HttpRequest.BodyPublishers.noBody())
                        .build();

        HttpResponse<String> response =
                HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());

        assertThat(response.statusCode()).isEqualTo(405);
        assertThat(response.headers().firstValue("Content-Type").orElse(""))
                .doesNotContain("text/event-stream");
        assertThat(response.headers().allValues("Allow").toString()).contains("GET");
    }

    @Test
    void contract_messageWithBadDateTimeAndUnknownField_isRejected() {
        String bad =
                """
                {"operator_id":"0055","vehicle_number":"01216","mode":"bus","latitude":60.1,
                 "longitude":24.9,"event_time":"yesterday","ingest_time":"2026-11-25T10:00:00Z",
                 "extra":1}""";

        assertThat(PushContractValidator.violations(bad)).hasSizeGreaterThanOrEqualTo(2);
    }

    private static PositionReportRecord withNullDelay(PositionReportRecord report) {
        return new PositionReportRecord(
                report.vehicleId(),
                report.mode(),
                report.routeId(),
                report.designation(),
                report.direction(),
                report.headingDegrees(),
                report.speedMs(),
                null,
                report.latitude(),
                report.longitude(),
                report.eventTime(),
                report.ingestTime());
    }
}
