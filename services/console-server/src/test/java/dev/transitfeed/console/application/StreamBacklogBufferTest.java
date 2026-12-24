package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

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
import org.junit.jupiter.api.Test;

class StreamBacklogBufferTest {

    private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");

    private static StreamBacklogBuffer backlog() {
        return new StreamBacklogBuffer(
                new RecentPositionsBuffer(
                        Duration.ofSeconds(270),
                        Duration.ofSeconds(180),
                        300,
                        Duration.ZERO,
                        Duration.ofSeconds(30)),
                new HaltedVehiclesBuffer(Duration.ofSeconds(270)));
    }

    /**
     * A viewer that attaches while a halt change is being sent must wait for the send to finish and
     * then see that halt in its snapshot, so it neither misses the change nor gets it twice.
     */
    @Test
    void keepThen_stopEvent_makesAnAttachingViewerWaitForTheActionAndThenSeeTheHalt() throws InterruptedException {
        StreamBacklogBuffer backlog = backlog();
        AtomicReference<List<HaltChangeRecord>> seenByViewer = new AtomicReference<>();
        Thread viewer = Thread.ofPlatform().unstarted(() -> seenByViewer.set(backlog.attach((trails, halts) -> halts)));

        // The action runs while keepThen holds the viewer out: the attach must not return during it.
        backlog.keepThen(arrival(), change -> {
            viewer.start();
            await().during(Duration.ofMillis(500))
                    .atMost(Duration.ofSeconds(2))
                    .until(() -> seenByViewer.get() == null);
        });
        viewer.join(Duration.ofSeconds(5));

        assertThat(seenByViewer.get()).extracting(halt -> halt.vehicle().vehicleNumber()).containsExactly("01216");
    }

    @Test
    void momentAt_aCoveredMoment_givesTheVehiclesAtThatMomentAndNoHaltYet() {
        StreamBacklogBuffer backlog = backlog();
        backlog.keep(report(SIX));
        backlog.keep(report(SIX.plusSeconds(200)));

        Optional<HistoryMomentRecord> moment = backlog.momentAt(Instant.parse("2026-12-07T18:03:00Z"));

        assertThat(moment)
                .contains(new HistoryMomentRecord(
                        Instant.parse("2026-12-07T18:03:00Z"),
                        List.of(new VehicleTrailRecord(
                                new VehicleIdRecord("0055", "01216"),
                                "tram",
                                1796666400000L,
                                List.of(new TrailPointRecord(1796666400000L, 60.17, 24.94, 1796666400000L)))),
                        List.of(),
                        List.of()));
    }

    @Test
    void momentAt_aMomentThePositionsDoNotCover_givesNothing() {
        StreamBacklogBuffer backlog = backlog();
        backlog.keep(report(SIX));
        backlog.keep(report(SIX.plusSeconds(200)));

        Optional<HistoryMomentRecord> moment = backlog.momentAt(Instant.parse("2026-12-07T18:02:59.999Z"));

        assertThat(moment).isEmpty();
    }

    private static PositionReportRecord report(Instant time) {
        return new PositionReportRecord(
                new VehicleIdRecord("0055", "01216"),
                "tram",
                null,
                null,
                null,
                null,
                null,
                null,
                60.17,
                24.94,
                time,
                time);
    }

    private static StopEventRecord arrival() {
        return new StopEventRecord(
                new VehicleIdRecord("0055", "01216"),
                StopEventTypeEnum.ARRIVAL,
                "tram",
                SIX,
                SIX,
                60.17,
                24.94);
    }
}
