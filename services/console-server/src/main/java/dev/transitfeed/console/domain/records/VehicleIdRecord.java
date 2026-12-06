package dev.transitfeed.console.domain.records;

/** Identifies a Vehicle: its owning Operator and its number within that Operator, zero-padded as on the topic. */
public record VehicleIdRecord(String operatorId, String vehicleNumber) {}
