package dev.transitfeed.console.adapter.inbound.kafka;

import dev.transitfeed.console.adapter.inbound.kafka.enums.StopEventWireTypeEnum;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.events.StopEvent;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** The converter from the Avro stop event to the domain type. */
public class StopEventMapper {

    private static final Logger LOG = LoggerFactory.getLogger(StopEventMapper.class);

    /**
     * Empty for a report that changes no halt (ARR), for an ARS that cannot be placed
     * for lack of a latitude or a longitude, and for a type not known here.
     */
    public Optional<StopEventRecord> toDomain(StopEvent avro) {
        Optional<StopEventWireTypeEnum> wireType = StopEventWireTypeEnum.parse(avro.getEventType());
        if (wireType.isEmpty()) {
            LOG.warn("skipping a stop event of the unknown type {} of Vehicle {}/{}",
                    avro.getEventType(), avro.getOperatorId(), avro.getVehicleNumber());
            return Optional.empty();
        }
        return switch (wireType.get()) {
            case ARS -> arrival(avro);
            case DEP -> Optional.of(event(avro, StopEventTypeEnum.DEP));
            case ARR -> Optional.empty();
        };
    }

    private static Optional<StopEventRecord> arrival(StopEvent avro) {
        if (avro.getLatitude() == null || avro.getLongitude() == null) {
            LOG.warn("skipping an ARS with no coordinates of Vehicle {}/{}",
                    avro.getOperatorId(), avro.getVehicleNumber());
            return Optional.empty();
        }
        return Optional.of(event(avro, StopEventTypeEnum.ARS));
    }

    private static StopEventRecord event(StopEvent avro, StopEventTypeEnum type) {
        return new StopEventRecord(
                new VehicleIdRecord(avro.getOperatorId(), avro.getVehicleNumber()),
                type,
                avro.getMode(),
                avro.getEventTime(),
                avro.getIngestTime(),
                avro.getLatitude(),
                avro.getLongitude());
    }
}
