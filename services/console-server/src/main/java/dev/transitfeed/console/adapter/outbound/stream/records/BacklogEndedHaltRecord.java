package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.EndedHaltRecord;
import java.time.Instant;

/** One ended halt of the backlog frame. */
public record BacklogEndedHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("end_time") Instant endTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    public static BacklogEndedHaltRecord from(EndedHaltRecord halt) {
        return new BacklogEndedHaltRecord(
                halt.vehicle().operatorId(),
                halt.vehicle().vehicleNumber(),
                halt.mode(),
                halt.eventTime(),
                halt.endTime(),
                halt.latitude(),
                halt.longitude());
    }
}
