package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.PushContractValidator;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(ServerTimeControllerTest.StoppedClockConfig.class)
class ServerTimeControllerTest {

    @TestConfiguration(proxyBeanMethods = false)
    static class StoppedClockConfig {

        @Bean
        @Primary
        Clock clockStoppedAtSix() {
            return Clock.fixed(Instant.parse("2026-12-07T18:00:00.123Z"), ZoneOffset.UTC);
        }
    }

    @LocalServerPort private int port;

    @Test
    void serverTime_answersTheClocksMillisecondsAsUncachedJson() throws Exception {
        HttpResponse<String> response = get();

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Type")).hasValue("application/json");
        assertThat(response.headers().firstValue("Cache-Control")).hasValue("no-store");
        assertThat(response.body()).isEqualTo("{\"server_time_ms\":1796666400123}");
    }

    @Test
    void serverTime_answerMatchesItsContract() throws Exception {
        HttpResponse<String> response = get();

        assertThat(PushContractValidator.serverTimeViolations(response.body())).isEmpty();
    }

    @Test
    void serverTimeContract_answerWithAnExtraKey_isRefused() {
        String extra = "{\"server_time_ms\":1796666400123,\"zone\":\"UTC\"}";

        List<String> violations = PushContractValidator.serverTimeViolations(extra);

        assertThat(violations).singleElement().asString().contains("zone");
    }

    @Test
    void serverTime_carriesTheSecurityHeaders() throws Exception {
        HttpResponse<String> response = get();

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Security-Policy").orElse(""))
                .contains("frame-ancestors 'none'");
        assertThat(response.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(response.headers().firstValue("Referrer-Policy")).hasValue("no-referrer");
    }

    private HttpResponse<String> get() throws IOException, InterruptedException {
        try (HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
            return client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/server-time"))
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
        }
    }
}
