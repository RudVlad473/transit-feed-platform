import { type HaltRing, type VehicleTrail } from "@/entities/vehicle";

import { createBuildingsLayer } from "./create-buildings-layer";
import { createGroundLayer } from "./create-ground-layer";
import { createHaltsLayer } from "./create-halts-layer";
import { createPastHaltsLayer } from "./create-past-halts-layer";
import { createTrailsLayer } from "./create-trails-layer";

/** The layers at the playhead `time`: deck.gl's trips example, with the halt rings above the trails. */
export const createFrameLayers = (
    trails: readonly VehicleTrail[],
    haltRings: readonly HaltRing[],
    pastHaltRings: readonly HaltRing[],
    time: number,
    trailSeconds: number,
    zoom: number,
    isFlat = false,
) => [
    createGroundLayer(),
    createTrailsLayer(trails, time, trailSeconds),
    createPastHaltsLayer(pastHaltRings, time, trailSeconds),
    createHaltsLayer(haltRings, time),
    createBuildingsLayer(zoom, isFlat),
];
