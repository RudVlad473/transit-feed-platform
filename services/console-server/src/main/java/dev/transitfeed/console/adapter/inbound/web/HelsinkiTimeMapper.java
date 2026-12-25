package dev.transitfeed.console.adapter.inbound.web;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Reads a date and time of day as a clock in Helsinki shows it. */
final class HelsinkiTimeMapper {

    private static final ZoneId HELSINKI = ZoneId.of("Europe/Helsinki");

    /**
     * A time the clock skips in spring is moved forward by the length of the skip, and one it shows
     * twice in autumn is taken as the first of the two, by {@link LocalDateTime#atZone}'s rules.
     */
    Instant toInstant(LocalDateTime local) {
        return local.atZone(HELSINKI).toInstant();
    }
}
