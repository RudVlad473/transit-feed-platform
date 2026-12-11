package dev.transitfeed.console.adapter.inbound.kafka;

import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import java.util.Optional;

/**
 * The only converter from the Avro record to the domain type. The deserializer is configured for
 * the specific record, so the generated class is the only Avro type that appears here.
 */
public class VehiclePositionMapper {

    /** Empty when the record carries no latitude or no longitude: such a report cannot be drawn. */
    public Optional<PositionReportRecord> toDomain(CleanVehiclePosition avro) {
        Double latitude = avro.getLatitude();
        Double longitude = avro.getLongitude();
        if (latitude == null || longitude == null) {
            return Optional.empty();
        }
        return Optional.of(
                new PositionReportRecord(
                        new VehicleIdRecord(avro.getOperatorId(), avro.getVehicleNumber()),
                        avro.getMode(),
                        avro.getRouteId(),
                        avro.getDesignation(),
                        avro.getDirection(),
                        avro.getHeadingDegrees(),
                        avro.getSpeedMs(),
                        avro.getDelaySeconds(),
                        latitude,
                        longitude,
                        avro.getEventTime(),
                        avro.getIngestTime()));
    }
}
