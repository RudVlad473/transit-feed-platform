/**
 * How the map draws the ring of a past halt along a trail: smaller and thinner than a live halt ring, so the two are
 * told apart. Its outline's colour is the mode's trail colour.
 */
export const PAST_HALT_STYLE = {
    /** As the live ring, it scales with the map up to a maximum and has no smallest size. */
    RADIUS_METERS: 4,
    /* A cap of 2.25 px with a 1 px outline could hardly be seen on a trail over the real fleet. */
    RADIUS_MAX_PIXELS: 2.75,
    LINE_WIDTH_METERS: 1.5,
    LINE_WIDTH_MAX_PIXELS: 1.5,
    /** Out of 255, for a halt that just ended; an older one fades from there. */
    LINE_ALPHA: 153,
} as const;
