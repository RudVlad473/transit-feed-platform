package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import dev.transitfeed.console.application.records.BacklogSnapshotRecord;
import dev.transitfeed.console.application.records.EndedHaltRecord;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class StreamBacklogBufferTest {

    private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");
    private static final VehicleIdRecord TRAM = new VehicleIdRecord("0055", "01216");
    private static final VehicleIdRecord OTHER = new VehicleIdRecord("0055", "00901");

    /** Its replay is read whole: only then does it answer a past moment. */
    private static StreamBacklogBuffer backlog() {
        StreamBacklogBuffer backlog = new StreamBacklogBuffer(
                new RecentPositionsBuffer(
                        Duration.ofSeconds(270),
                        Duration.ofSeconds(180),
                        300,
                        Duration.ZERO,
                        Duration.ofSeconds(30)),
                new HaltedVehiclesBuffer(Duration.ofSeconds(270), Duration.ofSeconds(180)));
        backlog.replayReadWhole(true);
        return backlog;
    }

    @Nested
    class Attaching {

        /**
         * A viewer that attaches while a halt change is being sent must wait for the send to finish and
         * then see that halt in its snapshot, so it neither misses the change nor gets it twice.
         */
        @Test
        void keepThen_stopEvent_makesAnAttachingViewerWaitForTheActionAndThenSeeTheHalt() throws InterruptedException {
            StreamBacklogBuffer backlog = backlog();
            AtomicReference<List<HaltChangeRecord>> seenByViewer = new AtomicReference<>();
            Thread viewer = Thread.ofPlatform()
                    .unstarted(() -> seenByViewer.set(backlog.attach(BacklogSnapshotRecord::halts)));

            // The action runs while keepThen holds the viewer out: the attach must not return during it.
            backlog.keepThen(arrival(TRAM, SIX), change -> {
                viewer.start();
                await().during(Duration.ofMillis(500))
                        .atMost(Duration.ofSeconds(2))
                        .until(() -> seenByViewer.get() == null);
            });
            viewer.join(Duration.ofSeconds(5));

            assertThat(seenByViewer.get())
                    .extracting(halt -> halt.vehicle().vehicleNumber())
                    .containsExactly("01216");
        }

        /** The live frame's halt lists are not limited to the Vehicles with a position. */
        @Test
        void attach_haltsOfVehiclesWithoutAPosition_handsOverTheRunningAndTheEndedOnes() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(arrival(TRAM, SIX));
            backlog.keep(departure(TRAM, SIX.plusSeconds(40)));
            backlog.keep(arrival(OTHER, SIX.plusSeconds(50)));

            BacklogSnapshotRecord snapshot = backlog.attach(taken -> taken);

            assertThat(snapshot)
                    .isEqualTo(new BacklogSnapshotRecord(
                            List.of(),
                            List.of(new HaltChangeRecord(OTHER, "tram", true, SIX.plusSeconds(50), 60.17, 24.94)),
                            List.of(new EndedHaltRecord(TRAM, "tram", SIX, SIX.plusSeconds(40), 60.17, 24.94))));
        }
    }

    @Nested
    class MomentAt {

        @Test
        void momentAt_aCoveredMoment_givesTheVehiclesAtThatMomentAndNoHalts() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));

            Optional<HistoryMomentRecord> moment = backlog.momentAt(Instant.parse("2026-12-07T18:03:00Z"));

            assertThat(moment)
                    .contains(new HistoryMomentRecord(
                            Instant.parse("2026-12-07T18:03:00Z"),
                            List.of(new VehicleTrailRecord(
                                    TRAM,
                                    "tram",
                                    1796666400000L,
                                    List.of(new TrailPointRecord(1796666400000L, 60.17, 24.94, 1796666400000L)))),
                            List.of(),
                            List.of()));
        }

        @Test
        void momentAt_aMomentThePositionsDoNotCover_givesNothing() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));

            Optional<HistoryMomentRecord> moment = backlog.momentAt(Instant.parse("2026-12-07T18:02:59.999Z"));

            assertThat(moment).isEmpty();
        }

        @Test
        void momentAt_whileAReplayRuns_givesNothing() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));
            backlog.replayReadWhole(false);

            Optional<HistoryMomentRecord> moment = backlog.momentAt(Instant.parse("2026-12-07T18:03:00Z"));

            assertThat(moment).isEmpty();
        }

        @Test
        void momentAt_haltsOfAListedVehicle_givesTheOneRunningThenAndTheOneEndedBefore() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(arrival(TRAM, SIX.plusSeconds(100)));
            backlog.keep(departure(TRAM, SIX.plusSeconds(140)));
            backlog.keep(arrival(TRAM, SIX.plusSeconds(170)));
            backlog.keep(report(TRAM, SIX.plusSeconds(180)));
            backlog.keep(departure(TRAM, SIX.plusSeconds(195)));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));

            HistoryMomentRecord moment = backlog.momentAt(SIX.plusSeconds(190)).orElseThrow();

            assertThat(moment.halts())
                    .containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX.plusSeconds(170), 60.17, 24.94));
            assertThat(moment.endedHalts())
                    .containsExactly(new EndedHaltRecord(
                            TRAM, "tram", SIX.plusSeconds(100), SIX.plusSeconds(140), 60.17, 24.94));
        }

        /** The trail of SIX + 190 s begins at SIX + 10 s, after the other Vehicle's one position. */
        @Test
        void momentAt_haltsOfAVehicleWithoutAPointInTheTrail_leavesThemOut() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(report(OTHER, SIX));
            backlog.keep(arrival(OTHER, SIX.plusSeconds(100)));
            backlog.keep(departure(OTHER, SIX.plusSeconds(140)));
            backlog.keep(arrival(OTHER, SIX.plusSeconds(170)));
            backlog.keep(report(TRAM, SIX.plusSeconds(180)));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));

            HistoryMomentRecord moment = backlog.momentAt(SIX.plusSeconds(190)).orElseThrow();

            assertThat(moment.halts()).isEmpty();
            assertThat(moment.endedHalts()).isEmpty();
        }

        /** The other Vehicle's Ingest time is 80 s behind the newest, past the age limit of 30 s. */
        @Test
        void momentAt_haltsOfAVehiclePastTheAgeLimit_leavesThemOut() {
            StreamBacklogBuffer backlog = backlog();
            backlog.keep(report(TRAM, SIX));
            backlog.keep(report(OTHER, SIX.plusSeconds(100)));
            backlog.keep(arrival(OTHER, SIX.plusSeconds(100)));
            backlog.keep(departure(OTHER, SIX.plusSeconds(140)));
            backlog.keep(arrival(OTHER, SIX.plusSeconds(170)));
            backlog.keep(report(TRAM, SIX.plusSeconds(180)));
            backlog.keep(report(TRAM, SIX.plusSeconds(200)));

            HistoryMomentRecord moment = backlog.momentAt(SIX.plusSeconds(190)).orElseThrow();

            assertThat(moment.halts()).isEmpty();
            assertThat(moment.endedHalts()).isEmpty();
        }
    }

    private static PositionReportRecord report(VehicleIdRecord vehicle, Instant time) {
        return new PositionReportRecord(
                vehicle, "tram", null, null, null, null, null, null, 60.17, 24.94, time, time);
    }

    private static StopEventRecord arrival(VehicleIdRecord vehicle, Instant time) {
        return new StopEventRecord(vehicle, StopEventTypeEnum.ARRIVAL, "tram", time, time, 60.17, 24.94);
    }

    private static StopEventRecord departure(VehicleIdRecord vehicle, Instant time) {
        return new StopEventRecord(vehicle, StopEventTypeEnum.DEPARTURE, "tram", time, time, 60.17, 24.94);
    }
}
