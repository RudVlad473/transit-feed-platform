package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecentPositionsBufferTest {

    private static final Instant TEN = Instant.parse("2026-11-25T10:00:00Z");

    private static RecentPositionsBuffer buffer(Duration spacing) {
        return new RecentPositionsBuffer(Duration.ofMinutes(3), 300, spacing);
    }

    private static PositionReportRecord report(
            String vehicleNumber, String mode, Instant eventTime, Instant ingestTime, double latitude, double longitude) {
        return new PositionReportRecord(
                new VehicleIdRecord("0055", vehicleNumber),
                mode,
                null,
                null,
                null,
                null,
                null,
                null,
                latitude,
                longitude,
                eventTime,
                ingestTime);
    }

    private static PositionReportRecord report(String vehicleNumber, Instant time, double latitude, double longitude) {
        return report(vehicleNumber, "bus", time, time, latitude, longitude);
    }

    private static VehicleTrailRecord trailOf(RecentPositionsBuffer positions, String vehicleNumber) {
        return positions.snapshot().stream()
                .filter(trail -> trail.vehicleId().equals(new VehicleIdRecord("0055", vehicleNumber)))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void snapshot_twoReportsOfOneVehicle_holdsBothOldestFirstWithTheNewestMode() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        positions.add(report("01216", "bus", TEN, TEN, 60.1, 24.9));
        positions.add(report("01216", "tram", TEN.plusSeconds(1), TEN.plusSeconds(1), 60.2, 25.0));

        VehicleTrailRecord trail = trailOf(positions, "01216");
        assertThat(trail.mode()).isEqualTo("tram");
        assertThat(trail.points())
                .containsExactly(new TrailPointRecord(1795600800000L, 60.1, 24.9), new TrailPointRecord(1795600801000L, 60.2, 25.0));
    }

    @Test
    void add_eventTimeAfterIngestTime_keepsTheEventTime() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        positions.add(report("01216", "bus", TEN.plusSeconds(5), TEN.plusSeconds(1), 60.1, 24.9));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new TrailPointRecord(1795600805000L, 60.1, 24.9));
    }

    @Test
    void add_pointOlderThanTheWindowBehindTheVehiclesNewest_isDropped() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusSeconds(100), 60.2, 25.0));
        positions.add(report("01216", TEN.plusSeconds(200), 60.3, 25.1));

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new TrailPointRecord(1795600900000L, 60.2, 25.0), new TrailPointRecord(1795601000000L, 60.3, 25.1));
    }

    @Test
    void add_moreReportsThanThePointCap_keepsTheNewestOnes() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        for (int i = 0; i < 305; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0 + i / 1000.0, 24.9));
        }

        List<TrailPointRecord> points = trailOf(positions, "01216").points();
        assertThat(points).hasSize(300);
        assertThat(points.getFirst().timeMillis()).isEqualTo(1795600800500L);
        assertThat(points.getLast().timeMillis()).isEqualTo(1795600830400L);
    }

    @Test
    void add_reportsCloserThanTheMinimumSpacing_keepsOnlyThoseSpacedApart() {
        RecentPositionsBuffer positions = buffer(Duration.ofSeconds(2));

        for (int second = 0; second <= 3; second++) {
            positions.add(report("01216", TEN.plusSeconds(second), 60.0 + second, 24.9));
        }

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new TrailPointRecord(1795600800000L, 60.0, 24.9), new TrailPointRecord(1795600802000L, 62.0, 24.9));
    }

    @Test
    void add_reportAtOrBeforeTheNewestKeptPoint_isNotKept() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);
        positions.add(report("01216", TEN.plusSeconds(5), 60.1, 24.9));

        positions.add(report("01216", TEN.plusSeconds(5), 61.0, 25.5));
        positions.add(report("01216", TEN.plusSeconds(3), 62.0, 26.5));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new TrailPointRecord(1795600805000L, 60.1, 24.9));
    }

    @Test
    void snapshot_reportInsideThePointSpacing_movesTheIngestTimeAlthoughNoPointIsKept() {
        RecentPositionsBuffer positions = buffer(Duration.ofSeconds(3));
        Instant first = Instant.parse("2026-12-07T18:00:00.000Z");
        Instant second = Instant.parse("2026-12-07T18:00:01.000Z");

        positions.add(report("01216", "bus", first, first, 60.1, 24.9));
        positions.add(report("01216", "bus", second, second, 60.2, 25.0));

        VehicleTrailRecord trail = trailOf(positions, "01216");
        assertThat(trail.points()).containsExactly(new TrailPointRecord(1796666400000L, 60.1, 24.9));
        assertThat(trail.ingestTimeMillis()).isEqualTo(1796666401000L);
    }

    @Test
    void add_reportWithAnOlderIngestTime_keepsTheNewestIngestTime() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);
        positions.add(report("01216", "bus", TEN, TEN.plusSeconds(5), 60.1, 24.9));

        positions.add(report("01216", "bus", TEN.plusSeconds(1), TEN.plusSeconds(2), 60.2, 25.0));

        assertThat(trailOf(positions, "01216").ingestTimeMillis()).isEqualTo(1795600805000L);
    }

    @Test
    void add_vehicleSilentForAWholeWindow_isRemoved() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);
        positions.add(report("A", TEN, 60.1, 24.9));

        positions.add(report("B", TEN.plusSeconds(200), 60.2, 25.0));

        assertThat(positions.vehicleCount()).isEqualTo(1);
        assertThat(positions.snapshot()).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("B");
    }

    @Test
    void add_pointExactlyOneWindowBehindTheNewest_isKept() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusSeconds(180), 60.2, 25.0));

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new TrailPointRecord(1795600800000L, 60.1, 24.9), new TrailPointRecord(1795600980000L, 60.2, 25.0));
    }

    @Test
    void add_pointOneMillisecondMoreThanAWindowBehindTheNewest_isDropped() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusMillis(180_001), 60.2, 25.0));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new TrailPointRecord(1795600980001L, 60.2, 25.0));
    }

    @Test
    void add_vehicleSilentForExactlyAWindow_isKept() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);
        positions.add(report("A", TEN, 60.1, 24.9));

        positions.add(report("B", TEN.plusSeconds(180), 60.2, 25.0));

        assertThat(positions.snapshot())
                .extracting(trail -> trail.vehicleId().vehicleNumber())
                .containsExactlyInAnyOrder("A", "B");
    }

    @Test
    void add_newestReportExactlyOneWindowAfterTheFirst_removesAVehicleAlreadyOutsideIt() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);
        positions.add(report("B", TEN, 60.1, 24.9));
        positions.add(report("A", TEN.minusSeconds(1), 60.2, 25.0));

        positions.add(report("C", TEN.plusSeconds(180), 60.3, 25.1));

        assertThat(positions.snapshot())
                .extracting(trail -> trail.vehicleId().vehicleNumber())
                .containsExactlyInAnyOrder("B", "C");
    }

    @Test
    void add_exactlyThePointCap_keepsEveryPoint() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        for (int i = 0; i < 300; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0, 24.9));
        }

        assertThat(trailOf(positions, "01216").points()).hasSize(300);
        assertThat(trailOf(positions, "01216").points().getFirst().timeMillis()).isEqualTo(1795600800000L);
    }

    @Test
    void add_oneReportPastThePointCap_dropsOnlyTheOldest() {
        RecentPositionsBuffer positions = buffer(Duration.ZERO);

        for (int i = 0; i < 301; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0, 24.9));
        }

        assertThat(trailOf(positions, "01216").points()).hasSize(300);
        assertThat(trailOf(positions, "01216").points().getFirst().timeMillis()).isEqualTo(1795600800100L);
    }
}
