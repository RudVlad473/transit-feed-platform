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
 * Where the trails' playhead stands against the data: the newest report time minus DELAY_SECONDS,
 * so TripsLayer only interpolates between two reports that have arrived and nothing is
 * extrapolated. The user chose 3 s on 2026-11-29. Evidence for the size, from one sample and not
 * the population: in a 26 s window of the live stream (387 vehicles, 13,983 reports) the gap
 * between two reports of one vehicle had median 0.97 s, p90 1.07 s, p99 1.17 s and maximum 11.89 s,
 * and the page takes a snapshot once a second, so 3 s covers the p99 gap and the cadence with a
 * second to spare.
 */
export const PLAYHEAD = {
  DELAY_SECONDS: 3,
} as const;

/** The console's trail tunables, shared by the store that holds the trails and the map that draws them. */
export const TRAIL = {
  /**
   * How far behind a vehicle's newest report its trail reaches: 180 s in real time, the user's
   * decision of 2026-11-29. The trips example's own 180 is in its playback units, not seconds.
   */
  SECONDS: 180,
  /**
   * The most points one trail holds, whatever the report rate: a memory bound, not a time rule.
   * Sized from the same sample (13,983 reports / 387 vehicles / 26 s is 1.39 reports per vehicle
   * per second), so 180 s holds about 250 points and a bound of 120 would cut it at 86 s.
   */
  MAX_POINTS: 300,
  // The trips example's own values (its TripsLayer: widthMinPixels 2, opacity 0.3), not tuned here.
  WIDTH_PIXELS: 2,
  OPACITY: 0.3,
  /**
   * The trail colour of a bus: `trailColor1` of deck.gl's trips example, the user's Q1 mapping of
   * 2026-11-29. How it reads on the dark basemap was not seen.
   */
  COLOUR_BUS: [23, 184, 190],
  /**
   * The trail colour of tram, metro, train, ferry and any mode not seen yet: `trailColor0` of the
   * trips example, the user's Q1 mapping of 2026-11-29.
   */
  COLOUR_OTHER: [253, 128, 93],
  /**
   * The most a report's Event time may be after its Ingest time before it is capped there, so one
   * vehicle with a fast clock cannot move the shared playhead and stop every other trail.
   * Evidence for the size: in three 400-message windows the largest lead was 434, 154 and 204 ms.
   * A tunable chosen from three windows, not from the population.
   */
  MAX_EVENT_AHEAD_SECONDS: 5,
  /**
   * The longest time between two consecutive points that a trail still joins; a longer gap starts a
   * new trail at the later point. A guess from one sample: a 60 s window of the live stream (388
   * vehicles, 32,318 reports, median gap 1.0 s) held a vehicle silent for 39 s that reappeared 452 m
   * away at about 12 m/s.
   */
  MAX_GAP_SECONDS: 10,
  /**
   * The highest speed, in m/s, that the move between two consecutive points may imply for a trail
   * to join them, and the highest reported speed a dot is extrapolated from. A guess from one
   * sample: in the same window 11 reports moved over 100 m, one kind a GPS glitch of 150 to 343 m in
   * about 1 s with a reported 15 to 21 m/s; the fastest speed in a 3,000-report sample was 41.4 m/s.
   */
  MAX_SPEED_MS: 60,
} as const;

/**
 * When a vehicle counts as stopped: its speed_ms under BELOW_SPEED_MS for FOR_SECONDS of Event
 * time (the user's decision B). Evidence: 27% of the reports in a 60 s sample of the live stream
 * had a speed under 0.5; in a 3,000-report sample 787 had exactly 0 and 15 had none.
 */
export const STOPPED = {
  BELOW_SPEED_MS: 0.5,
  FOR_SECONDS: 10,
  /** The grey fill of a stopped dot; the look was not seen and is for the second look to tune. */
  COLOUR: [120, 120, 120],
  RING_COLOUR: [240, 240, 240],
  RING_WIDTH_PIXELS: 2,
} as const;

/**
 * How a dot is drawn between reports. Evidence: in a 26 s window of the live stream (387 vehicles,
 * 13,983 reports) the gap between two reports of one vehicle had median 0.97 s, p90 1.07 s, p99
 * 1.17 s and maximum 11.89 s, so 1.5 s covers a normal gap and a silent vehicle stops after 1.5 s;
 * the ease is shorter than the 1 s gap so a blend ends before the next report. Both are guesses to
 * be tuned by the second look, and the report cadence at the browser was not measured.
 */
export const MOTION = {
  /** The longest a dot is extrapolated past its vehicle's last report. */
  MAX_EXTRAPOLATION_MS: 1500,
  /** The time over which a dot settles from its old track onto the new report's track. */
  EASE_MS: 400,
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
