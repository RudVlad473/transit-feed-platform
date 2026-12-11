package dev.transitfeed.console;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class ConsoleServerApplicationTest {

    @Autowired private MockMvc mockMvc;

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
        mockMvc.perform(get("/readyz"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }
}
