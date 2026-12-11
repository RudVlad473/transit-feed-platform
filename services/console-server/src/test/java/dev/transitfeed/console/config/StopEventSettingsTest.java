package dev.transitfeed.console.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.fail;

import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;

/** Holds the stop-event limit equal to the value in project.toml, which console-server cannot read at run time. */
class StopEventSettingsTest {

    private static final Pattern KEY = Pattern.compile("max_event_ahead_seconds\\s*=\\s*(\\d+)\\s*(#.*)?");

    @Test
    void maxEventAhead_default_equalsProjectTomlCleaningMaxEventAheadSeconds() throws IOException {
        Path projectToml = Path.of(System.getProperty("user.dir")).resolve("../../project.toml").normalize();

        long seconds = cleaningMaxEventAheadSeconds(projectToml);

        assertThat(defaults().stopEvent().maxEventAhead()).isEqualTo(Duration.ofSeconds(seconds));
    }

    private static PlatformSettingsRecord defaults() {
        MapConfigurationPropertySource onlyWhatHasNoDefault = new MapConfigurationPropertySource(Map.of(
                "platform.kafka.bootstrap-servers", "localhost:9092",
                "platform.kafka.schema-registry-url", "http://localhost:8081"));
        return new Binder(onlyWhatHasNoDefault).bind("platform", PlatformSettingsRecord.class).get();
    }

    /** Fails when the file does not exist or has no such key in its [cleaning] table: no default of 0. */
    private static long cleaningMaxEventAheadSeconds(Path projectToml) throws IOException {
        boolean inCleaning = false;
        for (String line : Files.readAllLines(projectToml)) {
            String trimmed = line.strip();
            if (trimmed.startsWith("[")) {
                inCleaning = trimmed.equals("[cleaning]");
                continue;
            }
            Matcher key = KEY.matcher(trimmed);
            if (inCleaning && key.matches()) {
                return Long.parseLong(key.group(1));
            }
        }
        return fail("%s has no max_event_ahead_seconds in its [cleaning] table", projectToml);
    }
}
