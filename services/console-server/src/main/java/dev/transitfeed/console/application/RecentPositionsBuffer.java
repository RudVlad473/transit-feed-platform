package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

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
    private final SweepWindow sweepWindow;

    public RecentPositionsBuffer(
            Duration retention,
            Duration window,
            int maxPointsPerVehicle,
            Duration minPointSpacing,
            Duration vehicleAgeLimit) {
        this.windowMillis = window.toMillis();
        this.sweepWindow = new SweepWindow(windowMillis);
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
        VehicleTrailBuffer trail = trails.computeIfAbsent(
                report.vehicleId(),
                id -> new VehicleTrailBuffer(report.mode(), windowMillis, maxPointsPerVehicle, minSpacingMillis));
        trail.add(report);
        sweepWindow.see(report.eventTime().toEpochMilli())
                .ifPresent(oldestKept -> trails.values().removeIf(held -> held.newestPointMillis() < oldestKept));
    }

    /** Every Vehicle with at least one point, each with its own copy of the points; no order. */
    public List<VehicleTrailRecord> snapshot() {
        List<VehicleTrailRecord> snapshot = new ArrayList<>(trails.size());
        for (Map.Entry<VehicleIdRecord, VehicleTrailBuffer> entry : trails.entrySet()) {
            snapshot.add(entry.getValue().snapshot(entry.getKey()));
        }
        return snapshot;
    }

    public List<VehicleTrailRecord> snapshotAt(long atMillis) {
        return List.of();
    }

    public boolean covers(long atMillis) {
        return false;
    }

    public int vehicleCount() {
        return trails.size();
    }
}
