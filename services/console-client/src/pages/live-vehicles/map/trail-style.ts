/** How the map draws a trail; the limits of what a trail holds are project.toml's [trail]. */
export const TRAIL_STYLE = {
    // The minimum width and the opacity are the trips example's own values, not tuned here.
    /** A trail grows with the map between the two pixel limits. */
    WIDTH_METERS: 1,
    WIDTH_MIN_PIXELS: 2,
    WIDTH_MAX_PIXELS: 3,
    OPACITY: 0.3,
} as const;
