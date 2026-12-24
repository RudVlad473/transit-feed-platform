package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The recent positions kept for the backlog frame that opens every connection.
 *
 * <p>{@code minPointSpacing} is the least time between two kept points of a vehicle (0s keeps all);
 * {@code maxHeldPoints} bounds the snapshots held by opening connections, past which one gets 503.
 * The defaults' measurement and the {@code project.toml} lower bounds: ADR 0009.
 */
public record BacklogSettingsRecord(
        @DurationMin(seconds = 1) @DefaultValue("3m") Duration window,
        @DurationMin(seconds = 1) @DefaultValue("270s") Duration retention,
        @Min(1) @DefaultValue("300") int maxPointsPerVehicle,
        @DurationMin(millis = 0) @DefaultValue("3s") Duration minPointSpacing,
        @Min(1) @DefaultValue("1000000") long maxHeldPoints,
        @DurationMin(seconds = 1) @DefaultValue("30s") Duration vehicleAgeLimit) {}
