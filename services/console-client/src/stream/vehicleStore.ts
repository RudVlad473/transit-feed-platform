import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";

/** How far behind a vehicle's newest report its trail reaches. */
export const TRAIL_SECONDS = 120;
/** The most points one trail holds, whatever the report rate. */
export const TRAIL_MAX_POINTS = 120;

export interface TrailOptions {
  readonly trailSeconds?: number;
  readonly maxPoints?: number;
}

/**
 * The recent positions of one vehicle, for deck.gl's TripsLayer. Timestamps are seconds from the
 * first report the store saw, because the layer keeps them as 32-bit floats and an epoch time
 * would lose precision.
 */
export interface VehicleTrail {
  readonly key: string;
  readonly path: readonly (readonly [number, number])[];
  readonly timestamps: readonly number[];
}

interface Points {
  readonly path: [number, number][];
  readonly timestamps: number[];
}

function keyOf(message: VehiclePositionEvent): string {
  return `${message.operator_id}/${message.vehicle_number}`;
}

/** The latest message of each vehicle, keyed by operator_id/vehicle_number, and its recent trail. */
export class VehicleStore {
  private readonly latest = new Map<string, VehiclePositionEvent>();
  private readonly points = new Map<string, Points>();
  private readonly trailSeconds: number;
  private readonly maxPoints: number;
  private firstEventMs: number | null = null;
  private newestSeconds: number | null = null;

  constructor(options: TrailOptions = {}) {
    this.trailSeconds = options.trailSeconds ?? TRAIL_SECONDS;
    this.maxPoints = options.maxPoints ?? TRAIL_MAX_POINTS;
  }

  /** A message older by event time than the one held is ignored; an equal one replaces it. */
  apply(message: VehiclePositionEvent): void {
    const key = keyOf(message);
    const held = this.latest.get(key);
    if (held !== undefined && Date.parse(message.event_time) < Date.parse(held.event_time)) {
      return;
    }
    this.latest.set(key, message);
    this.extendTrail(key, message);
  }

  private extendTrail(key: string, message: VehiclePositionEvent): void {
    const eventMs = Date.parse(message.event_time);
    // An event time that does not parse is NaN, and as the origin it would keep every later
    // timestamp and the playhead at NaN for the rest of the session.
    if (!Number.isFinite(eventMs)) {
      return;
    }
    this.firstEventMs ??= eventMs;
    const seconds = (eventMs - this.firstEventMs) / 1000;
    this.newestSeconds = Math.max(this.newestSeconds ?? seconds, seconds);

    let trail = this.points.get(key);
    if (trail === undefined) {
      trail = { path: [], timestamps: [] };
      this.points.set(key, trail);
    }
    const point: [number, number] = [message.longitude, message.latitude];
    if (trail.timestamps.at(-1) === seconds) {
      trail.path[trail.path.length - 1] = point;
      return;
    }
    trail.path.push(point);
    trail.timestamps.push(seconds);

    const cutoff = seconds - this.trailSeconds;
    let drop = Math.max(0, trail.timestamps.length - this.maxPoints);
    while (drop < trail.timestamps.length && (trail.timestamps[drop] ?? seconds) < cutoff) {
      drop += 1;
    }
    trail.path.splice(0, drop);
    trail.timestamps.splice(0, drop);
  }

  /** The held messages ordered by key, as a new array on every call. */
  snapshot(): readonly VehiclePositionEvent[] {
    return [...this.latest.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, message]) => message);
  }

  /** The trails of the vehicles with two or more points, ordered by key, as new arrays. */
  trails(): readonly VehicleTrail[] {
    return [...this.points.entries()]
      .filter(([, trail]) => trail.path.length >= 2)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, trail]) => ({
        key,
        path: trail.path.map(([longitude, latitude]) => [longitude, latitude] as const),
        timestamps: [...trail.timestamps],
      }));
  }

  /** The newest event time of any vehicle, in seconds from the first report; null before one. */
  newestEventSeconds(): number | null {
    return this.newestSeconds;
  }
}
