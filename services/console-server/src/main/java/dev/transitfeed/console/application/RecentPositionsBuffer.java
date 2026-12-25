package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalLong;

/**
 * The recent positions of every Vehicle, bounded by time, by points per Vehicle and by silence, so
 * that memory follows the Vehicles seen in the last retention and not those ever seen.
 *
 * <p>Points are kept for the retention. The live snapshot reads the last window of them, and a past
 * moment that {@link #covers} the window before it. A point is kept at most once per spacing, so at a
 * past moment a Vehicle's Ingest time can be up to the spacing older than the history reader's, which
 * sees every report (ADR-tech-0023).
 *
 * <p>Not thread-safe: the caller serialises {@link #add} and every read.
 */
public final class RecentPositionsBuffer {

    private final long retentionMillis;
    private final long windowMillis;
    private final int maxPointsPerVehicle;
    private final long minSpacingMillis;
    private final long vehicleAgeLimitMillis;
    private final Map<VehicleIdRecord, VehicleTrailBuffer> trails = new HashMap<>();
    private final SweepWindow sweepWindow;
    private long newestEventMillis = Long.MIN_VALUE;
    private long oldestIngestMillis = Long.MAX_VALUE;
    private boolean isReplayReadWhole;

    public RecentPositionsBuffer(
            Duration retention,
            Duration window,
            int maxPointsPerVehicle,
            Duration minPointSpacing,
            Duration vehicleAgeLimit) {
        this.retentionMillis = retention.toMillis();
        this.windowMillis = window.toMillis();
        this.sweepWindow = new SweepWindow(retentionMillis);
        this.maxPointsPerVehicle = maxPointsPerVehicle;
        this.minSpacingMillis = minPointSpacing.toMillis();
        this.vehicleAgeLimitMillis = vehicleAgeLimit.toMillis();
    }

    /**
     * Keeps the report's position when it is after the Vehicle's newest kept point by at least the
     * spacing. A report's time is its Event time. The refinement processor caps an Event time just after
     * its Ingest time, so a Vehicle clock that runs fast moves the shared playhead of the browser
     * ahead of ingest by that cap at most.
     */
    public void add(PositionReportRecord report) {
        long eventMillis = report.eventTime().toEpochMilli();
        newestEventMillis = Math.max(newestEventMillis, eventMillis);
        oldestIngestMillis = Math.min(oldestIngestMillis, report.ingestTime().toEpochMilli());
        VehicleTrailBuffer trail = trails.computeIfAbsent(
                report.vehicleId(),
                id -> new VehicleTrailBuffer(
                        report.mode(), retentionMillis, windowMillis, maxPointsPerVehicle, minSpacingMillis));
        trail.add(report);
        sweepWindow.see(eventMillis)
                .ifPresent(oldestKept -> trails.values().removeIf(held -> held.newestPointMillis() < oldestKept));
    }

    /**
     * A replay begins: until it has been read whole, what is kept may miss reports. A replay that
     * could read nothing leaves a hole after what was kept before, so coverage starts over at the
     * oldest Ingest time given from here on.
     */
    public void replayStarted() {
        isReplayReadWhole = false;
        oldestIngestMillis = Long.MAX_VALUE;
    }

    /** The replay begun last has been read whole. */
    public void replayFinished() {
        isReplayReadWhole = true;
    }

    /**
     * The live snapshot: every Vehicle whose newest point is within the window of the newest Event time
     * seen, each with its own copy of the points; no order.
     */
    public List<VehicleTrailRecord> snapshot() {
        List<VehicleTrailRecord> snapshot = new ArrayList<>(trails.size());
        for (Map.Entry<VehicleIdRecord, VehicleTrailBuffer> entry : trails.entrySet()) {
            if (entry.getValue().newestPointMillis() >= newestEventMillis - windowMillis) {
                snapshot.add(entry.getValue().snapshot(entry.getKey()));
            }
        }
        return snapshot;
    }

    /**
     * The picture at a moment, under ADR-tech-0023's age limit: a Vehicle whose Ingest time is more
     * than the limit before the reference is left out. The reference is the newest Ingest time at or
     * before the moment, or the moment itself when there is none. No Ingest time returned is after the
     * reference, so a report ingested after the moment removes nobody, here or in the browser.
     */
    public List<VehicleTrailRecord> snapshotAt(long atMillis) {
        long reference = trails.values().stream()
                .map(trail -> trail.newestIngestMillisUpTo(atMillis))
                .flatMapToLong(OptionalLong::stream)
                .max()
                .orElse(atMillis);
        return trails.entrySet().stream()
                .flatMap(entry -> entry.getValue().snapshotAt(entry.getKey(), atMillis).stream())
                .map(trail -> withIngestTimeAtMost(trail, reference))
                .filter(trail -> reference - trail.ingestTimeMillis() <= vehicleAgeLimitMillis)
                .toList();
    }

    /**
     * Whether the picture at a moment is complete: the last replay has been read whole, the moment is
     * not after the newest Event time, and its whole window is within the retention and after the oldest
     * Ingest time given since that replay began. The Ingest time and not the Event time, since one late
     * report carries an old Event time.
     */
    public boolean covers(long atMillis) {
        return isReplayReadWhole
                && atMillis <= newestEventMillis
                && atMillis - windowMillis >= oldestIngestMillis
                && atMillis - windowMillis >= newestEventMillis - retentionMillis;
    }

    public int vehicleCount() {
        return trails.size();
    }

    /** The newest Event time seen; empty before the first report. */
    public Optional<Instant> newestEventTime() {
        return newestEventMillis == Long.MIN_VALUE
                ? Optional.empty()
                : Optional.of(Instant.ofEpochMilli(newestEventMillis));
    }

    private static VehicleTrailRecord withIngestTimeAtMost(VehicleTrailRecord trail, long latestMillis) {
        return new VehicleTrailRecord(
                trail.vehicleId(), trail.mode(), Math.min(trail.ingestTimeMillis(), latestMillis), trail.points());
    }
}
