package dev.transitfeed.console.domain.enums;

/**
 * The stop events that change whether a Vehicle is halted. The feed's {@code ARR}, entering a Stop's
 * radius, is not here: it changes nothing.
 */
public enum StopEventTypeEnum {
    ARRIVAL,
    DEPARTURE
}
