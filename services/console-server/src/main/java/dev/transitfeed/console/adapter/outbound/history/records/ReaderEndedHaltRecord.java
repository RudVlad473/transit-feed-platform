package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.EndedHaltRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;

/** One ended halt of the reader's answer. */
public record ReaderEndedHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("end_time") Instant endTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    public EndedHaltRecord toEndedHalt() {
        return new EndedHaltRecord(
                new VehicleIdRecord(operatorId, vehicleNumber), mode, eventTime, endTime, latitude, longitude);
    }
}
