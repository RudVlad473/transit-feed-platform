package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The recent positions kept for the live backlog frame and for the newest past moments.
 *
 * <p>{@code window} is what the frame that opens every connection holds, and how far a past moment's
 * trail reaches. {@code retention} is how long points and halts are kept, and how far back the replay
 * after a restart starts; a past moment is answered from them. Its default is ADR-tech-0023's: the
 * window, plus the lag of the lake at p99 (72,595 ms, C-046 rule 7), plus the 10 s at which the history
 * reader refreshes its newest recorded moment, rounded up to 30 s.
 *
 * <p>{@code minPointSpacing} is the least time between two kept points of a vehicle (0s keeps all);
 * {@code maxHeldPoints} bounds the snapshots held by opening connections, past which one gets 503.
 * {@code vehicleAgeLimit} applies to a past moment only: the live frame leaves the limit to the
 * browser. The measurement of the window and spacing defaults, and the {@code project.toml} lower
 * bounds: ADR 0009.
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
