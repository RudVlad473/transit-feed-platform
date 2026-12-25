package dev.transitfeed.console.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.jetbrains.jetCheck.Generator;
import org.jetbrains.jetCheck.IntDistribution;
import org.jetbrains.jetCheck.PropertyChecker;
import org.junit.jupiter.api.Test;

class HandlePositionReportServiceTest {

    private final StreamBacklogBuffer backlog = newBacklog();
    private final List<PositionReportRecord> published = new ArrayList<>();
    private final HandlePositionReportService service = new HandlePositionReportService(backlog, published::add);

    private static StreamBacklogBuffer newBacklog() {
        return new StreamBacklogBuffer(
                new RecentPositionsBuffer(
                        Duration.ofMinutes(3), Duration.ofMinutes(3), 300, Duration.ZERO, Duration.ofSeconds(30)),
                new HaltedVehiclesBuffer(Duration.ofMinutes(3), Duration.ofMinutes(3)));
    }

    private static List<String> keptVehicles(StreamBacklogBuffer buffer) {
        return buffer.attach(
                snapshot -> snapshot.trails().stream().map(trail -> trail.vehicleId().vehicleNumber()).toList());
    }

    @Test
    void handle_historyReport_isKeptInTheBacklogAndPublishedToNoOne() {
        service.handle(report("01216"), OriginEnum.HISTORY);

        assertThat(keptVehicles(backlog)).containsExactly("01216");
        assertThat(published).isEmpty();
    }

    @Test
    void handle_liveReport_isKeptInTheBacklogAndPublished() {
        service.handle(report("01216"), OriginEnum.LIVE);

        assertThat(published).extracting(report -> report.vehicleId().vehicleNumber()).containsExactly("01216");
        assertThat(keptVehicles(backlog)).containsExactly("01216");
    }

    private static final Generator<List<OriginEnum>> ORIGINS = Generator.listsOf(
            IntDistribution.uniform(0, 40), Generator.sampledFrom(OriginEnum.HISTORY, OriginEnum.LIVE));

    /** Each report's vehicle number is its index, which leads a handed-on report back to its origin. */
    @Test
    void handle_anyReports_keepsEachOnceAndPublishesExactlyTheLiveOnes() {
        long seed = Long.parseLong(System.getProperty("property.seed"));
        @SuppressWarnings("deprecation") // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it
        PropertyChecker.Parameters checker = PropertyChecker.customized().withSeed(seed).withIterationCount(200);

        checker.forAll(ORIGINS, origins -> {
            StreamBacklogBuffer kept = newBacklog();
            List<PositionReportRecord> pushed = new ArrayList<>();
            HandlePositionReportService generated = new HandlePositionReportService(kept, pushed::add);
            for (int index = 0; index < origins.size(); index++) {
                generated.handle(report(String.valueOf(index)), origins.get(index));
            }
            return keptVehicles(kept).size() == origins.size()
                    && pushed.size() == origins.stream().filter(origin -> origin == OriginEnum.LIVE).count()
                    && pushed.stream().allMatch(report ->
                            origins.get(Integer.parseInt(report.vehicleId().vehicleNumber())) == OriginEnum.LIVE);
        });
    }

    private static PositionReportRecord report(String vehicleNumber) {
        return new PositionReportRecord(
                new VehicleIdRecord("0055", vehicleNumber),
                "bus",
                "2550",
                "55",
                1,
                90,
                5.5,
                57,
                60.1699,
                24.9384,
                Instant.parse("2026-11-25T10:00:00Z"),
                Instant.parse("2026-11-25T10:00:00.250Z"));
    }
}
