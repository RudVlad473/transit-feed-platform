package dev.transitfeed.console.adapter.inbound.kafka.enums;

import java.util.Arrays;
import java.util.Optional;

/** The event types a stop-event record can carry on the wire, each with its wire string. */
public enum StopEventWireTypeEnum {
    ARRIVAL("ARS"),
    // The glossary has no word for entering a Stop's radius, which a Vehicle passing the Stop also does.
    ENTERED_RADIUS("ARR"),
    DEPARTURE("DEP");

    private final String wireString;

    StopEventWireTypeEnum(String wireString) {
        this.wireString = wireString;
    }

    /** Empty for a string that is not one of the wire strings above. */
    public static Optional<StopEventWireTypeEnum> parse(String wireType) {
        return Arrays.stream(values()).filter(type -> type.wireString.equals(wireType)).findFirst();
    }
}
