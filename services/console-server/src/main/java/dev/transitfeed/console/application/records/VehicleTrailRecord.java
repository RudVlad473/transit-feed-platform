package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.List;

/** One Vehicle's kept points, oldest first, with the Mode of its newest kept report. */
public record VehicleTrailRecord(VehicleIdRecord vehicleId, String mode, List<TrailPointRecord> points) {}
