package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.TrailPointRecord;
import java.util.ArrayDeque;

/** The kept points of one Vehicle, oldest first, with the Mode of its newest kept report. */
final class VehicleTrailBuffer {

    String mode;
    final ArrayDeque<TrailPointRecord> points = new ArrayDeque<>();

    VehicleTrailBuffer(String mode) {
        this.mode = mode;
    }
}
