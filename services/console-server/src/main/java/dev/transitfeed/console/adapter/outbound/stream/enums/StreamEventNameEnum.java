package dev.transitfeed.console.adapter.outbound.stream.enums;

/**
 * The SSE event names, whose strings the console's {@code stream-event-name.ts} repeats with no check comparing them.
 */
public enum StreamEventNameEnum {
    VEHICLE_POSITION("vehicle-position"),
    VEHICLE_BACKLOG("vehicle-backlog"),
    VEHICLE_HALT("vehicle-halt");

    private final String wireName;

    StreamEventNameEnum(String wireName) {
        this.wireName = wireName;
    }

    public String wireName() {
        return wireName;
    }
}
