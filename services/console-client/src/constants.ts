/** The console's trail tunables, shared by the store that holds the trails and the map that draws them. */
export const TRAIL = {
  /** How far behind a vehicle's newest report its trail reaches. */
  SECONDS: 120,
  /** The most points one trail holds, whatever the report rate. */
  MAX_POINTS: 120,
  // The trips example draws its trails 2 px wide at opacity 0.3, which is faint against this busy
  // basemap with its 3D buildings (seen in a screenshot at zoom 14), so the trails are wider and denser.
  WIDTH_PIXELS: 3,
  OPACITY: 0.6,
  /** The first trail colour of deck.gl's trips example; how it reads on the dark basemap was not seen. */
  COLOUR: [253, 128, 93],
  /**
   * The most a report's Event time may be after its Ingest time before it is capped there, so one
   * vehicle with a fast clock cannot move the shared playhead and stop every other trail.
   * Evidence for the size: in three 400-message windows the largest lead was 434, 154 and 204 ms.
   * A tunable chosen from three windows, not from the population.
   */
  MAX_EVENT_AHEAD_SECONDS: 5,
} as const;

/** The moving vehicle's dot. A light dot for the dark basemap; how it reads was not seen. */
export const VEHICLE = {
  COLOUR: [240, 240, 240],
  RADIUS_PIXELS: 6,
} as const;

/**
 * The palette the OpenFreeMap liberty style is restyled to, in the client (ADR 0011, UAT test 1).
 * A first palette modelled on deck.gl's trips example (its building colour is rgb 74, 80, 87, which
 * BUILDING matches), chosen without seeing the page, to be tuned by the second look. A tunable: the
 * tests assert luminance bands, not these values.
 */
export const BASEMAP = {
  /** The map's background. */
  GROUND: "#14161a",
  /** Land use and any colour no other rule names. */
  LAND: "#1a1d22",
  WATER: "#0a0f18",
  /** Parks and land cover. */
  GREEN: "#17211b",
  /** Buildings and the 3D extrusion: grey, lighter than the ground. */
  BUILDING: "#4a5057",
  ROAD: "#30343a",
  ROAD_CASING: "#1f2227",
  /** Boundaries, rail and any other line. */
  LINE: "#3d424a",
  /** The text of every label. */
  TEXT: "#9aa0a8",
  /** The halo round a label's text. */
  TEXT_HALO: "#0f1114",
  /** The most light the natural-earth raster may return. */
  RASTER_BRIGHTNESS_MAX: 0.2,
  /** Fully desaturated, so the raster is grey on the dark ground. */
  RASTER_SATURATION: -1,
} as const;

// Redraw the playhead about 30 times a second; the trails fade smoothly and the page stays light.
export const FRAME_MS = 33;
