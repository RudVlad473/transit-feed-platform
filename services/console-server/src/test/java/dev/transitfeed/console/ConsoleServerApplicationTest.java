package dev.transitfeed.console;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;

// A context of its own: the start-up line below is logged only by the class that starts the context,
// and the other RANDOM_PORT classes share this configuration's cached one.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
@ExtendWith(OutputCaptureExtension.class)
class ConsoleServerApplicationTest {

    @LocalServerPort private int port;

    @Test
    void startup_logLine_isOneJsonObjectWithMessageAndLevel(CapturedOutput output) throws Exception {
        String startedLine =
                Arrays.stream(output.getAll().split("\n"))
                        .filter(line -> line.contains("Started ConsoleServerApplicationTest"))
                        .findFirst()
                        .orElseThrow();

        JsonNode line = new ObjectMapper().readTree(startedLine);

        assertThat(line.get("message").asText()).startsWith("Started ConsoleServerApplicationTest");
        assertThat(line.get("log").get("level").asText()).isEqualTo("INFO");
    }

    @Test
    void readinessProbe_emptyApplication_answers200Up() throws Exception {
        HttpResponse<String> response = get("/readyz");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(new ObjectMapper().readTree(response.body()).get("status").asText()).isEqualTo("UP");
    }

    private HttpResponse<String> get(String path) throws Exception {
        try (HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
            return client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
        }
    }
}
