package dev.transitfeed.console.adapters.stream;

/**
 * The SSE event names, whose strings the console's {@code stream-event-name.ts} repeats with no check comparing them.
 */
enum StreamEventName {
    VEHICLE_POSITION("vehicle-position"),
    VEHICLE_BACKLOG("vehicle-backlog");

    private final String wireName;

    StreamEventName(String wireName) {
        this.wireName = wireName;
    }

    String wireName() {
        return wireName;
    }
}
