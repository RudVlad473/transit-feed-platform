package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.List;

/** The copy of one Vehicle's trail that is handed out of the application. */
public record VehicleTrailRecord(VehicleIdRecord vehicleId, String mode, List<TrailPointRecord> points) {}
