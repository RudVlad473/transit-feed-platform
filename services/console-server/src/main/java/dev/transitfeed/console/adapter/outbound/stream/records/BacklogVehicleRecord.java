package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/** One vehicle of the backlog frame. */
public record BacklogVehicleRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("ingest_time_ms") long ingestTimeMs,
        @JsonProperty("points") List<BacklogPointRecord> points) {}
