export { useVehicleStream } from "./api/use-vehicle-stream";
export type { HaltRing } from "./model/halt-state";
export {
    selectArrivalsMs,
    selectHaltRings,
    selectNewestEventSeconds,
    selectSnapshotAtMs,
    selectTrails,
} from "./model/vehicle-selectors";
export { useVehicleStore, type VehicleStore } from "./model/vehicle-store";
export type { VehicleTrail } from "./model/vehicle-state";
