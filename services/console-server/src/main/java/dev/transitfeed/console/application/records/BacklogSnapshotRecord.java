package dev.transitfeed.console.application.records;

import java.util.List;

/** What an attaching viewer is given; ended halts reach back one window before the newest Event time. */
public record BacklogSnapshotRecord(
        List<VehicleTrailRecord> trails, List<HaltChangeRecord> halts, List<EndedHaltRecord> endedHalts) {}
