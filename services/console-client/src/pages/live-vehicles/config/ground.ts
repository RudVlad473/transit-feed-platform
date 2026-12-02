/**
 * The example's `ground` layer: a 0.02 degree square whose north-east corner is the view centre
 * (the example's polygon is [-74.0, 40.7], [-74.02, 40.7], [-74.02, 40.72], [-74.0, 40.72] for the
 * centre [-74, 40.72]), filled fully transparent. The example keeps it for its shadow effects and so
 * does this page: it draws nothing visible.
 */
export const GROUND = {
    SIZE_DEGREES: 0.02,
    FILL_COLOUR: [0, 0, 0, 0],
} as const;
