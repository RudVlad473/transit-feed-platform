/** The 3D buildings: MVTLayer over OpenFreeMap's vector tiles, with the look of the trips example's buildings layer. */
export const BUILDINGS = {
    /** OpenFreeMap's TileJSON for the planet; the basemap style is a separate document (ADR 0011). */
    TILEJSON_URL: "https://tiles.openfreemap.org/planet",
    /** Heights exist only in zoom 14 tiles: docs/engineering-practices/PERFORMANCE.md, "Building tiles". */
    MIN_ZOOM: 14,
    ZOOM_OFFSET: 1,
    /** The tile cache cap; its sizing is in docs/engineering-practices/PERFORMANCE.md, "Building tiles". */
    MAX_CACHED_TILES: 200,
    /** Below this zoom hide with `visible: false`, never leave out: PERFORMANCE.md, "Building tiles". */
    VISIBLE_FROM_ZOOM: 14,
    /** The whole world in degrees; removing it restores a stall: PERFORMANCE.md, "Building tiles". */
    EXTENT: [-180, -85.051129, 180, 85.051129],
    FILL_COLOUR: [74, 80, 87],
    OPACITY: 0.5,
    MATERIAL: {
        ambient: 0.1,
        diffuse: 0.6,
        shininess: 32,
        specularColor: [60, 64, 70],
    },
} as const;
