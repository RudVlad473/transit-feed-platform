package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import java.time.Instant;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class VehiclePositionMapperTest {

    private static final Instant EVENT_TIME = Instant.parse("2026-11-25T10:00:00Z");
    private static final Instant INGEST_TIME = Instant.parse("2026-11-25T10:00:01.250Z");

    private final VehiclePositionMapper mapper = new VehiclePositionMapper();

    @Test
    void toDomain_fullRecord_carriesEveryPushedValue() {
        Optional<PositionReportRecord> report = mapper.toDomain(record(60.1699, 24.9384, 57));

        assertThat(report)
                .contains(
                        new PositionReportRecord(
                                new VehicleIdRecord("0055", "01216"),
                                "bus",
                                "2550",
                                "55",
                                1,
                                90,
                                5.5,
                                57,
                                60.1699,
                                24.9384,
                                EVENT_TIME,
                                INGEST_TIME));
    }

    @Test
    void toDomain_nullLatitude_isNotAReport() {
        Optional<PositionReportRecord> report = mapper.toDomain(record(null, 24.9384, 57));

        assertThat(report).isEmpty();
    }

    @Test
    void toDomain_nullLongitude_isNotAReport() {
        Optional<PositionReportRecord> report = mapper.toDomain(record(60.1699, null, 57));

        assertThat(report).isEmpty();
    }

    @Test
    void toDomain_nullDelay_staysNullAndIsNotZero() {
        Optional<PositionReportRecord> report = mapper.toDomain(record(60.1699, 24.9384, null));

        assertThat(report).isPresent();
        assertThat(report.get().delaySeconds()).isNull();
    }

    @Test
    void toDomain_zeroDelay_staysZero() {
        Optional<PositionReportRecord> report = mapper.toDomain(record(60.1699, 24.9384, 0));

        assertThat(report.get().delaySeconds()).isEqualTo(0);
    }

    private static CleanVehiclePosition record(
            @Nullable Double latitude, @Nullable Double longitude, @Nullable Integer delaySeconds) {
        return new CleanVehiclePosition(
                "0055",
                "01216",
                null,
                "bus",
                "2550",
                "55",
                1,
                null,
                null,
                null,
                null,
                EVENT_TIME,
                INGEST_TIME,
                latitude,
                longitude,
                90,
                5.5,
                delaySeconds,
                1);
    }
}
