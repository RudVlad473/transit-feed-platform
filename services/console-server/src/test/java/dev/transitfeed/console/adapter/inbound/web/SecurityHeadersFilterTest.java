package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.SseTestClient;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(ErrorProbeController.class)
class SecurityHeadersFilterTest {

    @TempDir static Path files;

    // A page where Spring would serve files from, so that a 404 below says that the server serves none,
    // not that there was none to serve.
    @DynamicPropertySource
    static void pageFiles(DynamicPropertyRegistry registry) throws IOException {
        Files.writeString(files.resolve("index.html"), "<!doctype html><title>page</title>");
        Files.createDirectory(files.resolve("assets"));
        Files.writeString(files.resolve("assets/app.js"), "console.log('app');");
        registry.add("spring.web.resources.static-locations", () -> "file:" + files + "/");
    }

    @LocalServerPort private int port;

    @Test
    void readinessProbe_answers200WithTheSecurityHeaders() throws Exception {
        HttpResponse<String> response = get("/readyz");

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

    @ParameterizedTest
    @ValueSource(strings = {"/index.html", "/assets/app.js"})
    void pagePath_answers404WithTheSecurityHeaders(String path) throws Exception {
        HttpResponse<String> response = get(path);

        assertThat(response.statusCode()).isEqualTo(404);
        assertSecurityHeaders(response.headers());
    }

    @Test
    void actuatorPathOnThePublicPort_notFoundStillCarriesTheHeaders() throws Exception {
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
        assertThat(headers.firstValue("Content-Security-Policy"))
                .contains("default-src 'none'; frame-ancestors 'none'");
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
