package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.EndedHaltRecord;
import java.time.Instant;

/** One ended halt of the answer. */
public record MomentEndedHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("end_time") Instant endTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    public static MomentEndedHaltRecord from(EndedHaltRecord halt) {
        return new MomentEndedHaltRecord(
                halt.vehicle().operatorId(),
                halt.vehicle().vehicleNumber(),
                halt.mode(),
                halt.eventTime(),
                halt.endTime(),
                halt.latitude(),
                halt.longitude());
    }
}
