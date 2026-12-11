package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * The push message of contracts/vehicle-position-event.schema.json, field for field. Absent
 * values are written as explicit nulls, so a delay of null reaches the browser as null.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record VehiclePositionEventRecord(
        @JsonProperty("operator_id") String operatorId,
        @JsonProperty("vehicle_number") String vehicleNumber,
        @JsonProperty("mode") String mode,
        @JsonProperty("route_id") @Nullable String routeId,
        @JsonProperty("designation") @Nullable String designation,
        @JsonProperty("direction") @Nullable Integer direction,
        @JsonProperty("latitude") double latitude,
        @JsonProperty("longitude") double longitude,
        @JsonProperty("heading_degrees") @Nullable Integer headingDegrees,
        @JsonProperty("speed_ms") @Nullable Double speedMs,
        @JsonProperty("delay_seconds") @Nullable Integer delaySeconds,
        @JsonProperty("event_time") Instant eventTime,
        @JsonProperty("ingest_time") Instant ingestTime) {

    public static VehiclePositionEventRecord from(PositionReportRecord report) {
        return new VehiclePositionEventRecord(
                report.vehicleId().operatorId(),
                report.vehicleId().vehicleNumber(),
                report.mode(),
                report.routeId(),
                report.designation(),
                report.direction(),
                report.latitude(),
                report.longitude(),
                report.headingDegrees(),
                report.speedMs(),
                report.delaySeconds(),
                report.eventTime(),
                report.ingestTime());
    }
}
