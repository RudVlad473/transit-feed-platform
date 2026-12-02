/**
 * The basemap style's layer types the page removes before MapLibre draws it. "symbol" is every text and icon
 * layer (street, place and water names, one-way arrows): with them the zoom dropped frames, and without them it
 * dropped about 40% fewer (deep zoom, 2026-11-30, 66 and 69 frames over 33 ms of about 500 against 42 and 72). An
 * empty list draws the full style. Which layers each type covers, what each removal measured and the questions
 * still open are in docs/engineering-practices/PERFORMANCE.md.
 */
export const BASEMAP = {
    DROPPED_LAYER_TYPES: ["symbol"] as readonly string[],
} as const;
