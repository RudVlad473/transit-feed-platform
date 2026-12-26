/**
 * How the map draws the ring of a past halt along a trail: half the size of a live halt ring, so the two are told apart.
 * Its outline's colour is the mode's trail colour.
 */
export const PAST_HALT_STYLE = {
    /** As the live ring, it scales with the map up to a maximum and has no smallest size. */
    RADIUS_METERS: 4,
    RADIUS_MAX_PIXELS: 2.25,
    LINE_WIDTH_METERS: 1,
    LINE_WIDTH_MAX_PIXELS: 1,
    /** Out of 255, for a halt that just ended; an older one fades from there. */
    LINE_ALPHA: 153,
} as const;
