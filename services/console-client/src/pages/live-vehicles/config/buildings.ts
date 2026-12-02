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
