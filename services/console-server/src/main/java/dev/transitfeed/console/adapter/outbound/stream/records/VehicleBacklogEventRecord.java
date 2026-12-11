package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;
import java.util.Optional;

/**
 * The backlog frame of contracts/vehicle-backlog-event.schema.json, field for field: the recent
 * points of every vehicle and the vehicles halted, sent once as the first event of a connection.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehicleBacklogEventRecord(
        @JsonProperty("vehicles") List<BacklogVehicleRecord> vehicles,
        @JsonProperty("halts") List<BacklogHaltRecord> halts) {

    public static VehicleBacklogEventRecord from(List<VehicleTrailRecord> trails, List<HaltChangeRecord> halts) {
        return new VehicleBacklogEventRecord(
                trails.stream()
                        .map(
                                trail ->
                                        new BacklogVehicleRecord(
                                                trail.vehicleId().operatorId(),
                                                trail.vehicleId().vehicleNumber(),
                                                trail.mode(),
                                                trail.ingestTimeMillis(),
                                                trail.points().stream()
                                                        .map(
                                                                point ->
                                                                        new BacklogPointRecord(
                                                                                point.timeMillis(),
                                                                                point.latitude(),
                                                                                point.longitude()))
                                                        .toList()))
                        .toList(),
                halts.stream().map(BacklogHaltRecord::from).flatMap(Optional::stream).toList());
    }
}
