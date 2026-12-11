package dev.transitfeed.console.adapter.inbound.kafka.enums;

import java.util.Arrays;
import java.util.Optional;

/** The event types a stop-event record can carry on the wire, each named by its wire string. */
public enum StopEventWireTypeEnum {
    ARS,
    ARR,
    DEP;

    /** Empty for a string that is not one of the types above. */
    public static Optional<StopEventWireTypeEnum> parse(String wireType) {
        return Arrays.stream(values()).filter(type -> type.name().equals(wireType)).findFirst();
    }
}
