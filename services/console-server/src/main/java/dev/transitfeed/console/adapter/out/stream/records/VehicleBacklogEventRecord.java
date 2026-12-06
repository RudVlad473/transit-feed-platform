package dev.transitfeed.console.adapter.out.stream.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;

/**
 * The backlog frame of contracts/vehicle-backlog-event.schema.json, field for field: the recent
 * points of every vehicle, sent once as the first event of a connection.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehicleBacklogEventRecord(@JsonProperty("vehicles") List<BacklogVehicleRecord> vehicles) {

    public static VehicleBacklogEventRecord from(List<VehicleTrailRecord> trails) {
        return new VehicleBacklogEventRecord(
                trails.stream()
                        .map(
                                trail ->
                                        new BacklogVehicleRecord(
                                                trail.vehicleId().operatorId(),
                                                trail.vehicleId().vehicleNumber(),
                                                trail.mode(),
                                                trail.points().stream()
                                                        .map(
                                                                point ->
                                                                        new BacklogPointRecord(
                                                                                point.timeMillis(),
                                                                                point.latitude(),
                                                                                point.longitude()))
                                                        .toList()))
                        .toList());
    }
}
