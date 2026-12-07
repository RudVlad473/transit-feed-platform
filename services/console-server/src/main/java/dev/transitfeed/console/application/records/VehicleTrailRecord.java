package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.List;

/**
 * The copy of one Vehicle's trail that is handed out of the application. {@code ingestTimeMillis} is
 * the newest Ingest time of any report of the Vehicle, kept as a point or not, in epoch milliseconds.
 */
public record VehicleTrailRecord(
        VehicleIdRecord vehicleId, String mode, long ingestTimeMillis, List<TrailPointRecord> points) {}
