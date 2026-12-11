/** How the map draws a trail; the limits of what a trail holds are project.toml's [trail]. */
export const TRAIL_STYLE = {
    // The minimum width and the opacity are the trips example's own values, not tuned here.
    /** A trail grows with the map between the two pixel limits. */
    WIDTH_METERS: 1,
    WIDTH_MIN_PIXELS: 2,
    WIDTH_MAX_PIXELS: 3,
    OPACITY: 0.3,
    /**
     * One colour per mode of the feed. Bus and tram are the two colours of deck.gl's trips example
     * (`trailColor1`, `trailColor0`) as the user chose them on 2026-11-29; the three others were added
     * the same day after the user saw that a quarter of the feed was not buses. How they read on the
     * dark basemap was not seen.
     */
    COLOURS: {
        bus: [23, 184, 190],
        tram: [253, 128, 93],
        train: [178, 141, 255],
        metro: [255, 87, 170],
        ferry: [190, 214, 70],
    } as Readonly<Record<string, readonly [number, number, number]>>,
    /** A mode the client has not seen: the contract leaves the mode an open set, so it is drawn, not dropped. */
    COLOUR_UNKNOWN: [200, 200, 210] as readonly [number, number, number],
} as const;
