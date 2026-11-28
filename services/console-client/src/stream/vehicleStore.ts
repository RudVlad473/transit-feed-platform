import { TRAIL } from "../constants";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";
import { metresBetween } from "../equirectangular";

export interface TrailOptions {
  readonly trailSeconds?: number;
  readonly maxPoints?: number;
}

/**
 * The recent positions of one vehicle, for deck.gl's TripsLayer. `eventSeconds` holds the Event
 * time of each point in seconds from the first report the store saw, because the layer keeps them
 * as 32-bit floats and an epoch time would lose precision. The Event time is capped at the
 * report's Ingest time plus TRAIL.MAX_EVENT_AHEAD_SECONDS. A vehicle has one trail item per
 * unbroken run of points, because a gap or a jump between two points breaks the trail.
 */
export interface VehicleTrail {
  readonly key: string;
  readonly path: readonly (readonly [number, number])[];
  readonly eventSeconds: readonly number[];
}

interface Points {
  readonly path: [number, number][];
  readonly eventSeconds: number[];
  /** Per point: joined to the previous point, aligned with `path`. False for a first point and a break. */
  readonly joinedToPrevious: boolean[];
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
    this.trailSeconds = options.trailSeconds ?? TRAIL.SECONDS;
    this.maxPoints = options.maxPoints ?? TRAIL.MAX_POINTS;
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

  /** Adds the report's point to the vehicle's trail; true when it is not the first and did not join. */
  private extendTrail(key: string, message: VehiclePositionEvent): boolean {
    const eventMs = Date.parse(message.event_time);
    const ingestMs = Date.parse(message.ingest_time);
    // The platform's clock is the one to trust, so an Event time more than the allowed lead past
    // its Ingest time is placed at that limit instead.
    const placedMs = Math.min(eventMs, ingestMs + TRAIL.MAX_EVENT_AHEAD_SECONDS * 1000);
    // A time that does not parse is NaN, and the smaller of a number and NaN is NaN; as the origin
    // it would keep every later value of event seconds and the playhead at NaN for the rest of the
    // session, so such a report is skipped.
    if (!Number.isFinite(placedMs)) {
      return false;
    }
    this.firstEventMs ??= placedMs;
    const seconds = (placedMs - this.firstEventMs) / 1000;
    this.newestSeconds = Math.max(this.newestSeconds ?? seconds, seconds);

    let trail = this.points.get(key);
    if (trail === undefined) {
      trail = { path: [], eventSeconds: [], joinedToPrevious: [] };
      this.points.set(key, trail);
    }
    const point: [number, number] = [message.longitude, message.latitude];
    if (trail.eventSeconds.at(-1) === seconds) {
      trail.path[trail.path.length - 1] = point;
      return false;
    }
    const last = trail.path.at(-1);
    const lastSeconds = trail.eventSeconds.at(-1);
    let joined = false;
    if (last !== undefined && lastSeconds !== undefined) {
      const elapsed = seconds - lastSeconds;
      // By multiplication, so an elapsed time of zero cannot divide.
      joined =
        elapsed > 0 &&
        elapsed <= TRAIL.MAX_GAP_SECONDS &&
        metresBetween(last, point) <= TRAIL.MAX_SPEED_MS * elapsed;
    }
    trail.path.push(point);
    trail.eventSeconds.push(seconds);
    trail.joinedToPrevious.push(joined);

    const cutoff = seconds - this.trailSeconds;
    let drop = Math.max(0, trail.eventSeconds.length - this.maxPoints);
    while (drop < trail.eventSeconds.length && (trail.eventSeconds[drop] ?? seconds) < cutoff) {
      drop += 1;
    }
    trail.path.splice(0, drop);
    trail.eventSeconds.splice(0, drop);
    trail.joinedToPrevious.splice(0, drop);
    return last !== undefined && !joined;
  }

  /** The held messages ordered by key, as a new array on every call. */
  snapshot(): readonly VehiclePositionEvent[] {
    return [...this.latest.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, message]) => message);
  }

  /**
   * One trail per unbroken run of two or more points of each vehicle, ordered by key and then by
   * time, as new arrays. A point that is not joined to the previous one starts a new run.
   */
  trails(): readonly VehicleTrail[] {
    const trails: VehicleTrail[] = [];
    const entries = [...this.points.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [key, trail] of entries) {
      let start = 0;
      for (let end = 1; end <= trail.path.length; end += 1) {
        if (end < trail.path.length && trail.joinedToPrevious[end] === true) {
          continue;
        }
        if (end - start >= 2) {
          trails.push({
            key,
            path: trail.path
              .slice(start, end)
              .map(([longitude, latitude]) => [longitude, latitude] as const),
            eventSeconds: trail.eventSeconds.slice(start, end),
          });
        }
        start = end;
      }
    }
    return trails;
  }

  /**
   * Removes every vehicle whose newest report's Ingest time is more than `trailSeconds` behind the
   * newest Ingest time of any vehicle in the store. Silent is measured by Ingest time, the
   * platform's clock (the glossary's Vehicle age), against the stream's own newest Ingest time and
   * not the browser's clock; so a dead stream, whose newest Ingest time stops advancing, evicts
   * nothing and keeps its last picture. This bounds memory; it is not SERVE-08's 30 s display rule.
   * A vehicle whose Ingest time does not parse cannot be measured and is kept.
   */
  evictSilent(): void {
    const ingestMs = new Map<string, number>();
    for (const [key, message] of this.latest) {
      ingestMs.set(key, Date.parse(message.ingest_time));
    }
    // A NaN would poison the maximum and stop every eviction, so only finite times count.
    const finite = [...ingestMs.values()].filter(Number.isFinite);
    if (finite.length === 0) {
      return;
    }
    const newest = Math.max(...finite);
    for (const [key, ms] of ingestMs) {
      if (Number.isFinite(ms) && newest - ms > this.trailSeconds * 1000) {
        this.forget(key);
      }
    }
  }

  /** Removes everything held for one vehicle. */
  private forget(key: string): void {
    this.latest.delete(key);
    this.points.delete(key);
  }

  /** The newest event time of any vehicle, in seconds from the first report; null before one. */
  newestEventSeconds(): number | null {
    return this.newestSeconds;
  }
}
