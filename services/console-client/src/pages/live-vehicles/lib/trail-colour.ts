import type { Color } from "@deck.gl/core";
import { TRAIL_STYLE } from "../config/map";

/**
 * The colour of a trail by the mode of its vehicle: a bus is one colour, every other mode another.
 * The contract leaves the mode an open set, so a mode this client has not seen is drawn in the
 * default colour and not dropped. Colour is never the only carrier of the mode: the vehicle table
 * lists it.
 */
export function trailColour(mode: string): Color {
    return mode === "bus" ? [...TRAIL_STYLE.COLOUR_BUS] : [...TRAIL_STYLE.COLOUR_OTHER];
}
