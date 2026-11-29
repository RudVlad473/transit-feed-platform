import { useEffect, useState } from "react";
import { useStore } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";

import { createVehicleStore, type LiveSnapshot } from "../model/vehicle-store";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const EVENT_NAME = "vehicle-position";
const TICK_MS = 1000;

/**
 * The vehicles pushed by console-server. The store is updated per message, React is told once a
 * second and only when something changed, so a render per message is avoided.
 */
export const useVehicleStream = (): LiveSnapshot => {
    const [store] = useState(() => createVehicleStore());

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
            store.getState().apply(message);
            changed = true;
        });

        const tick = setInterval(() => {
            if (changed) {
                changed = false;
                store.getState().publish(Date.now());
            }
        }, TICK_MS);

        return () => {
            clearInterval(tick);
            source.close();
        };
    }, [store]);

    return useStore(store, (state) => state.live);
};
