package dev.transitfeed.console.adapter.in.web.records;

import dev.transitfeed.console.application.records.VehicleTrailRecord;
import java.util.List;

/** The snapshot a connection opens with, sent as one {@code vehicle-backlog} event. */
public record BacklogStreamItemRecord(List<VehicleTrailRecord> snapshot) implements StreamItem {}
