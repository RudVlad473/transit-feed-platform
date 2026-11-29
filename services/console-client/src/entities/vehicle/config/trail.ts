/** The limits of a vehicle's trail, held by the store that keeps the points. How a trail is drawn is the map widget's. */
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
   * to join them. A guess from one sample: in the same window 11 reports moved over 100 m, one kind
   * a GPS glitch of 150 to 343 m in about 1 s with a reported 15 to 21 m/s; the fastest speed in a
   * 3,000-report sample was 41.4 m/s.
   */
  MAX_SPEED_MS: 60,
} as const;
