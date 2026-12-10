package dev.transitfeed.console.domain.enums;

/**
 * The stop events that change whether a Vehicle is halted, each named by its wire string. ARR
 * is not here: entering a Stop's radius changes nothing.
 */
public enum StopEventTypeEnum {
    ARS,
    DEP
}
