import { useEffect, useState } from "react";
import { createStore, useStore } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";

import { type VehicleTrail, VehicleStore } from "../model/vehicle-store";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const EVENT_NAME = "vehicle-position";
const TICK_MS = 1000;

/**
 * What the page shows at one tick, once a second and only when something changed.
 * `newestEventSeconds` is the newest event time on the trails' timeline and `takenAtMs` the
 * wall-clock time of the tick, so the map can carry the playhead forward between ticks.
 */
export type LiveSnapshot = {
    readonly vehicles: readonly VehiclePositionEvent[];
    readonly trails: readonly VehicleTrail[];
    readonly newestEventSeconds: number | null;
    readonly takenAtMs: number;
};

const EMPTY: LiveSnapshot = { vehicles: [], trails: [], newestEventSeconds: null, takenAtMs: 0 };

/**
 * The vehicles pushed by console-server. The store is updated per message, React is told once a
 * second and only when something changed, so a render per message is avoided.
 */
export const useVehicleStream = (): LiveSnapshot => {
    /*
     * One zustand store per mounted hook holds what the page shows; the domain store below stays a
     * plain mutable object because it is written per message and read once a second.
     */
    const [live] = useState(() => createStore<LiveSnapshot>(() => EMPTY));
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
                live.setState({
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
    }, [store, live]);

    return useStore(live);
};
