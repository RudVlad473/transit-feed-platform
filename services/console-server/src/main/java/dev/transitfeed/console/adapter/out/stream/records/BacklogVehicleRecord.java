package dev.transitfeed.console.adapter.out.stream.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/** One vehicle of the backlog frame: its identity, mode and recent points. */
public record BacklogVehicleRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("points") List<BacklogPointRecord> points) {}
