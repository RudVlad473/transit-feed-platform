package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import java.time.Instant;
import java.util.Optional;

/** One halted vehicle of the backlog frame. */
public record BacklogHaltRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude) {

    /** Empty for a halt that lacks a coordinate: the frame lists only halts that can be placed. */
    public static Optional<BacklogHaltRecord> from(HaltChangeRecord halt) {
        Double latitude = halt.latitude();
        Double longitude = halt.longitude();
        if (latitude == null || longitude == null) {
            return Optional.empty();
        }
        return Optional.of(new BacklogHaltRecord(
                halt.vehicle().operatorId(),
                halt.vehicle().vehicleNumber(),
                halt.mode(),
                halt.eventTime(),
                latitude,
                longitude));
    }
}
