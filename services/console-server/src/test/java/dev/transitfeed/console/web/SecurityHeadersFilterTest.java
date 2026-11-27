package dev.transitfeed.console.web;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.SseTestClient;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "platform.csp.extra-origins=https://tiles.example.test")
@Import(SecurityHeadersFilterTest.ErrorProbeController.class)
class SecurityHeadersFilterTest {

    @LocalServerPort private int port;

    @RestController
    static class ErrorProbeController {

        @GetMapping("/test-support/boom")
        String boom() {
            throw new IllegalStateException("secret-detail");
        }
    }

    @Test
    void readinessProbe_answers200WithTheSecurityHeaders() throws Exception {
        HttpResponse<String> response = get("/actuator/health/readiness");

        assertThat(response.statusCode()).isEqualTo(200);
        assertSecurityHeaders(response.headers());
    }

    @Test
    void stream_carriesTheSecurityHeadersAndNoCorsHeader() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            assertThat(client.status()).isEqualTo(200);
            assertSecurityHeaders(client.response().headers());
        }
    }

    @Test
    void contentSecurityPolicy_limitsThePageToItsOwnOriginPlusTheMapOrigin() throws Exception {
        String policy = get("/actuator/health/readiness").headers().firstValue("Content-Security-Policy").orElse("");

        assertThat(policy)
                .contains("default-src 'none'")
                .contains("script-src 'self';")
                .contains("connect-src 'self' https://tiles.example.test")
                .contains("img-src 'self' data: blob: https://tiles.example.test")
                .contains("font-src 'self' https://tiles.example.test")
                // MapLibre 6 starts its tile worker from /assets/maplibre-gl-worker.mjs, a same-origin
                // URL, so "blob:" alone leaves the basemap blank (seen in Chromium, plan 01-17).
                .contains("worker-src 'self' blob:")
                .contains("frame-ancestors 'none'");
    }

    @Test
    void envActuatorEndpoint_isNotExposed_andTheNotFoundStillCarriesTheHeaders() throws Exception {
        HttpResponse<String> response = get("/actuator/env");

        assertThat(response.statusCode()).isEqualTo(404);
        assertSecurityHeaders(response.headers());
    }

    @Test
    void unhandledError_returnsNoStackTraceOrMessage() throws Exception {
        HttpResponse<String> response = get("/test-support/boom");

        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(response.body())
                .doesNotContain("secret-detail")
                .doesNotContain("IllegalStateException")
                .doesNotContain("dev.transitfeed")
                .doesNotContain("trace");
        assertSecurityHeaders(response.headers());
    }

    private static void assertSecurityHeaders(HttpHeaders headers) {
        assertThat(headers.firstValue("Content-Security-Policy").orElse("")).contains("frame-ancestors 'none'");
        assertThat(headers.firstValue("X-Content-Type-Options")).contains("nosniff");
        assertThat(headers.firstValue("Referrer-Policy")).contains("no-referrer");
        assertThat(headers.firstValue("Access-Control-Allow-Origin")).isEmpty();
    }

    private HttpResponse<String> get(String path) throws IOException, InterruptedException {
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
