import type { VehicleStore } from "./vehicle-store";

// Each returns what the store holds: zustand 5 loops on a selector that builds a new array or object.

export const selectTrails = (state: VehicleStore) => state.trails;

/** The newest event time of any vehicle, in seconds from the first report; null before one. */
export const selectNewestEventSeconds = (state: VehicleStore) => state.newestSeconds;

export const selectSnapshotAtMs = (state: VehicleStore) => state.snapshotAtMs;

export const selectReceivedAtMs = (state: VehicleStore) => state.receivedAtMs;

export const selectHaltRings = (state: VehicleStore) => state.haltRings;

export const selectPastHaltRings = (state: VehicleStore) => state.pastHaltRings;

export const selectNewestIngestMs = (state: VehicleStore) => state.newestIngestMs;

export const selectLastLiveBatch = (state: VehicleStore) => state.lastLiveBatch;
