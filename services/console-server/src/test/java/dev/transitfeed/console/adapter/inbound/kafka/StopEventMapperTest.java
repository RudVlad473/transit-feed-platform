package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.events.StopEvent;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class StopEventMapperTest {

    private static final VehicleIdRecord VEHICLE = new VehicleIdRecord("0055", "01216");

    private final StopEventMapper mapper = new StopEventMapper();

    @Test
    void toDomain_arrivalAtAPassengerStop_carriesTheVehicleModeEventTimeAndCoordinates() {
        StopEvent arrival = report("ARS").setLatitude(60.17).setLongitude(24.94).build();

        assertThat(mapper.toDomain(arrival))
                .contains(new StopEventRecord(
                        VEHICLE, StopEventTypeEnum.ARS, "tram", Instant.parse("2026-12-07T18:00:00Z"), 60.17, 24.94));
    }

    @Test
    void toDomain_departureWithoutCoordinates_carriesNone() {
        StopEvent departure = report("DEP").build();

        assertThat(mapper.toDomain(departure))
                .contains(new StopEventRecord(
                        VEHICLE, StopEventTypeEnum.DEP, "tram", Instant.parse("2026-12-07T18:00:00Z"), null, null));
    }

    @Test
    void toDomain_arrivalAtTheRadius_isEmpty() {
        StopEvent entered = report("ARR").setLatitude(60.17).setLongitude(24.94).build();

        assertThat(mapper.toDomain(entered)).isEmpty();
    }

    @Test
    void toDomain_arrivalAtAPassengerStopWithoutALatitude_isEmpty() {
        StopEvent arrival = report("ARS").setLongitude(24.94).build();

        assertThat(mapper.toDomain(arrival)).isEmpty();
    }

    @Test
    void toDomain_arrivalAtAPassengerStopWithoutALongitude_isEmpty() {
        StopEvent arrival = report("ARS").setLatitude(60.17).build();

        assertThat(mapper.toDomain(arrival)).isEmpty();
    }

    @Test
    void toDomain_unknownEventType_isEmpty() {
        StopEvent unknown = report("PDE").setLatitude(60.17).setLongitude(24.94).build();

        assertThat(mapper.toDomain(unknown)).isEmpty();
    }

    @Test
    void toDomain_eventTimeAnHourAheadOfTheIngestTime_isCappedAtFiveSecondsAfterIt() {
        StopEvent departure = report("DEP").setEventTime(Instant.parse("2026-12-07T19:00:00Z")).build();

        assertThat(mapper.toDomain(departure))
                .map(StopEventRecord::eventTime)
                .contains(Instant.parse("2026-12-07T18:00:06Z"));
    }

    @Test
    void toDomain_eventTimeSixSecondsAheadOfTheIngestTime_isCappedAtFiveSecondsAfterIt() {
        StopEvent departure = report("DEP").setEventTime(Instant.parse("2026-12-07T18:00:07Z")).build();

        Optional<StopEventRecord> event = mapper.toDomain(departure);

        assertThat(event)
                .map(StopEventRecord::eventTime)
                .contains(Instant.parse("2026-12-07T18:00:06Z"));
    }

    @Test
    void toDomain_eventTimeFourSecondsAheadOfTheIngestTime_isKept() {
        StopEvent departure = report("DEP").setEventTime(Instant.parse("2026-12-07T18:00:05Z")).build();

        assertThat(mapper.toDomain(departure))
                .map(StopEventRecord::eventTime)
                .contains(Instant.parse("2026-12-07T18:00:05Z"));
    }

    private static StopEvent.Builder report(String eventType) {
        return StopEvent.newBuilder()
                .setEventType(eventType)
                .setOperatorId("0055")
                .setVehicleNumber("01216")
                .setMode("tram")
                .setStopId("1020453")
                .setEventTime(Instant.parse("2026-12-07T18:00:00Z"))
                .setIngestTime(Instant.parse("2026-12-07T18:00:01Z"));
    }
}
