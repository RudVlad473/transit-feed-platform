import { type Color } from "@deck.gl/core";
import { DataFilterExtension, type DataFilterExtensionProps } from "@deck.gl/extensions";
import { ScatterplotLayer } from "@deck.gl/layers";

import { type HaltRing, OPEN_END_SECONDS } from "@/entities/vehicle";

import { HALT_STYLE } from "../config/halt-style";
import { getTrailColour } from "./trail-colour";

// Module-level, so their identity is stable between frames and deck.gl recomputes no attribute.
const FILTER = new DataFilterExtension({ filterSize: 2 });
const getColourOfRing = (ring: HaltRing): Color => getTrailColour(ring.mode);
const getPositionOfRing = (ring: HaltRing) => ring.position as [number, number];
const getSpanOfRing = (ring: HaltRing): [number, number] => [ring.startSeconds, ring.endSeconds];

/**
 * The rings of the vehicles halted at the playhead `time`. The GPU hides a ring that has started after it or
 * ended before it, so a frame changes only `filterRange`, not the data.
 */
export const createHaltsLayer = (rings: readonly HaltRing[], time: number) =>
    new ScatterplotLayer<HaltRing, DataFilterExtensionProps<HaltRing>>({
        id: "halts",
        data: rings,
        getPosition: getPositionOfRing,
        filled: false,
        stroked: true,
        radiusUnits: "pixels",
        getRadius: HALT_STYLE.RADIUS_PIXELS,
        lineWidthUnits: "pixels",
        getLineWidth: HALT_STYLE.LINE_WIDTH_PIXELS,
        getLineColor: getColourOfRing,
        extensions: [FILTER],
        getFilterValue: getSpanOfRing,
        filterRange: [
            [-OPEN_END_SECONDS, time],
            [time, OPEN_END_SECONDS],
        ],
    });
