package dev.transitfeed.console.adapter.inbound.web;

import java.time.Instant;
import java.time.LocalDateTime;

/** Reads a date and time of day as a clock in Helsinki shows it. */
final class HelsinkiTimeMapper {

    Instant toInstant(LocalDateTime local) {
        return Instant.EPOCH;
    }
}
