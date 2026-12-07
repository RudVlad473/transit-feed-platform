export { useVehicleStream } from "./api/use-vehicle-stream";
export {
    selectArrivalsMs,
    selectNewestEventSeconds,
    selectSnapshotAtMs,
    selectTrails,
} from "./model/vehicle-selectors";
export { useVehicleStore, type VehicleStore } from "./model/vehicle-store";
export type { VehicleTrail } from "./model/vehicle-state";
