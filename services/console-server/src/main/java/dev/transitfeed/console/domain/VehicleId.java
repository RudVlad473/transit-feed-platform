package dev.transitfeed.console.domain;

/** Identifies a Vehicle: its owning Operator and its number within that Operator, zero-padded as on the topic. */
public record VehicleId(String operatorId, String vehicleNumber) {}
