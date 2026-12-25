package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.BacklogSnapshotRecord;
import java.util.List;
import java.util.Optional;

/**
 * The backlog frame of contracts/vehicle-backlog-event.schema.json, field for field: the recent
 * points of every vehicle, the vehicles halted and the halts just ended, sent once as the first event
 * of a connection.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehicleBacklogEventRecord(
        @JsonProperty("vehicles") List<BacklogVehicleRecord> vehicles,
        @JsonProperty("halts") List<BacklogHaltRecord> halts,
        @JsonProperty("ended_halts") List<BacklogEndedHaltRecord> endedHalts) {

    public static VehicleBacklogEventRecord from(BacklogSnapshotRecord snapshot) {
        return new VehicleBacklogEventRecord(
                snapshot.trails().stream()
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
                snapshot.halts().stream()
                        .map(BacklogHaltRecord::from)
                        .flatMap(Optional::stream)
                        .toList(),
                snapshot.endedHalts().stream().map(BacklogEndedHaltRecord::from).toList());
    }
}
