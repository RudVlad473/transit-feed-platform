package dev.transitfeed.console.kafka;

import dev.transitfeed.console.domain.PositionReport;
import dev.transitfeed.console.domain.VehicleId;
import dev.transitfeed.events.VehiclePosition;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * The only converter from the Avro record to the domain type. The deserializer is configured for
 * the specific record, so the generated class is the only Avro type that appears here.
 */
@Component
public class VehiclePositionMapper {

    /** Empty when the record carries no latitude or no longitude: such a report cannot be drawn. */
    public Optional<PositionReport> toDomain(VehiclePosition avro) {
        Double latitude = avro.getLatitude();
        Double longitude = avro.getLongitude();
        if (latitude == null || longitude == null) {
            return Optional.empty();
        }
        return Optional.of(
                new PositionReport(
                        new VehicleId(avro.getOperatorId(), avro.getVehicleNumber()),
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
