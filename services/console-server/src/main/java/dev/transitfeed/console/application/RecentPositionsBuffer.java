package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.TrailPointRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * The recent positions of every Vehicle, bounded by time, by points per Vehicle and by silence, so
 * that memory follows the Vehicles seen in the last window and not those ever seen.
 *
 * <p>Not thread-safe: the caller serialises {@link #add} and {@link #snapshot}.
 */
public final class RecentPositionsBuffer {

    private final long windowMillis;
    private final int maxPointsPerVehicle;
    private final long minSpacingMillis;
    private final Map<VehicleIdRecord, VehicleTrailBuffer> trails = new HashMap<>();
    private long newestSeenMillis = Long.MIN_VALUE;
    private long nextSweepMillis = Long.MAX_VALUE;
    private boolean anySeen;

    public RecentPositionsBuffer(Duration window, int maxPointsPerVehicle, Duration minPointSpacing) {
        this.windowMillis = window.toMillis();
        this.maxPointsPerVehicle = maxPointsPerVehicle;
        this.minSpacingMillis = minPointSpacing.toMillis();
    }

    /**
     * Keeps the report's position when it is after the Vehicle's newest kept point by at least the
     * spacing. A report's time is its Event time. The refinement processor caps an Event time just after
     * its Ingest time, so a Vehicle clock that runs fast moves the shared playhead of the browser
     * ahead of ingest by that cap at most.
     */
    public void add(PositionReportRecord report) {
        long time = report.eventTime().toEpochMilli();
        if (!anySeen) {
            anySeen = true;
            nextSweepMillis = time + windowMillis;
        }
        newestSeenMillis = Math.max(newestSeenMillis, time);
        VehicleTrailBuffer trail = trails.computeIfAbsent(report.vehicleId(), id -> new VehicleTrailBuffer(report.mode()));
        trail.ingestTimeMillis = Math.max(trail.ingestTimeMillis, report.ingestTime().toEpochMilli());
        @Nullable TrailPointRecord newest = trail.points.peekLast();
        if (newest == null || (time > newest.timeMillis() && time - newest.timeMillis() >= minSpacingMillis)) {
            trail.points.addLast(new TrailPointRecord(time, report.latitude(), report.longitude()));
            trail.mode = report.mode();
            while (trail.points.getFirst().timeMillis() < time - windowMillis) {
                trail.points.removeFirst();
            }
            while (trail.points.size() > maxPointsPerVehicle) {
                trail.points.removeFirst();
            }
        }
        if (newestSeenMillis >= nextSweepMillis) {
            sweep();
        }
    }

    /** Every Vehicle with at least one point, each with its own copy of the points; no order. */
    public List<VehicleTrailRecord> snapshot() {
        List<VehicleTrailRecord> snapshot = new ArrayList<>(trails.size());
        for (Map.Entry<VehicleIdRecord, VehicleTrailBuffer> entry : trails.entrySet()) {
            VehicleTrailBuffer trail = entry.getValue();
            snapshot.add(new VehicleTrailRecord(
                    entry.getKey(), trail.mode, trail.ingestTimeMillis, List.copyOf(trail.points)));
        }
        return snapshot;
    }

    public int vehicleCount() {
        return trails.size();
    }

    private void sweep() {
        long oldestKept = newestSeenMillis - windowMillis;
        trails.values().removeIf(trail -> trail.points.getLast().timeMillis() < oldestKept);
        nextSweepMillis = newestSeenMillis + windowMillis;
    }
}
