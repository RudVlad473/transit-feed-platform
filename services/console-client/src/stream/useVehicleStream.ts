import { useEffect, useMemo, useState } from "react";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";
import { type VehicleMotion, type VehicleTrail, VehicleStore } from "./vehicleStore";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const EVENT_NAME = "vehicle-position";
const TICK_MS = 1000;

/**
 * What the page shows at one tick. `newestEventSeconds` is the newest event time on the trails'
 * timeline and `takenAtMs` the wall-clock time of the tick, so the map can carry the playhead
 * forward between ticks.
 */
export interface LiveSnapshot {
  readonly vehicles: readonly VehiclePositionEvent[];
  readonly trails: readonly VehicleTrail[];
  readonly newestEventSeconds: number | null;
  readonly takenAtMs: number;
}

/**
 * The snapshot plus the store's live per-vehicle motion map. The map holds a new fix as soon as its
 * message arrives, before the next one-second tick, so the dots can be drawn from it every frame
 * without a React render; the snapshot's other fields change once a second.
 */
export interface LiveStream extends LiveSnapshot {
  readonly motion: ReadonlyMap<string, VehicleMotion>;
}

const EMPTY: LiveSnapshot = { vehicles: [], trails: [], newestEventSeconds: null, takenAtMs: 0 };

/**
 * The vehicles pushed by console-server. The store is updated per message, React is told once a
 * second and only when something changed, so a render per message is avoided.
 */
export function useVehicleStream(): LiveStream {
  const [snapshot, setSnapshot] = useState<LiveSnapshot>(EMPTY);
  const [store] = useState(() => new VehicleStore());

  useEffect(() => {
    let changed = false;
    const source = new EventSource(STREAM_PATH);

    source.addEventListener(EVENT_NAME, (event) => {
      const data: unknown = event instanceof MessageEvent ? event.data : undefined;
      if (typeof data !== "string") {
        console.warn(`${EVENT_NAME} rejected: event carried no text data`);
        return;
      }
      let message: VehiclePositionEvent;
      try {
        // The type is generated from the schema; console-server is the party that validates.
        message = JSON.parse(data) as VehiclePositionEvent;
      } catch (error) {
        if (error instanceof SyntaxError) {
          console.warn(`${EVENT_NAME} rejected: message is not valid JSON: ${error.message}`);
          return;
        }
        throw error;
      }
      store.apply(message);
      changed = true;
    });

    const tick = setInterval(() => {
      if (changed) {
        changed = false;
        store.evictSilent();
        setSnapshot({
          vehicles: store.snapshot(),
          trails: store.trails(),
          newestEventSeconds: store.newestEventSeconds(),
          takenAtMs: Date.now(),
        });
      }
    }, TICK_MS);

    return () => {
      clearInterval(tick);
      source.close();
    };
  }, [store]);

  return useMemo(() => ({ ...snapshot, motion: store.motion() }), [snapshot, store]);
}
