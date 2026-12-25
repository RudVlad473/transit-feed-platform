package dev.transitfeed.console.application.records;

import java.time.Instant;
import java.util.List;

/** The picture at one past moment. */
public record HistoryMomentRecord(
        Instant at,
        List<VehicleTrailRecord> vehicles,
        List<HaltChangeRecord> halts,
        List<EndedHaltRecord> endedHalts) {}
