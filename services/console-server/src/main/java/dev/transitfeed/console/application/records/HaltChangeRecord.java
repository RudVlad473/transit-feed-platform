package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * Whether a Vehicle is halted as of {@code eventTime}. The coordinates are those of the {@code ARS}
 * that began the halt, also on the change that ends it.
 */
public record HaltChangeRecord(
        VehicleIdRecord vehicle,
        String mode,
        boolean halted,
        Instant eventTime,
        @Nullable Double latitude,
        @Nullable Double longitude) {}
