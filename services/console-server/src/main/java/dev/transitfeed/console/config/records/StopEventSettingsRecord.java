package dev.transitfeed.console.config.records;

import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The limit on a stop event's Event time, held by a test equal to {@code project.toml}
 * {@code [cleaning] max_event_ahead_seconds}, which the refinement processor applies to Position reports.
 */
public record StopEventSettingsRecord(
        @DurationMin(millis = 0) @DefaultValue("5s") Duration maxEventAhead) {}
