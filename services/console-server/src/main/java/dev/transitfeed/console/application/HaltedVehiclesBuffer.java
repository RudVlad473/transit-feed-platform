package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.EndedHaltRecord;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.HeldHaltRecord;
import dev.transitfeed.console.application.records.HeldStopEventRecord;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * The halts of every Vehicle: the one running, when its newest Arrival or Departure by Event time is
 * an Arrival, and those before it.
 *
 * <p>The history reader's halt_rows.sql pairs by the same rule, so both sources answer a moment alike:
 * a stop event counts only when newer than every one before it of its Vehicle, an Arrival begins a
 * halt, and the next stop event that counts closes it.
 *
 * <p>A closed halt is dropped once older than the retention. A Vehicle is dropped by its silence, since
 * dropping by the stop event's age would lose every halt longer than the retention. Event times are not
 * bounded here: one far in the future empties the buffer. Not thread-safe: the caller serialises.
 */
public final class HaltedVehiclesBuffer {

    private final SweepWindow sweepWindow;
    private final long windowMillis;
    private final Map<VehicleIdRecord, HeldStopEventRecord> vehicles = new HashMap<>();

    public HaltedVehiclesBuffer(Duration retention, Duration window) {
        this.sweepWindow = new SweepWindow(retention.toMillis());
        this.windowMillis = window.toMillis();
    }

    /**
     * Keeps the event when it is newer than the Vehicle's held one, and returns the change when that
     * starts a halt, moves its start or ends it.
     */
    public Optional<HaltChangeRecord> apply(StopEventRecord event) {
        long time = event.eventTime().toEpochMilli();
        @Nullable HeldStopEventRecord held = vehicles.get(event.vehicle());
        Optional<HaltChangeRecord> change = Optional.empty();
        if (held == null || event.eventTime().isAfter(held.newest().eventTime())) {
            long lastHeard = held == null ? time : Math.max(time, held.lastHeardMillis());
            List<HeldHaltRecord> before = held == null ? List.of() : held.halts();
            vehicles.put(event.vehicle(), new HeldStopEventRecord(event, lastHeard, followedBy(before, event)));
            change = switch (event.type()) {
                case ARRIVAL -> Optional.of(haltBegunBy(event));
                case DEPARTURE -> endOfHalt(held, event);
            };
        }
        see(time);
        return change;
    }

    /** A Vehicle that has sent no stop event gets no entry. */
    public void notePosition(VehicleIdRecord vehicle, Instant eventTime) {
        long time = eventTime.toEpochMilli();
        vehicles.computeIfPresent(vehicle, (id, held) -> held.heardAt(time));
        see(time);
    }

    /** The Vehicles halted now, as copies; no order. */
    public List<HaltChangeRecord> snapshot() {
        return halts().filter(HeldHaltRecord::isOpen).flatMap(halt -> halt.begun().stream()).toList();
    }

    /** The halts that ended within the window before the newest Event time seen; no order. */
    public List<EndedHaltRecord> endedSnapshot() {
        return endedWithinWindowBefore(sweepWindow.newestSeenMillis());
    }

    /** The halts running at a moment within the retention, those since closed among them; no order. */
    public List<HaltChangeRecord> haltsAt(Instant at) {
        return halts().filter(halt -> halt.isRunningAt(at)).flatMap(halt -> halt.begun().stream()).toList();
    }

    /** The halts that ended within the window before a moment within the retention; no order. */
    public List<EndedHaltRecord> endedAt(Instant at) {
        return endedWithinWindowBefore(at.toEpochMilli());
    }

    private Stream<HeldHaltRecord> halts() {
        return vehicles.values().stream().flatMap(held -> held.halts().stream());
    }

    private List<EndedHaltRecord> endedWithinWindowBefore(long millis) {
        return halts().flatMap(halt -> halt.endedBetween(millis - windowMillis, millis).stream()).toList();
    }

    private static List<HeldHaltRecord> followedBy(List<HeldHaltRecord> halts, StopEventRecord event) {
        List<HeldHaltRecord> next = new ArrayList<>(halts);
        if (!next.isEmpty() && next.getLast().isOpen()) {
            next.set(next.size() - 1, new HeldHaltRecord(next.getLast().arrival(), event));
        }
        if (event.type() == StopEventTypeEnum.ARRIVAL) {
            next.add(new HeldHaltRecord(event, null));
        }
        return List.copyOf(next);
    }

    private static HaltChangeRecord haltBegunBy(StopEventRecord arrival) {
        return new HaltChangeRecord(
                arrival.vehicle(), arrival.mode(), true, arrival.eventTime(), arrival.latitude(), arrival.longitude());
    }

    private static Optional<HaltChangeRecord> endOfHalt(@Nullable HeldStopEventRecord held, StopEventRecord departure) {
        if (held == null || held.newest().type() != StopEventTypeEnum.ARRIVAL) {
            return Optional.empty();
        }
        return Optional.of(new HaltChangeRecord(
                departure.vehicle(),
                departure.mode(),
                false,
                departure.eventTime(),
                held.newest().latitude(),
                held.newest().longitude()));
    }

    private void see(long time) {
        sweepWindow.see(time).ifPresent(oldestKept -> {
            vehicles.values().removeIf(held -> held.lastHeardMillis() < oldestKept);
            vehicles.replaceAll((vehicle, held) -> held.withoutHaltsClosedBefore(oldestKept));
        });
    }
}
