package dev.transitfeed.console.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.testsupport.PlatformSettingsFactory;
import dev.transitfeed.console.testsupport.ProjectTomlReader;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.BindException;

/**
 * Holds the backlog's retention against its window, and two of its defaults equal to the values in
 * project.toml, which console-server cannot read at run time.
 */
class BacklogSettingsTest {

    private static BacklogSettingsRecord backlog(Map<String, String> properties) {
        return PlatformSettingsFactory.create(properties).backlog();
    }

    @Nested
    class RetentionAgainstWindow {

        @Test
        void binding_retentionOneMillisecondShorterThanTheWindow_fails() {
            Map<String, String> properties =
                    Map.of("platform.backlog.window", "180s", "platform.backlog.retention", "179999ms");

            assertThatThrownBy(() -> backlog(properties))
                    .isInstanceOf(BindException.class)
                    .hasStackTraceContaining("platform.backlog.retention PT2M59.999S is shorter than");
        }

        @Test
        void binding_retentionEqualToTheWindow_isAccepted() {
            Map<String, String> properties =
                    Map.of("platform.backlog.window", "180s", "platform.backlog.retention", "180s");

            BacklogSettingsRecord backlog = backlog(properties);

            assertThat(backlog.retention()).isEqualTo(Duration.ofMinutes(3));
        }
    }

    @Nested
    class Defaults {

        @Test
        void retention_default_is270Seconds() {
            Map<String, String> noProperties = Map.of();

            Duration retention = backlog(noProperties).retention();

            assertThat(retention).isEqualTo(Duration.ofSeconds(270));
        }

        @Test
        void minPointSpacing_default_equalsProjectTomlTrailPointSpacingSeconds() throws IOException {
            long seconds = ProjectTomlReader.loadSeconds("trail", "point_spacing_seconds");

            Duration minPointSpacing = backlog(Map.of()).minPointSpacing();

            assertThat(minPointSpacing).isEqualTo(Duration.ofSeconds(seconds));
        }

        @Test
        void vehicleAgeLimit_default_equalsProjectTomlVehicleAgeLimitSeconds() throws IOException {
            long seconds = ProjectTomlReader.loadSeconds("vehicle", "age_limit_seconds");

            Duration vehicleAgeLimit = backlog(Map.of()).vehicleAgeLimit();

            assertThat(vehicleAgeLimit).isEqualTo(Duration.ofSeconds(seconds));
        }
    }
}
