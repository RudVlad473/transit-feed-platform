package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;

/** A halt that began at eventTime and ended at endTime, at the coordinates of the Arrival. */
public record EndedHaltRecord(
        VehicleIdRecord vehicle, String mode, Instant eventTime, Instant endTime, double latitude, double longitude) {}
