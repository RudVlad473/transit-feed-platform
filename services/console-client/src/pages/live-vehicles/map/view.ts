/** The first view of deck.gl's trips example, centred on Helsinki instead of its Manhattan (spec values). */
export const VIEW = {
    longitude: 24.9384,
    latitude: 60.1699,
    zoom: 13,
    pitch: 45,
    bearing: 0,
} as const;

/** How long the camera takes between the tilted and the flat view. */
export const VIEW_CHANGE_MS = 400;
