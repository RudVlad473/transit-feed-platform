package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.List;

/** One Vehicle of the reader's answer; a point is the array [time_ms, latitude, longitude]. */
public record ReaderVehicleRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("ingest_time_ms") long ingestTimeMs,
        @JsonProperty("points") List<List<Number>> points) {

    /** @throws IllegalArgumentException if a point is not three numbers */
    public VehicleTrailRecord toTrail() {
        return new VehicleTrailRecord(
                new VehicleIdRecord(operatorId, vehicleNumber),
                mode,
                ingestTimeMs,
                points.stream().map(ReaderVehicleRecord::toPoint).toList());
    }

    private static TrailPointRecord toPoint(List<Number> point) {
        if (point.size() != 3) {
            throw new IllegalArgumentException("a point is [time_ms, latitude, longitude], not " + point);
        }
        return new TrailPointRecord(
                point.get(0).longValue(), point.get(1).doubleValue(), point.get(2).doubleValue());
    }
}
