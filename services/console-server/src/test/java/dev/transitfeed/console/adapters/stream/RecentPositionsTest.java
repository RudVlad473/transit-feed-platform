package dev.transitfeed.console.adapters.stream;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.adapters.stream.RecentPositions.Point;
import dev.transitfeed.console.adapters.stream.RecentPositions.VehicleTrail;
import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.console.model.VehicleId;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecentPositionsTest {

    private static final Instant TEN = Instant.parse("2026-11-25T10:00:00Z");

    private static RecentPositions buffer(Duration spacing) {
        return new RecentPositions(Duration.ofMinutes(3), 300, spacing);
    }

    private static PositionReport report(
            String vehicleNumber, String mode, Instant eventTime, Instant ingestTime, double latitude, double longitude) {
        return new PositionReport(
                new VehicleId("0055", vehicleNumber),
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

    private static PositionReport report(String vehicleNumber, Instant time, double latitude, double longitude) {
        return report(vehicleNumber, "bus", time, time, latitude, longitude);
    }

    private static VehicleTrail trailOf(RecentPositions positions, String vehicleNumber) {
        return positions.snapshot().stream()
                .filter(trail -> trail.vehicleId().equals(new VehicleId("0055", vehicleNumber)))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void snapshot_twoReportsOfOneVehicle_holdsBothOldestFirstWithTheNewestMode() {
        RecentPositions positions = buffer(Duration.ZERO);

        positions.add(report("01216", "bus", TEN, TEN, 60.1, 24.9));
        positions.add(report("01216", "tram", TEN.plusSeconds(1), TEN.plusSeconds(1), 60.2, 25.0));

        VehicleTrail trail = trailOf(positions, "01216");
        assertThat(trail.mode()).isEqualTo("tram");
        assertThat(trail.points())
                .containsExactly(new Point(1795600800000L, 60.1, 24.9), new Point(1795600801000L, 60.2, 25.0));
    }

    @Test
    void add_eventTimeAfterIngestTime_keepsTheIngestTime() {
        RecentPositions positions = buffer(Duration.ZERO);

        positions.add(report("01216", "bus", TEN.plusSeconds(5), TEN.plusSeconds(1), 60.1, 24.9));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new Point(1795600801000L, 60.1, 24.9));
    }

    @Test
    void add_pointOlderThanTheWindowBehindTheVehiclesNewest_isDropped() {
        RecentPositions positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusSeconds(100), 60.2, 25.0));
        positions.add(report("01216", TEN.plusSeconds(200), 60.3, 25.1));

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new Point(1795600900000L, 60.2, 25.0), new Point(1795601000000L, 60.3, 25.1));
    }

    @Test
    void add_moreReportsThanThePointCap_keepsTheNewestOnes() {
        RecentPositions positions = buffer(Duration.ZERO);

        for (int i = 0; i < 305; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0 + i / 1000.0, 24.9));
        }

        List<Point> points = trailOf(positions, "01216").points();
        assertThat(points).hasSize(300);
        assertThat(points.getFirst().timeMillis()).isEqualTo(1795600800500L);
        assertThat(points.getLast().timeMillis()).isEqualTo(1795600830400L);
    }

    @Test
    void add_reportsCloserThanTheMinimumSpacing_keepsOnlyThoseSpacedApart() {
        RecentPositions positions = buffer(Duration.ofSeconds(2));

        for (int second = 0; second <= 3; second++) {
            positions.add(report("01216", TEN.plusSeconds(second), 60.0 + second, 24.9));
        }

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new Point(1795600800000L, 60.0, 24.9), new Point(1795600802000L, 62.0, 24.9));
    }

    @Test
    void add_reportAtOrBeforeTheNewestKeptPoint_isNotKept() {
        RecentPositions positions = buffer(Duration.ZERO);
        positions.add(report("01216", TEN.plusSeconds(5), 60.1, 24.9));

        positions.add(report("01216", TEN.plusSeconds(5), 61.0, 25.5));
        positions.add(report("01216", TEN.plusSeconds(3), 62.0, 26.5));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new Point(1795600805000L, 60.1, 24.9));
    }

    @Test
    void add_vehicleSilentForAWholeWindow_isRemoved() {
        RecentPositions positions = buffer(Duration.ZERO);
        positions.add(report("A", TEN, 60.1, 24.9));

        positions.add(report("B", TEN.plusSeconds(200), 60.2, 25.0));

        assertThat(positions.vehicleCount()).isEqualTo(1);
        assertThat(positions.snapshot()).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("B");
    }

    @Test
    void add_pointExactlyOneWindowBehindTheNewest_isKept() {
        RecentPositions positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusSeconds(180), 60.2, 25.0));

        assertThat(trailOf(positions, "01216").points())
                .containsExactly(new Point(1795600800000L, 60.1, 24.9), new Point(1795600980000L, 60.2, 25.0));
    }

    @Test
    void add_pointOneMillisecondMoreThanAWindowBehindTheNewest_isDropped() {
        RecentPositions positions = buffer(Duration.ZERO);

        positions.add(report("01216", TEN, 60.1, 24.9));
        positions.add(report("01216", TEN.plusMillis(180_001), 60.2, 25.0));

        assertThat(trailOf(positions, "01216").points()).containsExactly(new Point(1795600980001L, 60.2, 25.0));
    }

    @Test
    void add_vehicleSilentForExactlyAWindow_isKept() {
        RecentPositions positions = buffer(Duration.ZERO);
        positions.add(report("A", TEN, 60.1, 24.9));

        positions.add(report("B", TEN.plusSeconds(180), 60.2, 25.0));

        assertThat(positions.snapshot())
                .extracting(trail -> trail.vehicleId().vehicleNumber())
                .containsExactlyInAnyOrder("A", "B");
    }

    @Test
    void add_newestReportExactlyOneWindowAfterTheFirst_removesAVehicleAlreadyOutsideIt() {
        RecentPositions positions = buffer(Duration.ZERO);
        positions.add(report("B", TEN, 60.1, 24.9));
        positions.add(report("A", TEN.minusSeconds(1), 60.2, 25.0));

        positions.add(report("C", TEN.plusSeconds(180), 60.3, 25.1));

        assertThat(positions.snapshot())
                .extracting(trail -> trail.vehicleId().vehicleNumber())
                .containsExactlyInAnyOrder("B", "C");
    }

    @Test
    void add_exactlyThePointCap_keepsEveryPoint() {
        RecentPositions positions = buffer(Duration.ZERO);

        for (int i = 0; i < 300; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0, 24.9));
        }

        assertThat(trailOf(positions, "01216").points()).hasSize(300);
        assertThat(trailOf(positions, "01216").points().getFirst().timeMillis()).isEqualTo(1795600800000L);
    }

    @Test
    void add_oneReportPastThePointCap_dropsOnlyTheOldest() {
        RecentPositions positions = buffer(Duration.ZERO);

        for (int i = 0; i < 301; i++) {
            positions.add(report("01216", TEN.plusMillis(100L * i), 60.0, 24.9));
        }

        assertThat(trailOf(positions, "01216").points()).hasSize(300);
        assertThat(trailOf(positions, "01216").points().getFirst().timeMillis()).isEqualTo(1795600800100L);
    }
}
