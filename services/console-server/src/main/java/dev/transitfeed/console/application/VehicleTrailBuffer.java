package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.util.ArrayDeque;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The kept points of one Vehicle, oldest first, bounded by time and by count, with the Mode of its
 * newest kept report and the newest Ingest time of any of its reports.
 *
 * <p>Not thread-safe: {@link RecentPositionsBuffer}'s caller serialises.
 */
final class VehicleTrailBuffer {

    private final long windowMillis;
    private final int maxPoints;
    private final long minSpacingMillis;
    private final ArrayDeque<TrailPointRecord> points = new ArrayDeque<>();
    private String mode;
    private long ingestTimeMillis = Long.MIN_VALUE;

    VehicleTrailBuffer(String mode, long windowMillis, int maxPoints, long minSpacingMillis) {
        this.mode = mode;
        this.windowMillis = windowMillis;
        this.maxPoints = maxPoints;
        this.minSpacingMillis = minSpacingMillis;
    }

    /**
     * Notes the report's Ingest time, and keeps its position when it is after the newest kept point by
     * at least the spacing; then drops the points older than the window and those over the count.
     */
    void add(PositionReportRecord report) {
        long time = report.eventTime().toEpochMilli();
        ingestTimeMillis = Math.max(ingestTimeMillis, report.ingestTime().toEpochMilli());
        @Nullable TrailPointRecord newest = points.peekLast();
        if (newest == null || (time > newest.timeMillis() && time - newest.timeMillis() >= minSpacingMillis)) {
            points.addLast(new TrailPointRecord(
                    time, report.latitude(), report.longitude(), report.ingestTime().toEpochMilli()));
            mode = report.mode();
            while (points.getFirst().timeMillis() < time - windowMillis) {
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

    /** The trail with its own copy of the points. */
    VehicleTrailRecord snapshot(VehicleIdRecord vehicleId) {
        return new VehicleTrailRecord(vehicleId, mode, ingestTimeMillis, List.copyOf(points));
    }
}
