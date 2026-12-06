package dev.transitfeed.console.domain.records;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * One Position report that has coordinates. {@code mode} stays a string because the Avro field is
 * one by design. A delay of null means unknown and is never 0.
 */
public record PositionReportRecord(
        VehicleIdRecord vehicleId,
        String mode,
        @Nullable String routeId,
        @Nullable String designation,
        @Nullable Integer direction,
        @Nullable Integer headingDegrees,
        @Nullable Double speedMs,
        @Nullable Integer delaySeconds,
        double latitude,
        double longitude,
        Instant eventTime,
        Instant ingestTime) {}
