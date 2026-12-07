package dev.transitfeed.console.application;

import dev.transitfeed.console.application.records.TrailPointRecord;
import java.util.ArrayDeque;

/**
 * The kept points of one Vehicle, oldest first, with the Mode of its newest kept report and the newest
 * Ingest time of any of its reports.
 */
final class VehicleTrailBuffer {

    String mode;
    long ingestTimeMillis = Long.MIN_VALUE;
    final ArrayDeque<TrailPointRecord> points = new ArrayDeque<>();

    VehicleTrailBuffer(String mode) {
        this.mode = mode;
    }
}
