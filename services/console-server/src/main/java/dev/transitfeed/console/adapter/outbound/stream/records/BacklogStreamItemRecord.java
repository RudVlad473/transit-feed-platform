package dev.transitfeed.console.adapter.outbound.stream.records;

import dev.transitfeed.console.application.records.BacklogSnapshotRecord;

/** The snapshot a connection opens with, sent as one {@code vehicle-backlog} event. */
public record BacklogStreamItemRecord(BacklogSnapshotRecord snapshot) implements StreamItem {}
