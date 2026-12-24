package dev.transitfeed.console.config;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.PlatformSettingsFactory;
import dev.transitfeed.console.testsupport.ProjectTomlReader;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Holds the stop-event limit equal to the value in project.toml, which console-server cannot read at run time. */
class StopEventSettingsTest {

    @Test
    void maxEventAhead_default_equalsProjectTomlCleaningMaxEventAheadSeconds() throws IOException {
        long seconds = ProjectTomlReader.loadSeconds("cleaning", "max_event_ahead_seconds");

        Duration maxEventAhead = PlatformSettingsFactory.create(Map.of()).stopEvent().maxEventAhead();

        assertThat(maxEventAhead).isEqualTo(Duration.ofSeconds(seconds));
    }
}
