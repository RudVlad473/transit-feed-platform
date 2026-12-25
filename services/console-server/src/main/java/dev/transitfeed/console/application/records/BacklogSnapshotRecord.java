package dev.transitfeed.console.application.records;

import java.util.List;

/**
 * What the buffer holds for a viewer that attaches: the trails, the Vehicles then halted and the halts
 * that ended within the window before the newest Event time.
 */
public record BacklogSnapshotRecord(
        List<VehicleTrailRecord> trails, List<HaltChangeRecord> halts, List<EndedHaltRecord> endedHalts) {}
