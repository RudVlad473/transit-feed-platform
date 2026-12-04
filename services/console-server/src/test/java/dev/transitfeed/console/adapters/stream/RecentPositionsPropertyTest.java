package dev.transitfeed.console.adapters.stream;

import dev.transitfeed.console.adapters.stream.RecentPositions.VehicleTrail;
import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.console.model.VehicleId;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.IntStream;
import org.jetbrains.jetCheck.Generator;
import org.jetbrains.jetCheck.IntDistribution;
import org.jetbrains.jetCheck.PropertyChecker;
import org.junit.jupiter.api.Test;

/** Properties of the backlog buffer over generated report lists.
 *
 * <p>The minimum point spacing is zero, so "after the newest kept point" alone decides what is kept.
 * Every generated time lies within one window of every other, so nothing is trimmed or swept for age.
 */
class RecentPositionsPropertyTest {

    private static final Instant BASE = Instant.parse("2026-12-03T10:00:00Z");
    private static final Duration WINDOW = Duration.ofMinutes(3);
    private static final int POINT_CAP = 5;
    private static final int LONGEST_LIST = 40;

    /** Four identities; each Operator has two Vehicles and each number occurs under both Operators. */
    private static final Generator<VehicleId> VEHICLES = Generator.sampledFrom(
            new VehicleId("0055", "00001"),
            new VehicleId("0055", "00002"),
            new VehicleId("0012", "00001"),
            new VehicleId("0012", "00002"));

    /** Event time may be before or after Ingest time. */
    private static final Generator<List<PositionReport>> REPORTS = reportLists(-3, 3);

    /** Event time is not after Ingest time. */
    private static final Generator<List<PositionReport>> REPORTS_WITH_EVENT_FIRST = reportLists(0, 3);

    @Test
    void snapshot_ofAnyReports_holdsOneTrailPerDistinctIdentity() {
        check(REPORTS, reports -> snapshotOfAdding(reports).size()
                == reports.stream().map(PositionReport::vehicleId).distinct().count());
    }

    @Test
    void snapshot_ofAnyReports_hasStrictlyIncreasingTimesInEveryTrail() {
        check(REPORTS, reports -> snapshotOfAdding(reports).stream()
                .allMatch(trail -> IntStream.range(1, trail.points().size()).allMatch(
                        i -> trail.points().get(i).timeMillis() > trail.points().get(i - 1).timeMillis())));
    }

    @Test
    void snapshot_ofAnyReports_holdsNoTrailLongerThanThePointCap() {
        check(REPORTS, reports -> snapshotOfAdding(reports).stream()
                .allMatch(trail -> trail.points().size() <= POINT_CAP));
    }

    @Test
    void snapshot_ofEveryReportAddedTwice_equalsThatOfAddingItOnce() {
        check(REPORTS_WITH_EVENT_FIRST, reports -> {
            List<PositionReport> twice = new ArrayList<>(reports);
            twice.addAll(reports);
            return Set.copyOf(snapshotOfAdding(twice)).equals(Set.copyOf(snapshotOfAdding(reports)));
        });
    }

    private static void check(Generator<List<PositionReport>> reports, Predicate<List<PositionReport>> property) {
        long seed = Long.parseLong(System.getProperty("property.seed"));
        // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it.
        @SuppressWarnings("deprecation")
        PropertyChecker.Parameters checker = PropertyChecker.customized().withSeed(seed).withIterationCount(200);
        checker.forAll(reports, property);
    }

    private static List<VehicleTrail> snapshotOfAdding(List<PositionReport> reports) {
        RecentPositions positions = new RecentPositions(WINDOW, POINT_CAP, Duration.ZERO);
        reports.forEach(positions::add);
        return positions.snapshot();
    }

    /** One report relative to the one before it: how far the clock moves, and Ingest time minus Event time. */
    private record Step(VehicleId vehicleId, int advanceSeconds, int lagSeconds) {}

    /**
     * Lists whose clock mostly moves forward, so trails grow past the cap, and sometimes stands still
     * or steps back, so equal and out-of-order times occur.
     */
    private static Generator<List<PositionReport>> reportLists(int leastLagSeconds, int mostLagSeconds) {
        Generator<Step> step = Generator.from(data -> new Step(
                data.generate(VEHICLES),
                data.generate(Generator.integers(-1, 3)),
                data.generate(Generator.integers(leastLagSeconds, mostLagSeconds))));
        return Generator.listsOf(IntDistribution.uniform(0, LONGEST_LIST), step).map(steps -> {
            List<PositionReport> reports = new ArrayList<>(steps.size());
            Instant eventTime = BASE;
            for (Step next : steps) {
                eventTime = eventTime.plusSeconds(next.advanceSeconds());
                reports.add(new PositionReport(
                        next.vehicleId(), "bus", null, null, null, null, null, null,
                        60.0 + reports.size() / 1000.0, 24.9,
                        eventTime, eventTime.plusSeconds(next.lagSeconds())));
            }
            return reports;
        });
    }
}
