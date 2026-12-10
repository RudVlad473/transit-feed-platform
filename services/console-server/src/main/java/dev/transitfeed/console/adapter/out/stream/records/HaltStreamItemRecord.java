package dev.transitfeed.console.adapter.out.stream.records;

/** A halt change, sent as a vehicle-halt event. */
public record HaltStreamItemRecord(VehicleHaltEventRecord event) implements StreamItem {}
