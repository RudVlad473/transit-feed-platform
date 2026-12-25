package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.HeldStopEventRecord;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * The halted Vehicles: those whose newest Arrival or Departure by Event time is an Arrival.
 *
 * <p>A Vehicle is dropped by its silence, since dropping by the stop event's age would lose every halt
 * longer than the window. Event times are not bounded here: one far in the future empties the buffer.
 * Not thread-safe: the caller serialises.
 */
public final class HaltedVehiclesBuffer {

    private final SweepWindow window;
    private final Map<VehicleIdRecord, HeldStopEventRecord> vehicles = new HashMap<>();

    public HaltedVehiclesBuffer(Duration retention, Duration window) {
        this.window = new SweepWindow(retention.toMillis());
    }

    public List<dev.transitfeed.console.application.records.EndedHaltRecord> endedSnapshot() {
        return List.of();
    }

    public List<HaltChangeRecord> haltsAt(Instant at) {
        return List.of();
    }

    public List<dev.transitfeed.console.application.records.EndedHaltRecord> endedAt(Instant at) {
        return List.of();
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
            vehicles.put(event.vehicle(), new HeldStopEventRecord(event, lastHeard));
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
        vehicles.computeIfPresent(
                vehicle,
                (id, held) -> new HeldStopEventRecord(held.newest(), Math.max(time, held.lastHeardMillis())));
        see(time);
    }

    /** The halted Vehicles, as copies; no order. */
    public List<HaltChangeRecord> snapshot() {
        return vehicles.values().stream()
                .map(HeldStopEventRecord::newest)
                .filter(HaltedVehiclesBuffer::isArrival)
                .map(HaltedVehiclesBuffer::haltBegunBy)
                .toList();
    }

    private static boolean isArrival(StopEventRecord event) {
        return switch (event.type()) {
            case ARRIVAL -> true;
            case DEPARTURE -> false;
        };
    }

    private static HaltChangeRecord haltBegunBy(StopEventRecord arrival) {
        return new HaltChangeRecord(
                arrival.vehicle(), arrival.mode(), true, arrival.eventTime(), arrival.latitude(), arrival.longitude());
    }

    private static Optional<HaltChangeRecord> endOfHalt(@Nullable HeldStopEventRecord held, StopEventRecord departure) {
        if (held == null || !isArrival(held.newest())) {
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
        window.see(time)
                .ifPresent(oldestKept -> vehicles.values().removeIf(held -> held.lastHeardMillis() < oldestKept));
    }
}
