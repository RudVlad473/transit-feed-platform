package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.BufferCaseRecord;
import dev.transitfeed.console.application.records.BufferStepRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableSet;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Predicate;
import java.util.stream.IntStream;
import org.jetbrains.jetCheck.Generator;
import org.jetbrains.jetCheck.IntDistribution;
import org.jetbrains.jetCheck.PropertyChecker;
import org.junit.jupiter.api.Test;

/**
 * Properties of the backlog buffer over generated report lists.
 *
 * <p>The minimum point spacing is zero, so "after the newest kept point" alone decides what is kept.
 * With the window of 3 minutes every generated time lies within one window of every other, so nothing
 * is trimmed or swept for age. The bounds are checked with a window of 5 s and a generated retention of
 * at least that, both shorter than many lists span.
 */
class RecentPositionsBufferPropertyTest {

    private static final Instant BASE = Instant.parse("2026-12-03T10:00:00Z");
    private static final Duration WINDOW = Duration.ofMinutes(3);
    private static final Duration SHORT_WINDOW = Duration.ofSeconds(5);
    private static final int POINT_CAP = 5;
    private static final int LONGEST_LIST = 40;

    /** Four identities; each Operator has two Vehicles and each number occurs under both Operators. */
    private static final Generator<VehicleIdRecord> VEHICLES = Generator.sampledFrom(
            new VehicleIdRecord("0055", "00001"),
            new VehicleIdRecord("0055", "00002"),
            new VehicleIdRecord("0012", "00001"),
            new VehicleIdRecord("0012", "00002"));

    /** Event time may be before or after Ingest time; the buffer keeps the Event time either way. */
    private static final Generator<List<PositionReportRecord>> REPORTS = reportLists(-3, 3);

    private static final Generator<BufferCaseRecord> WITH_A_RETENTION = Generator.from(data -> new BufferCaseRecord(
            SHORT_WINDOW.plusSeconds(data.generate(Generator.integers(0, 10))),
            data.generate(REPORTS)));

    @Test
    void snapshot_ofAnyReports_holdsOneTrailPerDistinctIdentity() {
        check(REPORTS, reports -> snapshotOfAdding(reports).size()
                == reports.stream().map(PositionReportRecord::vehicleId).distinct().count());
    }

    @Test
    void snapshot_ofAnyReports_hasStrictlyIncreasingTimesInEveryTrail() {
        check(REPORTS, reports -> snapshotOfAdding(reports).stream()
                .allMatch(trail -> IntStream.range(1, trail.points().size()).allMatch(
                        i -> trail.points().get(i).timeMillis() > trail.points().get(i - 1).timeMillis())));
    }

    @Test
    void add_anyReportsWithAnyRetention_keepsNoMorePointsOfAVehicleThanThePointCap() {
        check(WITH_A_RETENTION, generated -> keptPointTimes(generated).values().stream()
                .allMatch(times -> times.size() <= POINT_CAP));
    }

    @Test
    void add_anyReportsWithAnyRetention_keepsNoPointOlderThanTheRetentionBehindTheVehiclesNewest() {
        check(WITH_A_RETENTION, generated -> keptPointTimes(generated).values().stream()
                .allMatch(times -> times.last() - times.first() <= generated.retention().toMillis()));
    }

    @Test
    void snapshot_ofAnyReportsWithAnyRetention_staysWithinTheWindow() {
        check(WITH_A_RETENTION, generated -> {
            long newestEventMillis = generated.reports().stream()
                    .mapToLong(report -> report.eventTime().toEpochMilli())
                    .max()
                    .orElse(0);
            return bufferOf(generated.retention(), SHORT_WINDOW, generated.reports()).snapshot().stream()
                    .allMatch(trail -> {
                        long newest = trail.points().getLast().timeMillis();
                        return newest >= newestEventMillis - SHORT_WINDOW.toMillis()
                                && trail.points().getFirst().timeMillis() >= newest - SHORT_WINDOW.toMillis();
                    });
        });
    }

    @Test
    void snapshot_ofEveryReportAddedTwice_equalsThatOfAddingItOnce() {
        check(REPORTS, reports -> {
            List<PositionReportRecord> twice = new ArrayList<>(reports);
            twice.addAll(reports);
            return Set.copyOf(snapshotOfAdding(twice)).equals(Set.copyOf(snapshotOfAdding(reports)));
        });
    }

    private static <T> void check(Generator<T> cases, Predicate<T> property) {
        long seed = Long.parseLong(System.getProperty("property.seed"));
        @SuppressWarnings("deprecation") // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it
        PropertyChecker.Parameters checker = PropertyChecker.customized().withSeed(seed).withIterationCount(200);
        checker.forAll(cases, property);
    }

    private static RecentPositionsBuffer bufferOf(
            Duration retention, Duration window, List<PositionReportRecord> reports) {
        RecentPositionsBuffer positions =
                new RecentPositionsBuffer(retention, window, POINT_CAP, Duration.ZERO, Duration.ofSeconds(30));
        reports.forEach(positions::add);
        return positions;
    }

    private static List<VehicleTrailRecord> snapshotOfAdding(List<PositionReportRecord> reports) {
        return bufferOf(WINDOW, WINDOW, reports).snapshot();
    }

    /**
     * The Event times of the points the buffer still holds, per Vehicle: what the pictures at all the
     * reports' Event times show together. No Vehicle is left out of the picture at its own point's time,
     * since no generated report is ingested more than 3 s from its Event time.
     */
    private static Map<VehicleIdRecord, NavigableSet<Long>> keptPointTimes(BufferCaseRecord generated) {
        RecentPositionsBuffer positions = bufferOf(generated.retention(), SHORT_WINDOW, generated.reports());
        Map<VehicleIdRecord, NavigableSet<Long>> kept = new HashMap<>();
        for (PositionReportRecord report : generated.reports()) {
            for (VehicleTrailRecord trail : positions.snapshotAt(report.eventTime().toEpochMilli())) {
                NavigableSet<Long> times = kept.computeIfAbsent(trail.vehicleId(), id -> new TreeSet<>());
                trail.points().forEach(point -> times.add(point.timeMillis()));
            }
        }
        return kept;
    }

    /**
     * Lists whose clock mostly moves forward, so trails grow past the cap, and sometimes stands still
     * or steps back, so equal and out-of-order times occur.
     */
    private static Generator<List<PositionReportRecord>> reportLists(int leastStageAgeSeconds, int mostStageAgeSeconds) {
        Generator<BufferStepRecord> step = Generator.from(data -> new BufferStepRecord(
                data.generate(VEHICLES),
                data.generate(Generator.integers(-1, 3)),
                data.generate(Generator.integers(leastStageAgeSeconds, mostStageAgeSeconds))));
        return Generator.listsOf(IntDistribution.uniform(0, LONGEST_LIST), step).map(steps -> {
            List<PositionReportRecord> reports = new ArrayList<>(steps.size());
            Instant eventTime = BASE;
            for (BufferStepRecord next : steps) {
                eventTime = eventTime.plusSeconds(next.advanceSeconds());
                reports.add(new PositionReportRecord(
                        next.vehicleId(), "bus", null, null, null, null, null, null,
                        60.0 + reports.size() / 1000.0, 24.9,
                        eventTime, eventTime.plusSeconds(next.stageAgeSeconds())));
            }
            return reports;
        });
    }
}
