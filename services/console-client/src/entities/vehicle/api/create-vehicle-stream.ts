import type { StoreApi } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";

import { BACKLOG_KIND } from "../model/backlog-kind";
import { parseBacklog } from "../model/vehicle-backlog";
import type { VehicleStore } from "../model/vehicle-store";
import { STREAM_EVENT_NAME } from "./stream-event-name";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const TICK_MS = 1000;

/**
 * Opens console-server's stream into the store and returns the function that closes it.
 *
 * The backlog event that opens a connection replaces what the store holds on arrival, so trails exist
 * on the first render and a reconnect shows the server's picture. Live messages wait in a buffer and the store takes them as one batch once a second, which
 * is also when React is told and only when something arrived, so neither a state copy nor a render
 * happens per message.
 */
export const createVehicleStream = (store: StoreApi<VehicleStore>): (() => void) => {
    let pending: VehiclePositionEvent[] = [];
    // performance.now() of each pending message, on the clock of requestAnimationFrame's timestamp.
    let arrivals: number[] = [];
    const source = new EventSource(STREAM_PATH);

    source.addEventListener(STREAM_EVENT_NAME.VEHICLE_BACKLOG, (event) => {
        const data: unknown = event instanceof MessageEvent ? event.data : undefined;
        if (typeof data !== "string") {
            console.warn(`${STREAM_EVENT_NAME.VEHICLE_BACKLOG} rejected: event carried no text data`);
            return;
        }
        const result = parseBacklog(data);
        if (result.kind === BACKLOG_KIND.REJECTED) {
            console.warn(`${STREAM_EVENT_NAME.VEHICLE_BACKLOG} rejected: ${result.reason}`);
            return;
        }
        /*
         * The backlog is the first event of every connection, so what waits belongs to the one before
         * and is dropped with what the browser holds.
         */
        pending = [];
        arrivals = [];
        store.getState().replaceWithBacklog(result.reports, Date.now());
    });

    source.addEventListener(STREAM_EVENT_NAME.VEHICLE_POSITION, (event) => {
        const data: unknown = event instanceof MessageEvent ? event.data : undefined;
        if (typeof data !== "string") {
            console.warn(`${STREAM_EVENT_NAME.VEHICLE_POSITION} rejected: event carried no text data`);
            return;
        }
        let message: VehiclePositionEvent;
        try {
            // The type is generated from the schema; console-server is the party that validates.
            message = JSON.parse(data) as VehiclePositionEvent;
        } catch (error) {
            if (error instanceof SyntaxError) {
                console.warn(
                    `${STREAM_EVENT_NAME.VEHICLE_POSITION} rejected: message is not valid JSON: ${error.message}`,
                );
                return;
            }
            throw error;
        }
        pending.push(message);
        arrivals.push(performance.now());
    });

    const tick = setInterval(() => {
        const batch = pending;
        const batchArrivals = arrivals;
        pending = [];
        arrivals = [];
        store.getState().applyBatch(batch, Date.now(), batchArrivals);
    }, TICK_MS);

    return () => {
        clearInterval(tick);
        source.close();
    };
};
