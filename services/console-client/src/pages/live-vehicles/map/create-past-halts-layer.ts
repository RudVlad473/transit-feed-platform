import { type Color } from "@deck.gl/core";
import { DataFilterExtension, type DataFilterExtensionProps } from "@deck.gl/extensions";
import { ScatterplotLayer } from "@deck.gl/layers";

import { type HaltRing } from "@/entities/vehicle";

import { HALT_STYLE } from "./halt-style";
import { PAST_HALT_STYLE } from "./past-halt-style";
import { getTrailColour } from "./trail-colour";

// Module-level, so their identity is stable between frames and deck.gl recomputes no attribute.
const FILTER = new DataFilterExtension({ filterSize: 1 });
// Opaque land colour, as the live ring's, so the trail does not show inside.
const FILL_COLOUR = [...HALT_STYLE.FILL_COLOUR] as [number, number, number];
const getColourOfRing = (ring: HaltRing): Color => {
    const [red, green, blue] = getTrailColour(ring.mode);

    return [red, green, blue, PAST_HALT_STYLE.LINE_ALPHA];
};
const getPositionOfRing = (ring: HaltRing) => ring.position as [number, number];
const getEndOfRing = (ring: HaltRing): number => ring.endSeconds;

/**
 * The rings of past halts, each fading with its age as the trail under it does and gone where the trail ends. The GPU
 * filters by the halt's end, so a frame changes two numbers and uploads nothing.
 */
export const createPastHaltsLayer = (rings: readonly HaltRing[], time: number, trailSeconds: number) =>
    new ScatterplotLayer<HaltRing, DataFilterExtensionProps<HaltRing>>({
        id: "past-halts",
        data: rings,
        getPosition: getPositionOfRing,
        filled: true,
        getFillColor: FILL_COLOUR,
        stroked: true,
        radiusUnits: "meters",
        getRadius: PAST_HALT_STYLE.RADIUS_METERS,
        radiusMaxPixels: PAST_HALT_STYLE.RADIUS_MAX_PIXELS,
        lineWidthUnits: "meters",
        getLineWidth: PAST_HALT_STYLE.LINE_WIDTH_METERS,
        lineWidthMaxPixels: PAST_HALT_STYLE.LINE_WIDTH_MAX_PIXELS,
        getLineColor: getColourOfRing,
        extensions: [FILTER],
        getFilterValue: getEndOfRing,
        filterRange: [time - trailSeconds, time],
        // Fully shown at the playhead, fainter towards the trail's end. deck.gl eases this fade, it is not linear.
        filterSoftRange: [time, time],
        // Only the strength fades: a ring that also shrank would end as a dot.
        filterTransformSize: false,
    });
