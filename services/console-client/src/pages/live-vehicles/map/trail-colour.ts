import { MODE_COLOURS } from "@/shared/config";

import { toLegendMode } from "./legend-mode";

/**
 * The colour of a trail by the mode of its vehicle: one colour per mode of the feed. The contract
 * leaves the mode an open set, so a mode this client has not seen is drawn in a neutral colour and
 * not dropped. The page has no other carrier of the mode, so colour is the only one.
 */
export const getTrailColour = (mode: string): [number, number, number] => {
    const [red, green, blue] = MODE_COLOURS[toLegendMode(mode)];
    return [red, green, blue];
};
