/**
 * The lights of deck.gl's trips example (its LightingEffect).
 *
 * The point light keeps the example's offset from its view centre and is placed from VIEW, so it
 * moves with the view centre.
 */
export const LIGHTING = {
    AMBIENT: { COLOUR: [255, 255, 255], INTENSITY: 1.0 },
    POINT: {
        COLOUR: [255, 255, 255],
        INTENSITY: 2.0,
        HEIGHT_METRES: 8000,
        /** The example's -74.05 against its centre -74. */
        LONGITUDE_OFFSET: -0.05,
        /** The example's 40.7 against its centre 40.72. */
        LATITUDE_OFFSET: -0.02,
    },
} as const;
