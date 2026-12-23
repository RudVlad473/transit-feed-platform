package dev.transitfeed.console.application.records;

import java.time.Instant;
import java.util.List;

/** The picture at one past moment: the trails, the Vehicles then halted and the halts just ended. */
public record HistoryMomentRecord(
        Instant at,
        List<VehicleTrailRecord> vehicles,
        List<HaltChangeRecord> halts,
        List<EndedHaltRecord> endedHalts) {}
