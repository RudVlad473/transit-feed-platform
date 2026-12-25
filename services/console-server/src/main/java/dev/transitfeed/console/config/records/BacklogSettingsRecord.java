package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Recent positions for the live backlog frame and the newest past moments. {@code window} is what an
 * opening connection gets and how far a past trail reaches; {@code retention}, how long points and
 * halts are kept and replayed after a restart (ADR-tech-0023: window + p99 lake lag 72,595 ms (C-046
 * rule 7) + 10 s reader refresh, rounded up to 30 s). {@code minPointSpacing}: least time between kept
 * points (0s keeps all). {@code maxHeldPoints}: points held by opening connections before a 503.
 * {@code vehicleAgeLimit}: past moments only. Defaults and {@code project.toml} bounds: ADR 0009.
 */
public record BacklogSettingsRecord(
        @DurationMin(seconds = 1) @DefaultValue("3m") Duration window,
        @DurationMin(seconds = 1) @DefaultValue("270s") Duration retention,
        @Min(1) @DefaultValue("300") int maxPointsPerVehicle,
        @DurationMin(millis = 0) @DefaultValue("3s") Duration minPointSpacing,
        @Min(1) @DefaultValue("1000000") long maxHeldPoints,
        @DurationMin(seconds = 1) @DefaultValue("30s") Duration vehicleAgeLimit) {

    /** @throws IllegalArgumentException if the retention is shorter than the window */
    public BacklogSettingsRecord {
        if (retention.compareTo(window) < 0) {
            throw new IllegalArgumentException(
                    "platform.backlog.retention " + retention + " is shorter than platform.backlog.window " + window);
        }
    }
}
