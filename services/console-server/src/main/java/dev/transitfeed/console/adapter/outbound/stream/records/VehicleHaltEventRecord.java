package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** The push message of contracts/vehicle-halt-event.schema.json, field for field, absent values as explicit nulls. */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehicleHaltEventRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("halted") boolean halted,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("latitude") @Nullable Double latitude,
        @JsonProperty("longitude") @Nullable Double longitude) {

    public static VehicleHaltEventRecord from(HaltChangeRecord change) {
        return new VehicleHaltEventRecord(
                change.vehicle().operatorId(),
                change.vehicle().vehicleNumber(),
                change.mode(),
                change.halted(),
                change.eventTime(),
                change.latitude(),
                change.longitude());
    }
}
