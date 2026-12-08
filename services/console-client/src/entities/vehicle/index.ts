export { useVehicleStream } from "./api/use-vehicle-stream";
export { type HaltRing, OPEN_END_SECONDS } from "./model/halt-state";
export {
    selectArrivalsMs,
    selectHaltRings,
    selectLastLiveBatch,
    selectNewestEventSeconds,
    selectNewestIngestMs,
    selectSnapshotAtMs,
    selectTrails,
} from "./model/vehicle-selectors";
export { useVehicleStore, type VehicleStore } from "./model/vehicle-store";
export type { LiveReport, VehicleTrail } from "./model/vehicle-state";
