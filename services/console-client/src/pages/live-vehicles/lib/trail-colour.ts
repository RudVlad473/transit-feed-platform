import type { Color } from "@deck.gl/core";

import { TRAIL_STYLE } from "../config/trail-style";

/**
 * The colour of a trail by the mode of its vehicle: one colour per mode of the feed. The contract
 * leaves the mode an open set, so a mode this client has not seen is drawn in a neutral colour and
 * not dropped. The page has no other carrier of the mode, so colour is the only one.
 */
export const getTrailColour = (mode: string): Color => {
    const known = Object.hasOwn(TRAIL_STYLE.COLOURS, mode) ? TRAIL_STYLE.COLOURS[mode] : undefined;
    return [...(known ?? TRAIL_STYLE.COLOUR_UNKNOWN)];
};
