package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ManagementEndpointsTest {

    @LocalServerPort private int port;

    @LocalManagementPort private int managementPort;

    @Test
    void prometheus_onThePublicPort_answers404() throws Exception {
        HttpResponse<String> response = get(port, "/actuator/prometheus");

        assertThat(response.statusCode()).isEqualTo(404);
    }

    @Test
    void prometheus_onTheManagementPort_answers200WithTheStageAgeSeries() throws Exception {
        HttpResponse<String> response = get(managementPort, "/actuator/prometheus");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("stage_age_seconds_count");
    }

    @Test
    void env_onTheManagementPort_answers404() throws Exception {
        HttpResponse<String> response = get(managementPort, "/actuator/env");

        assertThat(response.statusCode()).isEqualTo(404);
    }

    @Test
    void livez_onThePublicPort_answers200() throws Exception {
        HttpResponse<String> response = get(port, "/livez");

        assertThat(response.statusCode()).isEqualTo(200);
    }

    @Test
    void readyz_onThePublicPort_answers200() throws Exception {
        HttpResponse<String> response = get(port, "/readyz");

        assertThat(response.statusCode()).isEqualTo(200);
    }

    private static HttpResponse<String> get(int onPort, String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + onPort + path)).GET().build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }
}
