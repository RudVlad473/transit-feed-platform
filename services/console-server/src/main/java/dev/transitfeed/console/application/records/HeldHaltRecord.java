package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import java.time.Instant;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * One halt of one Vehicle: the Arrival that began it and the stop event that closed it, null while it
 * runs.
 *
 * <p>A Departure ends the halt. A later Arrival replaces it: it ran until then and did not end. A halt
 * whose Arrival carries no coordinates cannot be placed and is never answered.
 */
public record HeldHaltRecord(StopEventRecord arrival, @Nullable StopEventRecord closedBy) {

    public boolean isOpen() {
        return closedBy == null;
    }

    public boolean isRunningAt(Instant at) {
        return !arrival.eventTime().isAfter(at)
                && (closedBy == null || closedBy.eventTime().isAfter(at));
    }

    public boolean isClosedBefore(long millis) {
        return closedBy != null && closedBy.eventTime().toEpochMilli() < millis;
    }

    /** The change that began this halt; empty for one that cannot be placed. */
    public Optional<HaltChangeRecord> begun() {
        if (arrival.latitude() == null || arrival.longitude() == null) {
            return Optional.empty();
        }
        return Optional.of(new HaltChangeRecord(
                arrival.vehicle(),
                arrival.mode(),
                true,
                arrival.eventTime(),
                arrival.latitude(),
                arrival.longitude()));
    }

    /** This halt with its end, when a Departure ended it from {@code from} to {@code to}, both included. */
    public Optional<EndedHaltRecord> endedBetween(long from, long to) {
        Double latitude = arrival.latitude();
        Double longitude = arrival.longitude();
        if (closedBy == null || closedBy.type() != StopEventTypeEnum.DEPARTURE || latitude == null || longitude == null) {
            return Optional.empty();
        }
        long end = closedBy.eventTime().toEpochMilli();
        if (end < from || end > to) {
            return Optional.empty();
        }
        return Optional.of(new EndedHaltRecord(
                arrival.vehicle(), closedBy.mode(), arrival.eventTime(), closedBy.eventTime(), latitude, longitude));
    }
}
