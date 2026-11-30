/**
 * The map's first view: deck.gl's trips example (pitch 45, bearing 0, zoom 13) over Helsinki. The
 * example's centre is Manhattan; this is the same view over the centre of the city (spec values).
 */
export const VIEW = {
    longitude: 24.9384,
    latitude: 60.1699,
    zoom: 13,
    pitch: 45,
    bearing: 0,
} as const;

/**
 * The 3D buildings, drawn by deck.gl's MVTLayer from OpenFreeMap's own vector tiles with the trips
 * example's look (its buildings layer: fill 74, 80, 87, opacity 0.5, ambient 0.1, diffuse 0.6,
 * shininess 32, specular 60, 64, 70).
 */
export const BUILDINGS = {
    /** OpenFreeMap's TileJSON for the planet; the basemap style is a separate document (ADR 0011). */
    TILEJSON_URL: "https://tiles.openfreemap.org/planet",
    /**
     * Heights exist only in zoom 14 tiles: the zoom 13 tile holds one merged polygon with no
     * properties. With ZOOM_OFFSET 1 and a 512 px tile, a map at zoom 12.5 or above reads zoom 14
     * tiles, and MIN_ZOOM 14 keeps it from asking for the zoom 13 tile.
     */
    MIN_ZOOM: 14,
    ZOOM_OFFSET: 1,
    /**
     * The most tiles the layer keeps cached once they leave the view.
     * deck.gl's default cap is 5 times the tiles
     * selected when a tile is created: 0 below zoom 12.5 and about 20 at zoom 16, so a pan while
     * zoomed in drops the wide view's tiles and a zoom out asks for them again. deck.gl's tile
     * selection (_Tileset2D, 2026-11-29) picks 133 tiles at 1920x1080, pitch 45 and zoom 12.5, the
     * lowest zoom that has tiles; 200 is 1.5 times that, rounded up to a multiple of 50. At pitch 60 the
     * same view selects 328, which is more than the cap. The 36 tiles of the opening view held
     * 111 KB of decoded arrays each on average and 348 KB at most, so 200 tiles are 22 MB on average
     * and 70 MB at most in typed arrays alone (GPU buffers and polygon indices were not counted).
     */
    MAX_CACHED_TILES: 200,
    /**
     * The map zoom from which the 3D buildings are drawn. Below it they are hidden with `visible: false`, not
     * left out: deck.gl 9.4.2's TileLayer treats a view below `minZoom` as hidden and then destroys every
     * tile's sub-layers, so each zoom in across this level created the layers of every cached tile in one
     * frame (a 250 to 550 ms stall, 2026-11-30). A hidden layer keeps its buffers and costs nothing to show.
     */
    VISIBLE_FROM_ZOOM: 14,
    /**
     * The whole world, in degrees. Giving the layer an `extent` makes TileLayer skip its destroy-below-minZoom
     * branch (`!extent` in renderLayers); the tiles asked for are still limited by MIN_ZOOM, and every tile
     * of the world lies inside this box, so it excludes nothing.
     */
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

/** How the map draws a trail; the limits of what a trail holds are project.toml's [trail]. */
export const TRAIL_STYLE = {
    // The trips example's own values (its TripsLayer: widthMinPixels 2, opacity 0.3), not tuned here.
    WIDTH_PIXELS: 2,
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
