package dev.transitfeed.console.adapter.out.stream.records;

/** A live position, sent as a {@code vehicle-position} event. */
public record PositionStreamItemRecord(VehiclePositionEventRecord event) implements StreamItem {}
