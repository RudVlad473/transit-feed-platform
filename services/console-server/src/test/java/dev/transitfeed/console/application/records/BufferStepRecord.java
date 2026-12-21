package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.VehicleIdRecord;

/** One report relative to the one before it: how far the clock moves, and its Stage age at ingest receipt (Ingest time minus Event time). */
public record BufferStepRecord(VehicleIdRecord vehicleId, int advanceSeconds, int stageAgeSeconds) {}
