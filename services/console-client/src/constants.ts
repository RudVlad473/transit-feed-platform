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
  /**
   * The most a report's Event time may be after its Ingest time before it is capped there, so one
   * vehicle with a fast clock cannot move the shared playhead and stop every other trail.
   * Evidence for the size: in three 400-message windows the largest lead was 434, 154 and 204 ms.
   * A tunable chosen from three windows, not from the population.
   */
  MAX_EVENT_AHEAD_SECONDS: 5,
} as const;

// Redraw the playhead about 30 times a second; the trails fade smoothly and the page stays light.
export const FRAME_MS = 33;
