package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * The page and its assets are re-checked with the server on every load. Without a Cache-Control
 * header a browser may reuse an old index.html for a while after a deploy and keep showing the old
 * page, which happened on 2026-11-29 after the client was replaced.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class StaticAssetCachingTest {

    @TempDir static Path assets;

    @DynamicPropertySource
    static void clientAssets(DynamicPropertyRegistry registry) throws IOException {
        Files.writeString(assets.resolve("index.html"), "<!doctype html><title>page</title>");
        Files.writeString(assets.resolve("app.js"), "console.log('app');");
        registry.add("spring.web.resources.static-locations", () -> "file:" + assets + "/");
    }

    @LocalServerPort private int port;

    @Test
    void page_isRevalidatedOnEveryLoad() throws Exception {
        HttpResponse<String> response = get("/");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Cache-Control")).hasValue("no-cache");
    }

    @Test
    void asset_isRevalidatedOnEveryLoad() throws Exception {
        HttpResponse<String> response = get("/app.js");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Cache-Control")).hasValue("no-cache");
    }

    private HttpResponse<String> get(String path) throws IOException, InterruptedException {
        return HttpClient.newHttpClient()
                .send(
                        HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build(),
                        HttpResponse.BodyHandlers.ofString());
    }
}
