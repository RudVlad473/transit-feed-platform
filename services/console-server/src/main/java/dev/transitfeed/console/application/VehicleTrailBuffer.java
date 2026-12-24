package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import org.jspecify.annotations.Nullable;

/**
 * The kept points of one Vehicle, oldest first, bounded by time and by count, with the Mode of its
 * newest kept report and the newest Ingest time of any of its reports.
 *
 * <p>Points are kept for the retention; a snapshot reads at most a window of them. Not thread-safe:
 * {@link RecentPositionsBuffer}'s caller serialises.
 */
final class VehicleTrailBuffer {

    private final long retentionMillis;
    private final long windowMillis;
    private final int maxPoints;
    private final long minSpacingMillis;
    private final ArrayDeque<TrailPointRecord> points = new ArrayDeque<>();
    private String mode;
    private long ingestTimeMillis = Long.MIN_VALUE;

    VehicleTrailBuffer(String mode, long retentionMillis, long windowMillis, int maxPoints, long minSpacingMillis) {
        this.mode = mode;
        this.retentionMillis = retentionMillis;
        this.windowMillis = windowMillis;
        this.maxPoints = maxPoints;
        this.minSpacingMillis = minSpacingMillis;
    }

    /**
     * Notes the report's Ingest time, and keeps its position when it is after the newest kept point by
     * at least the spacing; then drops the points older than the retention and those over the count.
     */
    void add(PositionReportRecord report) {
        long time = report.eventTime().toEpochMilli();
        ingestTimeMillis = Math.max(ingestTimeMillis, report.ingestTime().toEpochMilli());
        @Nullable TrailPointRecord newest = points.peekLast();
        if (newest == null || (time > newest.timeMillis() && time - newest.timeMillis() >= minSpacingMillis)) {
            points.addLast(new TrailPointRecord(
                    time, report.latitude(), report.longitude(), report.ingestTime().toEpochMilli()));
            mode = report.mode();
            while (points.getFirst().timeMillis() < time - retentionMillis) {
                points.removeFirst();
            }
            while (points.size() > maxPoints) {
                points.removeFirst();
            }
        }
    }

    /** The Event time of the newest kept point; a trail made by {@link #add} always has one. */
    long newestPointMillis() {
        return points.getLast().timeMillis();
    }

    /**
     * The live trail: a copy of the points within the window of the newest, with the newest Ingest time
     * of any report.
     */
    VehicleTrailRecord snapshot(VehicleIdRecord vehicleId) {
        long newest = newestPointMillis();
        return new VehicleTrailRecord(vehicleId, mode, ingestTimeMillis, pointsBetween(newest - windowMillis, newest));
    }

    /**
     * The trail at a moment: a copy of the points from a window before it to it, with the newest Ingest
     * time among them, which may be after the moment. Empty when no point lies there.
     */
    Optional<VehicleTrailRecord> snapshotAt(VehicleIdRecord vehicleId, long atMillis) {
        List<TrailPointRecord> trail = pointsBetween(atMillis - windowMillis, atMillis);
        return trail.stream()
                .mapToLong(TrailPointRecord::ingestTimeMillis)
                .max()
                .stream()
                .mapToObj(newestIngest -> new VehicleTrailRecord(vehicleId, mode, newestIngest, trail))
                .findFirst();
    }

    /** The newest Ingest time at or before the moment among the points at or before it. */
    OptionalLong newestIngestMillisUpTo(long atMillis) {
        return points.stream()
                .filter(point -> point.timeMillis() <= atMillis && point.ingestTimeMillis() <= atMillis)
                .mapToLong(TrailPointRecord::ingestTimeMillis)
                .max();
    }

    private List<TrailPointRecord> pointsBetween(long fromMillis, long toMillis) {
        return points.stream()
                .filter(point -> point.timeMillis() >= fromMillis && point.timeMillis() <= toMillis)
                .toList();
    }
}
