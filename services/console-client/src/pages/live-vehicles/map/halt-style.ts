/** How the map draws the ring of a halted vehicle; its outline's colour is the mode's trail colour. */
export const HALT_STYLE = {
    /**
     * The ring scales with the map and has no smallest size, so rings fade out of a zoomed-out view instead of
     * crowding it. Zoomed in, the radius and the outline stop at their maximums.
     */
    RADIUS_METERS: 8,
    RADIUS_MAX_PIXELS: 4.5,
    LINE_WIDTH_METERS: 2,
    LINE_WIDTH_MAX_PIXELS: 2,
    /** How long, in the playhead's seconds, a ring takes to grow in when its halt starts and to fade away when it ends. */
    FADE_SECONDS: 3,
    /** Out of 255: faded so the ring weighs no more than a trail. */
    LINE_ALPHA: 153,
    /** The basemap's land colour, opaque, so the trail's end does not show inside the ring. */
    FILL_COLOUR: [28, 28, 30],
} as const;
