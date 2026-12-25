package dev.transitfeed.console.application;

import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.records.BacklogSnapshotRecord;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * What the next viewer's backlog is made of: the recent positions and the halts, behind one lock.
 *
 * <p>Threading contract: keeping an item with the caller's action, and taking the snapshot with the
 * caller's registration, each run under that one lock, so a report is in an attaching viewer's
 * snapshot or sent to it live, never both and never neither. Actions must not block.
 */
public final class StreamBacklogBuffer implements FollowReplayPort {

    private final Object lock = new Object();
    private final RecentPositionsBuffer history;
    private final HaltedVehiclesBuffer halts;

    public StreamBacklogBuffer(RecentPositionsBuffer history, HaltedVehiclesBuffer halts) {
        this.history = history;
        this.halts = halts;
    }

    @Override
    public void replayReadWhole(boolean isReadWhole) {
        synchronized (lock) {
            if (isReadWhole) {
                history.replayFinished();
            } else {
                history.replayStarted();
            }
        }
    }

    public void keep(PositionReportRecord report) {
        synchronized (lock) {
            keepUnderLock(report);
        }
    }

    /** Keeps a position report, then runs the action before another report or a new viewer can get in. */
    public void keepThen(PositionReportRecord report, Runnable whileHeld) {
        synchronized (lock) {
            keepUnderLock(report);
            whileHeld.run();
        }
    }

    public void keep(StopEventRecord event) {
        synchronized (lock) {
            halts.apply(event);
        }
    }

    /** Keeps a stop event and runs the action with the halt change it makes, if it makes one, under the lock. */
    public void keepThen(StopEventRecord event, Consumer<HaltChangeRecord> whileHeld) {
        synchronized (lock) {
            halts.apply(event).ifPresent(whileHeld);
        }
    }

    /**
     * Takes one snapshot of the buffers and hands it to the registration, which attaches the viewer,
     * before any report is kept; returns what the registration returns. A registration that throws
     * attaches nobody.
     */
    public <T> T attach(Function<BacklogSnapshotRecord, T> register) {
        synchronized (lock) {
            return register.apply(
                    new BacklogSnapshotRecord(history.snapshot(), halts.snapshot(), halts.endedSnapshot()));
        }
    }

    /**
     * The picture at a moment the positions cover, taken under the one lock and as copies; empty when
     * they do not cover it. It lists the halts of the Vehicles it lists and of no other.
     */
    public Optional<HistoryMomentRecord> momentAt(Instant at) {
        synchronized (lock) {
            long atMillis = at.toEpochMilli();
            if (!history.covers(atMillis)) {
                return Optional.empty();
            }
            List<VehicleTrailRecord> vehicles = history.snapshotAt(atMillis);
            Set<VehicleIdRecord> listed =
                    vehicles.stream().map(VehicleTrailRecord::vehicleId).collect(Collectors.toSet());
            return Optional.of(new HistoryMomentRecord(
                    at,
                    vehicles,
                    halts.haltsAt(at).stream()
                            .filter(halt -> listed.contains(halt.vehicle()))
                            .toList(),
                    halts.endedAt(at).stream()
                            .filter(halt -> listed.contains(halt.vehicle()))
                            .toList()));
        }
    }

    /** The newest Event time of the positions kept; empty before the first report. */
    public Optional<Instant> newestEventTime() {
        synchronized (lock) {
            return history.newestEventTime();
        }
    }

    private void keepUnderLock(PositionReportRecord report) {
        history.add(report);
        halts.notePosition(report.vehicleId(), report.eventTime());
    }
}
