import { type Color } from "@deck.gl/core";
import { DataFilterExtension, type DataFilterExtensionProps } from "@deck.gl/extensions";
import { ScatterplotLayer } from "@deck.gl/layers";

import { type HaltRing, OPEN_END_SECONDS } from "@/entities/vehicle";

import { HALT_STYLE } from "../config/halt-style";
import { getTrailColour } from "./trail-colour";

// Module-level, so their identity is stable between frames and deck.gl recomputes no attribute.
const FILTER = new DataFilterExtension({ filterSize: 2 });
const FILL_COLOUR = [...HALT_STYLE.FILL_COLOUR] as [number, number, number];
const getColourOfRing = (ring: HaltRing): Color => {
    const [red, green, blue] = getTrailColour(ring.mode);

    return [red, green, blue, HALT_STYLE.LINE_ALPHA];
};
const getPositionOfRing = (ring: HaltRing) => ring.position as [number, number];
const getSpanOfRing = (ring: HaltRing): [number, number] => [ring.startSeconds, ring.endSeconds];

/**
 * The rings of the vehicles halted at the playhead `time`, fading in, and those still fading out. The GPU hides a
 * ring that has not started or has faded away, so a frame changes only the two filter ranges, not the data.
 */
export const createHaltsLayer = (rings: readonly HaltRing[], time: number) =>
    new ScatterplotLayer<HaltRing, DataFilterExtensionProps<HaltRing>>({
        id: "halts",
        data: rings,
        getPosition: getPositionOfRing,
        filled: true,
        getFillColor: FILL_COLOUR,
        stroked: true,
        radiusUnits: "meters",
        getRadius: HALT_STYLE.RADIUS_METERS,
        radiusMaxPixels: HALT_STYLE.RADIUS_MAX_PIXELS,
        lineWidthUnits: "meters",
        getLineWidth: HALT_STYLE.LINE_WIDTH_METERS,
        lineWidthMaxPixels: HALT_STYLE.LINE_WIDTH_MAX_PIXELS,
        getLineColor: getColourOfRing,
        extensions: [FILTER],
        getFilterValue: getSpanOfRing,
        filterRange: [
            [-OPEN_END_SECONDS, time],
            [time - HALT_STYLE.FADE_SECONDS, OPEN_END_SECONDS],
        ],
        // Between the two ranges deck.gl draws a ring smaller and fainter.
        filterSoftRange: [
            [-OPEN_END_SECONDS, time - HALT_STYLE.FADE_SECONDS],
            [time, OPEN_END_SECONDS],
        ],
    });
