package dev.transitfeed.console.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class HandleStopEventServiceTest {

    private final List<StopEventRecord> remembered = new ArrayList<>();
    private final List<StopEventRecord> published = new ArrayList<>();
    private final HandleStopEventService service = new HandleStopEventService(remembered::add, published::add);

    @Test
    void handle_historyEvent_reachesTheRememberPortOnce() {
        service.handle(arrival(), OriginEnum.HISTORY);

        assertThat(remembered).extracting(event -> event.vehicle().vehicleNumber()).containsExactly("01216");
        assertThat(published).isEmpty();
    }

    @Test
    void handle_liveEvent_reachesThePublishPortOnce() {
        service.handle(arrival(), OriginEnum.LIVE);

        assertThat(published).extracting(event -> event.vehicle().vehicleNumber()).containsExactly("01216");
        assertThat(remembered).isEmpty();
    }

    private static StopEventRecord arrival() {
        return new StopEventRecord(
                new VehicleIdRecord("0055", "01216"),
                StopEventTypeEnum.ARS,
                "tram",
                Instant.parse("2026-12-07T18:00:00Z"),
                60.17,
                24.94);
    }
}
