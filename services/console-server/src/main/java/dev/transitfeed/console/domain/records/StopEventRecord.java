package dev.transitfeed.console.domain.records;

import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** One Arrival or Departure of a Vehicle at a Stop. The coordinates are null when the report carries none. */
public record StopEventRecord(
        VehicleIdRecord vehicle,
        StopEventTypeEnum type,
        String mode,
        Instant eventTime,
        @Nullable Double latitude,
        @Nullable Double longitude) {}
