package dev.transitfeed.console.adapter.outbound.stream.records;

import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;

/** The snapshot a connection opens with, sent as one {@code vehicle-backlog} event. */
public record BacklogStreamItemRecord(List<VehicleTrailRecord> snapshot, List<HaltChangeRecord> halts)
        implements StreamItem {}
