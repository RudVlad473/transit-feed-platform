package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import java.time.Instant;
import java.util.Optional;

/** One halted Vehicle of the answer. */
public record MomentHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    /** Empty for a halt that lacks a coordinate: the answer lists only halts that can be placed. */
    public static Optional<MomentHaltRecord> from(HaltChangeRecord halt) {
        Double latitude = halt.latitude();
        Double longitude = halt.longitude();
        if (latitude == null || longitude == null) {
            return Optional.empty();
        }
        return Optional.of(new MomentHaltRecord(
                halt.vehicle().operatorId(),
                halt.vehicle().vehicleNumber(),
                halt.mode(),
                halt.eventTime(),
                latitude,
                longitude));
    }
}
