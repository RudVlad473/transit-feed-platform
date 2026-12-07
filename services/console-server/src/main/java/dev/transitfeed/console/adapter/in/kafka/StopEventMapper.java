package dev.transitfeed.console.adapter.in.kafka;

import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.events.StopEvent;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** The converter from the Avro stop event to the domain type. */
public class StopEventMapper {

    private static final Logger LOG = LoggerFactory.getLogger(StopEventMapper.class);

    /**
     * The value of {@code project.toml} {@code [cleaning] max_event_ahead_seconds}, which the
     * refinement processor applies to Position reports. Stop events do not pass through it.
     */
    private static final Duration MAX_EVENT_AHEAD = Duration.ofSeconds(5);

    /**
     * Empty for a report that changes no halt ({@code ARR}), for an {@code ARS} that cannot be placed
     * for lack of a latitude or a longitude, and for a type not known here.
     */
    public Optional<StopEventRecord> toDomain(StopEvent avro) {
        String type = avro.getEventType();
        if (type.equals("ARS")) {
            return arrival(avro);
        }
        if (type.equals("DEP")) {
            return Optional.of(event(avro, StopEventTypeEnum.DEP));
        }
        if (!type.equals("ARR")) {
            LOG.warn("skipping a stop event of the unknown type {} of Vehicle {}/{}",
                    type, avro.getOperatorId(), avro.getVehicleNumber());
        }
        return Optional.empty();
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
                cappedEventTime(avro),
                avro.getLatitude(),
                avro.getLongitude());
    }

    /** Uncapped, one Vehicle clock far ahead would sweep every other Vehicle out of the halted state. */
    private static Instant cappedEventTime(StopEvent avro) {
        Instant latest = avro.getIngestTime().plus(MAX_EVENT_AHEAD);
        return avro.getEventTime().isAfter(latest) ? latest : avro.getEventTime();
    }
}
