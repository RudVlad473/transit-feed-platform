package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;

/** One Vehicle of the answer; a point is written as the array [time_ms, latitude, longitude]. */
public record MomentVehicleRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("ingest_time_ms") long ingestTimeMs,
        @JsonProperty("points") List<List<Number>> points) {

    public static MomentVehicleRecord from(VehicleTrailRecord trail) {
        return new MomentVehicleRecord(
                trail.vehicleId().operatorId(),
                trail.vehicleId().vehicleNumber(),
                trail.mode(),
                trail.ingestTimeMillis(),
                trail.points().stream()
                        .map(point -> List.<Number>of(point.timeMillis(), point.latitude(), point.longitude()))
                        .toList());
    }
}
