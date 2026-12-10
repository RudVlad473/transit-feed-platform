import { type Color } from "@deck.gl/core";
import { TripsLayer } from "@deck.gl/geo-layers";

import { type VehicleTrail } from "@/entities/vehicle";

import { TRAIL_STYLE } from "../config/trail-style";
import { getTrailColour } from "./trail-colour";

// Spread, because TripsLayer's props do not declare shadowEnabled: ADR 0010.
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
        getWidth: TRAIL_STYLE.WIDTH_METERS,
        widthMinPixels: TRAIL_STYLE.WIDTH_MIN_PIXELS,
        widthMaxPixels: TRAIL_STYLE.WIDTH_MAX_PIXELS,
        capRounded: true,
        jointRounded: true,
        trailLength: trailSeconds,
        currentTime: time,
        ...NO_SHADOW,
    });
