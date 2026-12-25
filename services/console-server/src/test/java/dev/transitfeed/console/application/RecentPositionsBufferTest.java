package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class RecentPositionsBufferTest {

    private static final Instant TEN = Instant.parse("2026-11-25T10:00:00Z");

    /** The retention equals the window, so the buffer keeps no more than the live snapshot reads. */
    private static RecentPositionsBuffer buffer(Duration spacing) {
        return new RecentPositionsBuffer(
                Duration.ofSeconds(180), Duration.ofSeconds(180), 300, spacing, Duration.ofSeconds(30));
    }

    /** Its replay is read whole: only then does it cover any moment. */
    private static RecentPositionsBuffer bufferRetaining270Seconds() {
        RecentPositionsBuffer positions = unreadBufferRetaining270Seconds();
        positions.replayFinished();
        return positions;
    }

    private static RecentPositionsBuffer unreadBufferRetaining270Seconds() {
        return new RecentPositionsBuffer(
                Duration.ofSeconds(270), Duration.ofSeconds(180), 300, Duration.ZERO, Duration.ofSeconds(30));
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

    private static PositionReportRecord report(String vehicleNumber, Instant eventTime, Instant ingestTime) {
        return report(vehicleNumber, "bus", eventTime, ingestTime, 60.1, 24.9);
    }

    private static PositionReportRecord report(String vehicleNumber, Instant time) {
        return report(vehicleNumber, time, time);
    }

    private static VehicleTrailRecord trailOf(List<VehicleTrailRecord> trails, String vehicleNumber) {
        return trails.stream()
                .filter(trail -> trail.vehicleId().equals(new VehicleIdRecord("0055", vehicleNumber)))
                .findFirst()
                .orElseThrow();
    }

    private static VehicleTrailRecord trailOf(RecentPositionsBuffer positions, String vehicleNumber) {
        return trailOf(positions.snapshot(), vehicleNumber);
    }

    @Nested
    class KeptPoints {

        @Test
        void add_eventTimeAfterIngestTime_keepsTheEventTime() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);

            positions.add(report("01216", TEN.plusSeconds(5), TEN.plusSeconds(1)));

            assertThat(trailOf(positions, "01216").points())
                    .containsExactly(new TrailPointRecord(1795600805000L, 60.1, 24.9, 1795600801000L));
        }

        @Test
        void add_pointOlderThanTheWindowBehindTheVehiclesNewest_isDropped() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);

            positions.add(report("01216", TEN, 60.1, 24.9));
            positions.add(report("01216", TEN.plusSeconds(100), 60.2, 25.0));
            positions.add(report("01216", TEN.plusSeconds(200), 60.3, 25.1));

            assertThat(trailOf(positions, "01216").points())
                    .containsExactly(
                            new TrailPointRecord(1795600900000L, 60.2, 25.0, 1795600900000L),
                            new TrailPointRecord(1795601000000L, 60.3, 25.1, 1795601000000L));
        }

        @Test
        void add_pointExactlyTheRetentionBehindTheNewest_isKept() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));

            positions.add(report("01216", TEN.plusSeconds(270)));

            assertThat(trailOf(positions.snapshotAt(1795600800000L), "01216").points())
                    .containsExactly(new TrailPointRecord(1795600800000L, 60.1, 24.9, 1795600800000L));
        }

        @Test
        void add_pointOneMillisecondMoreThanTheRetentionBehindTheNewest_isDropped() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));

            positions.add(report("01216", TEN.plusMillis(270_001)));

            assertThat(positions.snapshotAt(1795600800000L)).isEmpty();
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

        @Test
        void add_reportsCloserThanTheMinimumSpacing_keepsOnlyThoseSpacedApart() {
            RecentPositionsBuffer positions = buffer(Duration.ofSeconds(2));

            for (int second = 0; second <= 3; second++) {
                positions.add(report("01216", TEN.plusSeconds(second), 60.0 + second, 24.9));
            }

            assertThat(trailOf(positions, "01216").points())
                    .containsExactly(
                            new TrailPointRecord(1795600800000L, 60.0, 24.9, 1795600800000L),
                            new TrailPointRecord(1795600802000L, 62.0, 24.9, 1795600802000L));
        }

        @Test
        void add_reportAtOrBeforeTheNewestKeptPoint_isNotKept() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);
            positions.add(report("01216", TEN.plusSeconds(5), 60.1, 24.9));

            positions.add(report("01216", TEN.plusSeconds(5), 61.0, 25.5));
            positions.add(report("01216", TEN.plusSeconds(3), 62.0, 26.5));

            assertThat(trailOf(positions, "01216").points())
                    .containsExactly(new TrailPointRecord(1795600805000L, 60.1, 24.9, 1795600805000L));
        }

        @Test
        void add_vehicleSilentForAWholeRetention_isRemoved() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);
            positions.add(report("A", TEN, 60.1, 24.9));

            positions.add(report("B", TEN.plusSeconds(200), 60.2, 25.0));

            assertThat(positions.vehicleCount()).isEqualTo(1);
            assertThat(positions.snapshot()).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("B");
        }

        @Test
        void add_vehicleSilentForMoreThanTheWindowButNotTheRetention_isKept() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN));

            positions.add(report("B", TEN.plusSeconds(200)));

            assertThat(positions.vehicleCount()).isEqualTo(2);
        }

        @Test
        void add_newestReportExactlyOneRetentionAfterTheFirst_removesAVehicleAlreadyOutsideIt() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);
            positions.add(report("B", TEN, 60.1, 24.9));
            positions.add(report("A", TEN.minusSeconds(1), 60.2, 25.0));

            positions.add(report("C", TEN.plusSeconds(180), 60.3, 25.1));

            assertThat(positions.vehicleCount()).isEqualTo(2);
        }
    }

    @Nested
    class LiveSnapshot {

        @Test
        void snapshot_twoReportsOfOneVehicle_holdsBothOldestFirstWithTheNewestMode() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);

            positions.add(report("01216", "bus", TEN, TEN, 60.1, 24.9));
            positions.add(report("01216", "tram", TEN.plusSeconds(1), TEN.plusSeconds(1), 60.2, 25.0));

            VehicleTrailRecord trail = trailOf(positions, "01216");
            assertThat(trail.mode()).isEqualTo("tram");
            assertThat(trail.points())
                    .containsExactly(
                            new TrailPointRecord(1795600800000L, 60.1, 24.9, 1795600800000L),
                            new TrailPointRecord(1795600801000L, 60.2, 25.0, 1795600801000L));
        }

        @Test
        void snapshot_pointExactlyAWindowBehindTheNewest_isHeld() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();

            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(180)));

            assertThat(trailOf(positions, "01216").points())
                    .extracting(TrailPointRecord::timeMillis)
                    .containsExactly(1795600800000L, 1795600980000L);
        }

        @Test
        void snapshot_pointMoreThanAWindowBehindTheNewestButInsideTheRetention_isNotHeld() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();

            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(200)));

            assertThat(trailOf(positions, "01216").points())
                    .extracting(TrailPointRecord::timeMillis)
                    .containsExactly(1795601000000L);
        }

        @Test
        void snapshot_vehicleSilentForExactlyAWindow_isHeld() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN));

            positions.add(report("B", TEN.plusSeconds(180)));

            assertThat(positions.snapshot())
                    .extracting(trail -> trail.vehicleId().vehicleNumber())
                    .containsExactlyInAnyOrder("A", "B");
        }

        @Test
        void snapshot_vehicleSilentForMoreThanAWindowButInsideTheRetention_isNotHeld() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN));

            positions.add(report("B", TEN.plusMillis(180_001)));

            assertThat(positions.snapshot()).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("B");
        }

        @Test
        void snapshot_vehicleIngestedLongerThanTheAgeLimitBeforeAnother_isHeldWithItsOwnIngestTime() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN));

            positions.add(report("B", TEN.plusSeconds(100)));

            assertThat(positions.snapshot())
                    .extracting(trail -> trail.vehicleId().vehicleNumber(), VehicleTrailRecord::ingestTimeMillis)
                    .containsExactlyInAnyOrder(tuple("A", 1795600800000L), tuple("B", 1795600900000L));
        }

        @Test
        void snapshot_reportInsideThePointSpacing_movesTheIngestTimeAlthoughNoPointIsKept() {
            RecentPositionsBuffer positions = buffer(Duration.ofSeconds(3));
            Instant first = Instant.parse("2026-12-07T18:00:00.000Z");
            Instant second = Instant.parse("2026-12-07T18:00:01.000Z");

            positions.add(report("01216", "bus", first, first, 60.1, 24.9));
            positions.add(report("01216", "bus", second, second, 60.2, 25.0));

            VehicleTrailRecord trail = trailOf(positions, "01216");
            assertThat(trail.points())
                    .containsExactly(new TrailPointRecord(1796666400000L, 60.1, 24.9, 1796666400000L));
            assertThat(trail.ingestTimeMillis()).isEqualTo(1796666401000L);
        }

        @Test
        void snapshot_reportWithAnOlderIngestTime_keepsTheNewestIngestTime() {
            RecentPositionsBuffer positions = buffer(Duration.ZERO);
            positions.add(report("01216", TEN, TEN.plusSeconds(5)));

            positions.add(report("01216", TEN.plusSeconds(1), TEN.plusSeconds(2)));

            assertThat(trailOf(positions, "01216").ingestTimeMillis()).isEqualTo(1795600805000L);
        }
    }

    @Nested
    class SnapshotAtAMoment {

        @Test
        void snapshotAt_pointsAroundTheTrail_holdsThoseFromAWindowBeforeTheMomentToTheMoment() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN.plusMillis(19_999)));
            positions.add(report("01216", TEN.plusSeconds(20)));
            positions.add(report("01216", TEN.plusSeconds(200)));
            positions.add(report("01216", TEN.plusMillis(200_001)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(1795601000000L);

            assertThat(trailOf(moment, "01216").points())
                    .extracting(TrailPointRecord::timeMillis)
                    .containsExactly(1795600820000L, 1795601000000L);
        }

        @Test
        void snapshotAt_momentAWindowBehindTheNewestReport_holdsThePointKeptForTheRetention() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(200)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(1795600800000L);

            assertThat(trailOf(moment, "01216").points())
                    .containsExactly(new TrailPointRecord(1795600800000L, 60.1, 24.9, 1795600800000L));
        }

        @Test
        void snapshotAt_vehiclesIngestTime_isTheNewestAmongItsPointsInTheTrail() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(90), TEN.plusSeconds(99)));
            positions.add(report("A", TEN.plusSeconds(95), TEN.plusSeconds(97)));
            positions.add(report("A", TEN.plusSeconds(105), TEN.plusSeconds(100)));
            positions.add(report("B", TEN.plusSeconds(99), TEN.plusSeconds(100)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(1795600900000L);

            assertThat(trailOf(moment, "A").ingestTimeMillis()).isEqualTo(1795600899000L);
        }

        @Test
        void snapshotAt_vehicleWithoutAPointInTheTrail_isLeftOut() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN));
            positions.add(report("B", TEN.plusSeconds(100)));
            positions.add(report("C", TEN.plusSeconds(182)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(1795600981000L);

            assertThat(moment).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("B");
        }
    }

    /** The moment of every case is 10:01:40, {@code TEN.plusSeconds(100)}. */
    @Nested
    class AgeLimitAtAMoment {

        private static final long MOMENT = 1795600900000L;

        @Test
        void snapshotAt_reportIngestedAfterTheMoment_removesNobodyAndCarriesTheNewestIngestTimeUpToIt() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(98)));
            positions.add(report("B", TEN.plusSeconds(98)));
            positions.add(report("C", TEN.plusSeconds(90), TEN.plusSeconds(140)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment)
                    .extracting(trail -> trail.vehicleId().vehicleNumber(), VehicleTrailRecord::ingestTimeMillis)
                    .containsExactlyInAnyOrder(
                            tuple("A", 1795600898000L), tuple("B", 1795600898000L), tuple("C", 1795600898000L));
        }

        @Test
        void snapshotAt_vehicleExactlyTheAgeLimitBehindTheNewestIngestTime_isHeld() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(98)));
            positions.add(report("D", TEN.plusSeconds(68)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment)
                    .extracting(trail -> trail.vehicleId().vehicleNumber())
                    .containsExactlyInAnyOrder("A", "D");
        }

        @Test
        void snapshotAt_vehicleOneMillisecondPastTheAgeLimit_isLeftOut() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(98)));
            positions.add(report("E", TEN.plusMillis(67_999)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("A");
        }

        @Test
        void snapshotAt_reportIngestedExactlyAtTheMoment_countsForTheAgeLimit() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(100)));
            positions.add(report("E", TEN.plusMillis(69_999)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("A");
        }

        @Test
        void snapshotAt_reportWithAnEventTimeAfterTheMoment_doesNotCountForTheAgeLimit() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(60)));
            positions.add(report("B", TEN.plusSeconds(102), TEN.plusSeconds(99)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment).extracting(trail -> trail.vehicleId().vehicleNumber()).containsExactly("A");
        }

        @Test
        void snapshotAt_everyReportIngestedAfterTheMoment_holdsEveryVehicleAtTheMomentsTime() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN, TEN.plusSeconds(105)));
            positions.add(report("B", TEN.plusSeconds(90), TEN.plusSeconds(150)));

            List<VehicleTrailRecord> moment = positions.snapshotAt(MOMENT);

            assertThat(moment)
                    .extracting(trail -> trail.vehicleId().vehicleNumber(), VehicleTrailRecord::ingestTimeMillis)
                    .containsExactlyInAnyOrder(tuple("A", MOMENT), tuple("B", MOMENT));
        }
    }

    /** The window is 180 s and the retention 270 s. */
    @Nested
    class CoveredMoments {

        /**
         * A first report at 10:00:00 and a last one the given seconds later. The bounds are, in turn:
         * the newest Event time; a window after the oldest Ingest time; a window after the newest
         * Event time less the retention.
         */
        @ParameterizedTest
        @CsvSource({
            "200, 1795601000000, true",
            "200, 1795601000001, false",
            "200, 1795600980000, true",
            "200, 1795600979999, false",
            "400, 1795601110000, true",
            "400, 1795601109999, false",
        })
        void covers_momentAtABound_isCoveredUpToAndIncludingIt(long lastSecond, long atMillis, boolean covered) {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(lastSecond)));

            boolean covers = positions.covers(atMillis);

            assertThat(covers).isEqualTo(covered);
        }

        @Test
        void covers_beforeAnyReport_isFalse() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();

            boolean covers = positions.covers(1795600800000L);

            assertThat(covers).isFalse();
        }

        @Test
        void covers_lessThanAWindowOfLiveReports_coversNoMoment() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusMillis(179_999)));

            boolean covers = positions.covers(1795600979999L);

            assertThat(covers).isFalse();
        }

        @Test
        void covers_firstReportWasALateOneWithAnOldEventTime_coversNoMoment() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.minusSeconds(170), TEN));
            positions.add(report("B", TEN.plusSeconds(10)));

            boolean covers = positions.covers(1795600810000L);

            assertThat(covers).isFalse();
        }

        @Test
        void covers_reportGivenLaterWithAnOlderIngestTime_startsAtThatIngestTime() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("A", TEN.plusSeconds(5)));
            positions.add(report("B", TEN));
            positions.add(report("A", TEN.plusSeconds(200)));

            boolean covers = positions.covers(1795600980000L);

            assertThat(covers).isTrue();
        }

        /** While the replay runs, one partition's old reports can be in and another's not yet. */
        @Test
        void covers_beforeTheReplayIsReadWhole_isFalse() {
            RecentPositionsBuffer positions = unreadBufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(200)));

            boolean covers = positions.covers(1795601000000L);

            assertThat(covers).isFalse();
        }

        @Test
        void covers_whileAnotherReplayRuns_isFalse() {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(200)));
            positions.replayStarted();

            boolean covers = positions.covers(1795601000000L);

            assertThat(covers).isFalse();
        }

        /**
         * A replay that could read nothing leaves a hole after what was already kept, so coverage starts
         * over at the first report given since it began, at 10:06:40 here.
         */
        @ParameterizedTest
        @CsvSource({"1795601379999, false", "1795601380000, true"})
        void covers_afterALaterReplayThatGaveNothing_startsOverAtTheNextReport(long atMillis, boolean covered) {
            RecentPositionsBuffer positions = bufferRetaining270Seconds();
            positions.add(report("01216", TEN));
            positions.add(report("01216", TEN.plusSeconds(200)));
            positions.replayStarted();
            positions.replayFinished();
            positions.add(report("01216", TEN.plusSeconds(400)));
            positions.add(report("01216", TEN.plusSeconds(600)));

            boolean covers = positions.covers(atMillis);

            assertThat(covers).isEqualTo(covered);
        }
    }
}
