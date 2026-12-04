package dev.transitfeed.console.adapters.stream;

import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.console.model.VehicleId;
import java.time.Duration;
import java.util.ArrayDeque;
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
public final class RecentPositions {

    /** One kept position; {@code timeMillis} is epoch milliseconds. */
    public record Point(long timeMillis, double latitude, double longitude) {}

    /** One Vehicle's kept points, oldest first, with the Mode of its newest kept report. */
    public record VehicleTrail(VehicleId vehicleId, String mode, List<Point> points) {}

    private static final class Trail {

        String mode;
        final ArrayDeque<Point> points = new ArrayDeque<>();

        Trail(String mode) {
            this.mode = mode;
        }
    }

    private final long windowMillis;
    private final int maxPointsPerVehicle;
    private final long minSpacingMillis;
    private final Map<VehicleId, Trail> trails = new HashMap<>();
    private long newestSeenMillis = Long.MIN_VALUE;
    private long nextSweepMillis = Long.MAX_VALUE;
    private boolean anySeen;

    public RecentPositions(Duration window, int maxPointsPerVehicle, Duration minPointSpacing) {
        this.windowMillis = window.toMillis();
        this.maxPointsPerVehicle = maxPointsPerVehicle;
        this.minSpacingMillis = minPointSpacing.toMillis();
    }

    /**
     * Keeps the report's position when it is after the Vehicle's newest kept point by at least the
     * spacing. A report's time is the lesser of its Event time and its Ingest time, so a Vehicle
     * clock that runs fast cannot move the shared playhead of the browser.
     */
    public void add(PositionReport report) {
        long time = Math.min(report.eventTime().toEpochMilli(), report.ingestTime().toEpochMilli());
        if (!anySeen) {
            anySeen = true;
            nextSweepMillis = time + windowMillis;
        }
        newestSeenMillis = Math.max(newestSeenMillis, time);
        Trail trail = trails.computeIfAbsent(report.vehicleId(), id -> new Trail(report.mode()));
        @Nullable Point newest = trail.points.peekLast();
        if (newest == null || (time > newest.timeMillis() && time - newest.timeMillis() >= minSpacingMillis)) {
            trail.points.addLast(new Point(time, report.latitude(), report.longitude()));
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
    public List<VehicleTrail> snapshot() {
        List<VehicleTrail> snapshot = new ArrayList<>(trails.size());
        for (Map.Entry<VehicleId, Trail> entry : trails.entrySet()) {
            snapshot.add(new VehicleTrail(entry.getKey(), entry.getValue().mode, List.copyOf(entry.getValue().points)));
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
