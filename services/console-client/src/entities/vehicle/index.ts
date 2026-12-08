export { useVehicleStream } from "./api/use-vehicle-stream";
export { type HaltRing, OPEN_END_SECONDS } from "./model/halt-state";
export {
    selectArrivalsMs,
    selectHaltRings,
    selectNewestEventSeconds,
    selectNewestIngestMs,
    selectSnapshotAtMs,
    selectTrails,
} from "./model/vehicle-selectors";
export { useVehicleStore, type VehicleStore } from "./model/vehicle-store";
export type { VehicleTrail } from "./model/vehicle-state";
