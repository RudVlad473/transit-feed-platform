package dev.transitfeed.console.adapter.outbound.stream.records;

/** A live position, sent as a {@code vehicle-position} event. */
public record PositionStreamItemRecord(VehiclePositionEventRecord event) implements StreamItem {}
