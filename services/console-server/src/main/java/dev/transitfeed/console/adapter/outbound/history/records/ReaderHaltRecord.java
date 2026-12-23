package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;

/** One halted Vehicle of the reader's answer. */
public record ReaderHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    public HaltChangeRecord toHalt() {
        return new HaltChangeRecord(
                new VehicleIdRecord(operatorId, vehicleNumber), mode, true, eventTime, latitude, longitude);
    }
}
