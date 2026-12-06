package dev.transitfeed.console.adapter.in.web.records;

/** A live position, sent as a {@code vehicle-position} event. */
public record PositionStreamItemRecord(VehiclePositionEventRecord event) implements StreamItem {}
