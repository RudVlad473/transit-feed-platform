package dev.transitfeed.console.adapters.stream;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonValue;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;

/**
 * The backlog frame of contracts/vehicle-backlog-event.schema.json, field for field: the recent
 * points of every vehicle, sent once as the first event of a connection.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehicleBacklogEvent(@JsonProperty("vehicles") List<Vehicle> vehicles) {

    public record Vehicle(
            @JsonProperty("operator_id") String operatorId,
            @JsonProperty("vehicle_number") String vehicleNumber,
            @JsonProperty("mode") String mode,
            @JsonProperty("points") List<Point> points) {}

    /** Written as the array [time_ms, latitude, longitude], so no property names repeat per point. */
    public record Point(long timeMillis, double latitude, double longitude) {

        @JsonValue
        List<Number> asArray() {
            return List.of(timeMillis, latitude, longitude);
        }
    }

    public static VehicleBacklogEvent from(List<VehicleTrailRecord> trails) {
        return new VehicleBacklogEvent(
                trails.stream()
                        .map(
                                trail ->
                                        new Vehicle(
                                                trail.vehicleId().operatorId(),
                                                trail.vehicleId().vehicleNumber(),
                                                trail.mode(),
                                                trail.points().stream()
                                                        .map(point -> new Point(point.timeMillis(), point.latitude(), point.longitude()))
                                                        .toList()))
                        .toList());
    }
}
