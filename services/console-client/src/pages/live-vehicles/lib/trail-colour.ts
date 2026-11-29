import type { Color } from "@deck.gl/core";

import { TRAIL_STYLE } from "../config/map";

/**
 * The colour of a trail by the mode of its vehicle: a bus is one colour, every other mode another.
 * The contract leaves the mode an open set, so a mode this client has not seen is drawn in the
 * default colour and not dropped. The page has no other carrier of the mode, so colour is the only
 * one.
 */
export const trailColour = (mode: string): Color =>
    mode === "bus" ? [...TRAIL_STYLE.COLOUR_BUS] : [...TRAIL_STYLE.COLOUR_OTHER];
