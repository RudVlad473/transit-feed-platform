import { type Color } from "@deck.gl/core";
import { TripsLayer } from "@deck.gl/geo-layers";

import { type VehicleTrail } from "@/entities/vehicle";

import { TRAIL_STYLE } from "../config/trail-style";
import { getTrailColour } from "./trail-colour";

/*
 * The example sets shadowEnabled: false on its trails. deck.gl 9.4.2 reads that prop in its shadow
 * pass but does not declare it in TripsLayer's props, so a literal would not type-check; spreading
 * this object keeps the example's value without a cast.
 */
const NO_SHADOW = { shadowEnabled: false };

/** A trail's colour by the mode of its vehicle; a module-level function so its identity is stable between renders. */
const getColourOfTrail = (trail: VehicleTrail): Color => getTrailColour(trail.mode);

export const createTrailsLayer = (trails: readonly VehicleTrail[], time: number, trailSeconds: number) =>
    new TripsLayer<VehicleTrail>({
        id: "trails",
        data: trails,
        getPath: (trail) => trail.path as [number, number][],
        getTimestamps: (trail) => trail.eventSeconds as number[],
        getColor: getColourOfTrail,
        opacity: TRAIL_STYLE.OPACITY,
        widthMinPixels: TRAIL_STYLE.WIDTH_PIXELS,
        capRounded: true,
        jointRounded: true,
        trailLength: trailSeconds,
        currentTime: time,
        ...NO_SHADOW,
    });
