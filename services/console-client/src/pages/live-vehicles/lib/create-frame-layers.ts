import { type LiveSnapshot } from "@/entities/vehicle";

import { createBuildingsLayer } from "./create-buildings-layer";
import { createGroundLayer } from "./create-ground-layer";
import { createTrailsLayer } from "./create-trails-layer";

/** The layers at the playhead `time`: the ground, the trails, then the buildings, as in deck.gl's trips example. */
export const createFrameLayers = (live: LiveSnapshot, time: number, trailSeconds: number, zoom: number) => [
    createGroundLayer(),
    createTrailsLayer(live.trails, time, trailSeconds),
    createBuildingsLayer(zoom),
];
