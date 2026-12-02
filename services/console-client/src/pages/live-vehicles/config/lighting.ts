/**
 * The lights of deck.gl's trips example (its LightingEffect): a white ambient light of intensity 1.0
 * and a white point light of intensity 2.0, 8000 m up. The example puts the point light at
 * [-74.05, 40.7, 8000] for a view centred on [-74, 40.72], which is 0.05 degree west and 0.02
 * degree south of the centre; the offsets are kept and the light is placed from VIEW, so it moves
 * with the view centre.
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
