package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class StreamBacklogBufferTest {

    /**
     * A viewer that attaches while a halt change is being sent must wait for the send to finish and
     * then see that halt in its snapshot, so it neither misses the change nor gets it twice.
     */
    @Test
    void keepThen_stopEvent_makesAnAttachingViewerWaitForTheActionAndThenSeeTheHalt() throws InterruptedException {
        StreamBacklogBuffer backlog =
                new StreamBacklogBuffer(
                        new RecentPositionsBuffer(Duration.ofMinutes(3), 300, Duration.ZERO),
                        new HaltedVehiclesBuffer(Duration.ofMinutes(3)));
        AtomicReference<List<HaltChangeRecord>> seenByViewer = new AtomicReference<>();
        Thread viewer = Thread.ofPlatform().unstarted(() -> seenByViewer.set(backlog.attach((trails, halts) -> halts)));
        AtomicReference<Thread.State> viewerStateDuringAction = new AtomicReference<>();

        backlog.keepThen(arrival(), change -> {
            viewer.start();
            await().atMost(Duration.ofSeconds(5))
                    .until(() -> viewer.getState() == Thread.State.BLOCKED || viewer.getState() == Thread.State.TERMINATED);
            viewerStateDuringAction.set(viewer.getState());
        });
        viewer.join(Duration.ofSeconds(5));

        assertThat(viewerStateDuringAction.get()).isEqualTo(Thread.State.BLOCKED);
        assertThat(seenByViewer.get()).extracting(halt -> halt.vehicle().vehicleNumber()).containsExactly("01216");
    }

    private static StopEventRecord arrival() {
        return new StopEventRecord(
                new VehicleIdRecord("0055", "01216"),
                StopEventTypeEnum.ARRIVAL,
                "tram",
                Instant.parse("2026-12-07T18:00:00Z"),
                Instant.parse("2026-12-07T18:00:00Z"),
                60.17,
                24.94);
    }
}
