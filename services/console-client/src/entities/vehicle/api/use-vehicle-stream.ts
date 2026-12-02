import { useEffect } from "react";
import { useStore } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";

import { parseBacklog } from "../model/vehicle-backlog";
import { type LiveSnapshot, vehicleStore } from "../model/vehicle-store";

// A relative URL, so the page contacts only its own origin.
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const EVENT_NAME = "vehicle-position";
const BACKLOG_EVENT_NAME = "vehicle-backlog";
const TICK_MS = 1000;

/**
 * The vehicles pushed by console-server. The backlog event that opens a connection is applied on
 * arrival, so trails exist on the first render. Live messages wait in a buffer and the store takes
 * them as one batch once a second, which is also when React is told and only when something
 * arrived, so neither a state copy nor a render happens per message. The store is module-level and
 * each caller opens its own stream into it, so the hook has one caller, the live page.
 */
export const useVehicleStream = (): LiveSnapshot => {
    useEffect(() => {
        let pending: VehiclePositionEvent[] = [];
        // performance.now() of each pending message, on the clock of requestAnimationFrame's timestamp.
        let arrivals: number[] = [];
        const source = new EventSource(STREAM_PATH);

        source.addEventListener(BACKLOG_EVENT_NAME, (event) => {
            const data: unknown = event instanceof MessageEvent ? event.data : undefined;
            if (typeof data !== "string") {
                console.warn(`${BACKLOG_EVENT_NAME} rejected: event carried no text data`);
                return;
            }
            const result = parseBacklog(data);
            if (result.kind === "rejected") {
                console.warn(`${BACKLOG_EVENT_NAME} rejected: ${result.reason}`);
                return;
            }
            if (result.reports.length > 0) {
                vehicleStore.getState().applyAll(result.reports);
                vehicleStore.getState().publish(Date.now());
            }
        });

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
            pending.push(message);
            arrivals.push(performance.now());
        });

        const tick = setInterval(() => {
            if (pending.length > 0) {
                const batch = pending;
                const batchArrivals = arrivals;
                pending = [];
                arrivals = [];
                vehicleStore.getState().applyAll(batch);
                vehicleStore.getState().publish(Date.now(), batchArrivals);
            }
        }, TICK_MS);

        return () => {
            clearInterval(tick);
            source.close();
        };
    }, []);

    return useStore(vehicleStore, (state) => state.live);
};
