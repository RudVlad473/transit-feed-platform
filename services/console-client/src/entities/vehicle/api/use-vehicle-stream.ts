import { useEffect } from "react";
import { useStore } from "zustand";

import { type LiveSnapshot, vehicleStore } from "../model/vehicle-store";
import { createVehicleStream } from "./create-vehicle-stream";

/**
 * The vehicles pushed by console-server, streamed while the caller is mounted. The store is
 * module-level and each caller opens its own stream into it, so the hook has one caller, the live
 * page.
 */
export const useVehicleStream = (): LiveSnapshot => {
    useEffect(() => createVehicleStream(vehicleStore), []);

    return useStore(vehicleStore, (state) => state.live);
};
