package dev.transitfeed.console.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class HandleStopEventServiceTest {

    private final StreamBacklogBuffer backlog =
            new StreamBacklogBuffer(
                    new RecentPositionsBuffer(
                            Duration.ofMinutes(3), Duration.ofMinutes(3), 300, Duration.ZERO, Duration.ofSeconds(30)),
                    new HaltedVehiclesBuffer(Duration.ofMinutes(3), Duration.ofMinutes(3)));
    private final List<HaltChangeRecord> published = new ArrayList<>();
    private final HandleStopEventService service =
            new HandleStopEventService(backlog, published::add, Duration.ofSeconds(5));

    private static List<String> haltedVehicles(StreamBacklogBuffer buffer) {
        return buffer.attach(
                snapshot -> snapshot.halts().stream().map(halt -> halt.vehicle().vehicleNumber()).toList());
    }

    @Test
    void handle_historyEvent_isKeptInTheBacklogAndPublishedToNoOne() {
        service.handle(arrival(), OriginEnum.HISTORY);

        assertThat(haltedVehicles(backlog)).containsExactly("01216");
        assertThat(published).isEmpty();
    }

    @Test
    void handle_liveEvent_isKeptInTheBacklogAndItsChangePublishedOnce() {
        service.handle(arrival(), OriginEnum.LIVE);

        assertThat(published).extracting(change -> change.vehicle().vehicleNumber()).containsExactly("01216");
        assertThat(published).extracting(HaltChangeRecord::halted).containsExactly(true);
        assertThat(haltedVehicles(backlog)).containsExactly("01216");
    }

    @Test
    void handle_theSameLiveEventTwice_publishesTheChangeOnce() {
        service.handle(arrival(), OriginEnum.LIVE);
        service.handle(arrival(), OriginEnum.LIVE);

        assertThat(published).hasSize(1);
    }

    @Test
    void handle_liveEventAnHourAheadOfItsIngestTime_isPublishedAtFiveSecondsAfterIt() {
        service.handle(
                arrival(Instant.parse("2026-12-07T19:00:00Z"), Instant.parse("2026-12-07T18:00:01Z")), OriginEnum.LIVE);

        assertThat(published).extracting(HaltChangeRecord::eventTime).containsExactly(Instant.parse("2026-12-07T18:00:06Z"));
    }

    @Test
    void handle_liveEventSixSecondsAheadOfItsIngestTime_isPublishedAtFiveSecondsAfterIt() {
        service.handle(
                arrival(Instant.parse("2026-12-07T18:00:07Z"), Instant.parse("2026-12-07T18:00:01Z")), OriginEnum.LIVE);

        assertThat(published).extracting(HaltChangeRecord::eventTime).containsExactly(Instant.parse("2026-12-07T18:00:06Z"));
    }

    @Test
    void handle_liveEventExactlyFiveSecondsAheadOfItsIngestTime_isKept() {
        service.handle(
                arrival(Instant.parse("2026-12-07T18:00:06Z"), Instant.parse("2026-12-07T18:00:01Z")), OriginEnum.LIVE);

        assertThat(published).extracting(HaltChangeRecord::eventTime).containsExactly(Instant.parse("2026-12-07T18:00:06Z"));
    }

    @Test
    void handle_liveEventFourSecondsAheadOfItsIngestTime_isKept() {
        service.handle(
                arrival(Instant.parse("2026-12-07T18:00:05Z"), Instant.parse("2026-12-07T18:00:01Z")), OriginEnum.LIVE);

        assertThat(published).extracting(HaltChangeRecord::eventTime).containsExactly(Instant.parse("2026-12-07T18:00:05Z"));
    }

    @Test
    void handle_historyEventAnHourAheadOfItsIngestTime_isCappedInTheBacklogToo() {
        StopEventRecord ahead = arrival(Instant.parse("2026-12-07T19:00:00Z"), Instant.parse("2026-12-07T18:00:01Z"));
        service.handle(ahead, OriginEnum.HISTORY);

        List<Instant> kept =
                backlog.attach(snapshot -> snapshot.halts().stream().map(HaltChangeRecord::eventTime).toList());

        assertThat(kept).containsExactly(Instant.parse("2026-12-07T18:00:06Z"));
    }

    private static StopEventRecord arrival() {
        return arrival(Instant.parse("2026-12-07T18:00:00Z"), Instant.parse("2026-12-07T18:00:00Z"));
    }

    private static StopEventRecord arrival(Instant eventTime, Instant ingestTime) {
        return new StopEventRecord(
                new VehicleIdRecord("0055", "01216"),
                StopEventTypeEnum.ARRIVAL,
                "tram",
                eventTime,
                ingestTime,
                60.17,
                24.94);
    }
}
